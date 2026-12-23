import { Mesh, ShaderMaterial, SphereGeometry, SRGBColorSpace, TextureLoader } from "three";
import dayUrl from "../textures/earth-blue-marble.jpg";
import nightUrl from "../textures/earth-night.jpg";
import waterUrl from "../textures/earth-water.png";
import heightUrl from "../textures/earth-topology.png";
import { airColorGlsl } from "./atmosphere.js";

// Height of the brightest topology pixel, in Earth radii. Real relief is about
// 0.0014 (Everest); it is exaggerated so mountains show near the terminator.
const BUMP_SCALE = 0.005;

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;

  void main() {
    vUv = uv;
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D dayMap;
  uniform sampler2D nightMap;
  uniform sampler2D waterMap;
  uniform sampler2D heightMap;
  uniform vec3 sunDirection;
  uniform float bumpScale;

  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;

  ${airColorGlsl}

  // Tilts the normal by the slope of the height map, measured with
  // screen-space derivatives (Mikkelsen's surface gradient method).
  vec3 bumpedNormal(vec3 normal, float height) {
    vec3 dPdx = dFdx(vWorldPosition);
    vec3 dPdy = dFdy(vWorldPosition);
    vec3 r1 = cross(dPdy, normal);
    vec3 r2 = cross(normal, dPdx);
    float determinant = dot(dPdx, r1);
    vec3 gradient = sign(determinant) * (dFdx(height) * r1 + dFdy(height) * r2);
    return normalize(abs(determinant) * normal - gradient);
  }

  void main() {
    vec3 normal = normalize(vWorldNormal);
    vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
    // Cosine of the sun's angle from the zenith: 1 at noon, 0 at sunset.
    float sunAngle = dot(normal, sunDirection);
    float daylight = smoothstep(-0.08, 0.18, sunAngle);
    float darkness = 1.0 - smoothstep(-0.2, 0.02, sunAngle);

    float water = texture2D(waterMap, vUv).r;
    // The photo's deep oceans are almost black, so they get the blue the eye expects.
    vec3 ground = texture2D(dayMap, vUv).rgb * mix(1.35, 1.0, water) + vec3(0.008, 0.05, 0.12) * water;
    vec3 surfaceNormal = bumpedNormal(normal, texture2D(heightMap, vUv).r * bumpScale);
    float diffuse = max(dot(surfaceNormal, sunDirection), 0.0);
    // Low sunlight is redder because it crosses more air.
    vec3 sunlight = mix(vec3(1.0, 0.6, 0.38), vec3(1.0), smoothstep(0.0, 0.35, sunAngle));
    vec3 color = ground * sunlight * (0.12 + 0.95 * diffuse) * daylight;

    // Faint bluish light keeps the continents readable on the night side.
    color += ground * vec3(0.05, 0.07, 0.12) * (1.0 - daylight);
    // City lights, warmed toward the orange of street lamps.
    color += texture2D(nightMap, vUv).rgb * vec3(1.0, 0.8, 0.52) * 2.6 * darkness;

    // Sun glint on water (Blinn-Phong highlight masked to the oceans).
    vec3 halfVector = normalize(sunDirection + viewDirection + normal * 1e-4); // never zero length
    float glint = pow(max(dot(normal, halfVector), 0.0), 28.0) * water * daylight;
    color += vec3(1.0, 0.9, 0.75) * glint * 0.035;

    // Toward the limb we look through more air, so the surface fades into it.
    float rim = pow(1.0 - clamp(dot(normal, viewDirection), 0.0, 1.0), 3.0);
    color = mix(color, airColor(sunAngle), rim);

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createEarth({ anisotropy, sunDirection }) {
  const material = new ShaderMaterial({
    uniforms: {
      dayMap: { value: null },
      nightMap: { value: null },
      waterMap: { value: null },
      heightMap: { value: null },
      sunDirection: { value: sunDirection },
      bumpScale: { value: BUMP_SCALE },
    },
    vertexShader,
    fragmentShader,
  });
  const mesh = new Mesh(new SphereGeometry(1, 160, 80), material);

  return {
    object: mesh,
    loaded: loadTextures(material.uniforms, anisotropy),
  };
}

async function loadTextures(uniforms, anisotropy) {
  const loader = new TextureLoader();
  const [day, night, water, height] = await Promise.all(
    [dayUrl, nightUrl, waterUrl, heightUrl].map((url) => loader.loadAsync(url)),
  );
  // Photos are sRGB; the water mask and height map are plain data.
  day.colorSpace = SRGBColorSpace;
  night.colorSpace = SRGBColorSpace;
  for (const texture of [day, night, water, height]) {
    texture.anisotropy = anisotropy;
  }
  uniforms.dayMap.value = day;
  uniforms.nightMap.value = night;
  uniforms.waterMap.value = water;
  uniforms.heightMap.value = height;
}
