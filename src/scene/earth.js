import { Mesh, RepeatWrapping, ShaderMaterial, SphereGeometry, SRGBColorSpace, TextureLoader } from "three";
import dayUrl from "../textures/earth-blue-marble.jpg";
import nightUrl from "../textures/earth-night.jpg";
import waterUrl from "../textures/earth-water.png";
import heightUrl from "../textures/earth-topology.png";
import { airColorGlsl } from "./atmosphere.js";
import { createDetail, detailUniforms } from "./detail.js";

// Height of the brightest topology pixel, in Earth radii. Real relief is about
// 0.0014 (Everest); it is exaggerated so mountains show near the terminator.
const BUMP_SCALE = 0.005;

// Real clouds, rebuilt every three hours from weather satellites (EUMETSAT data).
const CLOUDS_URL = "https://clouds.matteason.co.uk/images";
const CLOUD_FADE_SECONDS = 2.5;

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
  uniform sampler2D cloudMap;
  uniform float cloudAmount;
  uniform sampler2D detailDay;
  uniform sampler2D detailNight;
  uniform vec4 detailBox;
  uniform float detailLod;
  uniform float detailAmount;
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

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 p) {
    vec3 cell = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(cell), hash(cell + vec3(1, 0, 0)), f.x),
          mix(hash(cell + vec3(0, 1, 0)), hash(cell + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(cell + vec3(0, 0, 1)), hash(cell + vec3(1, 0, 1)), f.x),
          mix(hash(cell + vec3(0, 1, 1)), hash(cell + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }

  float cloudAt(vec2 uv) {
    // The map is made from heat pictures, where cold winter ground looks like thin cloud.
    return pow(smoothstep(0.3, 1.0, texture2D(cloudMap, uv).r), 1.4);
  }

  void main() {
    vec3 normal = normalize(vWorldNormal);
    vec3 toCamera = cameraPosition - vWorldPosition;
    vec3 viewDirection = normalize(toCamera);
    // Cosine of the sun's angle from the zenith: 1 at noon, 0 at sunset.
    float sunAngle = dot(normal, sunDirection);
    float daylight = smoothstep(-0.1, 0.2, sunAngle);
    float darkness = 1.0 - smoothstep(-0.18, 0.0, sunAngle);
    // Low sunlight is redder because it crosses more air.
    vec3 sunlight = mix(vec3(1.0, 0.45, 0.2), vec3(1.0, 0.98, 0.95), smoothstep(-0.02, 0.32, sunAngle));

    float water = texture2D(waterMap, vUv).r;
    vec3 photo = texture2D(dayMap, vUv).rgb;
    vec3 night = texture2D(nightMap, vUv).rgb;

    // From afar the sharp patch only adds fine structure: it is divided by a blurred copy of
    // itself, so its colours never clash with the photo around it. Up close it takes over.
    float close = 1.0 - smoothstep(0.15, 0.6, length(toCamera));
    vec2 patchUv = (vUv - detailBox.xy) / detailBox.zw;
    vec2 inside = smoothstep(0.0, 0.08, patchUv) * smoothstep(0.0, 0.08, 1.0 - patchUv);
    float sharp = inside.x * inside.y * detailAmount;
    vec3 fine = texture2D(detailDay, patchUv).rgb;
    vec3 coarse = textureLod(detailDay, patchUv, detailLod).rgb;
    photo *= mix(vec3(1.0), clamp((fine + 0.015) / (coarse + 0.015), 0.35, 2.6), sharp);
    photo = mix(photo, fine, sharp * close);
    night = mix(night, texture2D(detailNight, patchUv).rgb, sharp);

    // The photo's deep oceans are almost black, so they get the blue the eye expects.
    vec3 ground = photo * mix(1.3, 0.8, water) + vec3(0.006, 0.032, 0.075) * water;

    // The satellite photo is soft up close; fine noise breaks up the cloud edges.
    // Faded only after that, or solid cloud would turn half clear and pick up speckles.
    float cover = cloudAt(vUv);
    float cloud = cover;
    float detail = noise(vWorldPosition * 130.0) * 0.6 + noise(vWorldPosition * 310.0) * 0.4 - 0.5;
    float nearby = 1.0 - smoothstep(1.2, 2.6, length(toCamera));
    cloud = clamp(cloud + detail * 1.5 * cloud * (1.0 - cloud) * nearby, 0.0, 1.0) * cloudAmount;

    // Clouds shade the ground on the side away from the Sun.
    vec3 east = normalize(vec3(vWorldPosition.z, 0.0, -vWorldPosition.x) + 1e-5);
    vec3 north = cross(normal, east);
    vec2 toSun = vec2(-dot(sunDirection, east) * 0.5, dot(sunDirection, north));
    float sunward = cloudAt(vUv + toSun * 0.0016);
    float shadow = sunward * cloudAmount * (1.0 - cloud);
    // Thicker cloud on the sunny side throws shade, which gives the tops some relief.
    float relief = clamp(1.0 + (cover - sunward) * 1.6 + detail * 0.35 * nearby, 0.45, 1.25);

    vec3 surfaceNormal = bumpedNormal(normal, texture2D(heightMap, vUv).r * bumpScale * (1.0 - close));
    float diffuse = max(dot(surfaceNormal, sunDirection), 0.0);
    // Like a camera, open up a little when only dim winter ground fills the frame.
    diffuse = pow(diffuse, mix(1.0, 0.35, close));
    vec3 color = ground * sunlight * (0.1 + 1.0 * diffuse) * daylight * (1.0 - 0.55 * shadow);

    // Sun glint: a wide soft sheen and a tighter core, only on open water.
    vec3 halfVector = normalize(sunDirection + viewDirection + normal * 1e-4); // never zero length
    float mirror = max(dot(normal, halfVector), 0.0);
    float glint = (pow(mirror, 16.0) * 0.022 + pow(mirror, 120.0) * 0.1) * (0.8 + 0.7 * detail * (1.0 - close));
    color += sunlight * glint * water * daylight * (1.0 - cloud);

    // Moonlight: almost colourless, just enough to tell land from sea.
    float grey = dot(ground, vec3(0.3, 0.5, 0.2));
    color += mix(vec3(grey), ground, 0.35) * vec3(0.085, 0.1, 0.14) * (1.0 - daylight);

    // The night photo tints land and ice blue. City lights are the only warm pixels in it,
    // so what is redder than it is blue is light and everything else is dropped.
    float lamps = smoothstep(0.01, 0.26, night.r - night.b * 0.45);
    color += (vec3(1.0, 0.5, 0.17) * lamps + vec3(1.0, 0.8, 0.5) * lamps * lamps * 1.8) * 2.4
      * darkness * (1.0 - 0.4 * cloud);

    vec3 cloudColor = sunlight * (0.12 + 0.72 * max(sunAngle, 0.0)) * relief * daylight
      + vec3(0.024, 0.03, 0.045) * relief * (1.0 - daylight);
    // Thinner at night, so the lights of the cities below still show through.
    color = mix(color, cloudColor, cloud * mix(0.45, 0.94, daylight));

    // Toward the limb we look through more air, so the surface fades into it.
    float rim = pow(1.0 - clamp(dot(normal, viewDirection), 0.0, 1.0), 3.5);
    color = mix(color, airColor(sunAngle, 0.25), rim * 0.85);

    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createEarth({ anisotropy, sunDirection, small }) {
  const material = new ShaderMaterial({
    uniforms: {
      dayMap: { value: null },
      nightMap: { value: null },
      waterMap: { value: null },
      heightMap: { value: null },
      cloudMap: { value: null },
      cloudAmount: { value: 0 },
      ...detailUniforms(),
      sunDirection: { value: sunDirection },
      bumpScale: { value: BUMP_SCALE },
    },
    vertexShader,
    fragmentShader,
  });
  const mesh = new Mesh(new SphereGeometry(1, 384, 192), material);

  const detail = createDetail(material.uniforms, { small, anisotropy });

  return {
    object: mesh,
    loaded: loadTextures(material.uniforms, anisotropy),
    // Clouds come from another site, so the page never waits for them or depends on them.
    async loadClouds() {
      const size = small ? "2048x1024" : "4096x2048";
      const texture = await new TextureLoader().loadAsync(`${CLOUDS_URL}/${size}/clouds.jpg`);
      texture.wrapS = RepeatWrapping;
      texture.anisotropy = anisotropy;
      material.uniforms.cloudMap.value = texture;
    },
    // `clouds` is how much of the cloud cover to show, from 0 to 1.
    update(deltaSeconds, clouds) {
      const { cloudMap, cloudAmount } = material.uniforms;
      if (!cloudMap.value) return;
      const step = deltaSeconds / CLOUD_FADE_SECONDS;
      cloudAmount.value += Math.max(-step, Math.min(step, clouds - cloudAmount.value));
    },
    updateDetail: detail.update,
    dispose: detail.dispose,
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
