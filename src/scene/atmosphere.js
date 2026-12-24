import { AdditiveBlending, BackSide, Mesh, ShaderMaterial, SphereGeometry } from "three";

// Outer edge of the glow, in Earth radii. The real atmosphere is thinner;
// this keeps the limb visible on small screens while still looking thin.
const OUTER_RADIUS = 1.03;

// Colour of the air for a sun angle (1 noon, 0 sunset, -1 midnight), shared with the
// Earth shader so the haze on the surface and the glow beyond the limb match.
// `glow` is the strength of the orange sunset band.
export const airColorGlsl = /* glsl */ `
  vec3 airColor(float sunAngle, float glow) {
    vec3 nightAir = vec3(0.004, 0.008, 0.018);
    vec3 dayAir = vec3(0.26, 0.5, 1.0);
    vec3 air = mix(nightAir, dayAir, smoothstep(-0.16, 0.4, sunAngle));
    // The band of sunset light where day meets night.
    float dusk = exp(-pow((sunAngle + 0.03) / 0.085, 2.0));
    return air + vec3(0.95, 0.3, 0.05) * dusk * glow;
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
  uniform float strength;
  varying vec3 vWorldPosition;

  ${airColorGlsl}

  void main() {
    vec3 ray = normalize(vWorldPosition - cameraPosition);
    // The point where this line of sight passes closest to the Earth's centre.
    // The lower it passes, the more air it crosses and the brighter it glows.
    vec3 closest = cameraPosition - ray * dot(cameraPosition, ray);
    float height = clamp((length(closest) - 1.0) / (outerRadius - 1.0), 0.0, 1.0);
    float density = pow(1.0 - height, 3.2);

    float sunAngle = dot(normalize(closest), sunDirection);
    // Air scatters light forward, so it is brightest when looking toward the Sun.
    float forward = pow(max(dot(ray, sunDirection), 0.0), 6.0);
    // Orange stays low, blue reaches higher, as in photographs from orbit.
    vec3 high = mix(vec3(0.004, 0.008, 0.018), vec3(0.2, 0.45, 1.0), smoothstep(-0.2, 0.3, sunAngle));
    vec3 color = mix(airColor(sunAngle, 0.8), high, smoothstep(0.05, 0.4, height)) * density * (1.0 + 2.2 * forward);

    // Airglow: the thin greenish line above the night side.
    float line = exp(-pow((height - 0.42) / 0.09, 2.0));
    color += vec3(0.018, 0.03, 0.02) * line * (1.0 - smoothstep(-0.25, 0.05, sunAngle));

    gl_FragColor = vec4(color * strength, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// A slightly larger sphere drawn from the inside (back faces) behind the Earth,
// so only the ring around the limb is visible.
export function createAtmosphere(sunDirection) {
  const material = new ShaderMaterial({
    uniforms: {
      strength: { value: 1 },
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
  return { object: new Mesh(new SphereGeometry(OUTER_RADIUS, 192, 96), material), setStrength: (value) => (material.uniforms.strength.value = value) };
}
