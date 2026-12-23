import { AdditiveBlending, BackSide, Mesh, ShaderMaterial, SphereGeometry } from "three";

// Outer edge of the glow, in Earth radii. The real atmosphere is thinner;
// this keeps the limb visible on small screens while still looking thin.
const OUTER_RADIUS = 1.025;

// Colour of sunlit and unlit air, shared with the Earth shader so the glow
// on the surface and the glow beyond the limb match.
export const airColorGlsl = /* glsl */ `
  vec3 airColor(float sunAngle) {
    vec3 nightAir = vec3(0.015, 0.03, 0.08);
    vec3 dayAir = vec3(0.3, 0.55, 1.0);
    return mix(nightAir, dayAir, smoothstep(-0.3, 0.45, sunAngle));
  }
`;

const vertexShader = /* glsl */ `
  varying vec3 vWorldPosition;

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPosition = worldPosition.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 sunDirection;
  uniform float outerRadius;
  varying vec3 vWorldPosition;

  ${airColorGlsl}

  void main() {
    vec3 ray = normalize(vWorldPosition - cameraPosition);
    // The point where this line of sight passes closest to the Earth's centre.
    // The lower it passes, the more air it crosses and the brighter it glows.
    vec3 closest = cameraPosition - ray * dot(cameraPosition, ray);
    float height = (length(closest) - 1.0) / (outerRadius - 1.0);
    float density = pow(clamp(1.0 - height, 0.0, 1.0), 2.5);

    float sunAngle = dot(normalize(closest), sunDirection);
    gl_FragColor = vec4(airColor(sunAngle) * density, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// A slightly larger sphere drawn from the inside (back faces) behind the Earth,
// so only the ring around the limb is visible.
export function createAtmosphere(sunDirection) {
  const material = new ShaderMaterial({
    uniforms: {
      sunDirection: { value: sunDirection },
      outerRadius: { value: OUTER_RADIUS },
    },
    vertexShader,
    fragmentShader,
    side: BackSide,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  return { object: new Mesh(new SphereGeometry(OUTER_RADIUS, 96, 48), material) };
}
