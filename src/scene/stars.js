import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Points,
  ShaderMaterial,
} from "three";

const STAR_COUNT = 6000;
const SKY_RADIUS = 90;
// Faint tints from blue-white to warm yellow, like real star colours.
const TINTS = [0xcad7ff, 0xffffff, 0xfff4e6, 0xffdcb4].map((hex) => new Color(hex));

const vertexShader = /* glsl */ `
  attribute vec3 starColor;
  attribute float size;
  uniform float pixelRatio;
  varying vec3 vColor;

  void main() {
    vColor = starColor;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = size * pixelRatio;
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 vColor;

  void main() {
    float falloff = 1.0 - smoothstep(0.15, 0.5, length(gl_PointCoord - 0.5));
    gl_FragColor = vec4(vColor * falloff, 1.0);
    #include <colorspace_fragment>
  }
`;

export function createStars() {
  const material = new ShaderMaterial({
    uniforms: { pixelRatio: { value: 1 } },
    vertexShader,
    fragmentShader,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const points = new Points(createGeometry(), material);

  return {
    object: points,
    setPixelRatio(pixelRatio) {
      material.uniforms.pixelRatio.value = pixelRatio;
    },
  };
}

function createGeometry() {
  const positions = [];
  const colors = [];
  const sizes = [];
  const color = new Color();

  for (let i = 0; i < STAR_COUNT; i++) {
    pushRandomDirection(positions);
    // Most stars are faint and a few are bright, as with real magnitudes.
    const brightness = Math.random() ** 4;
    const tint = TINTS[Math.floor(Math.random() * TINTS.length)];
    color.copy(tint).multiplyScalar(0.06 + 0.94 * brightness);
    colors.push(color.r, color.g, color.b);
    sizes.push(1.4 + 2.4 * brightness);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("starColor", new Float32BufferAttribute(colors, 3));
  geometry.setAttribute("size", new Float32BufferAttribute(sizes, 1));
  return geometry;
}

// Uniform over a sphere: a uniform height and a uniform angle around the axis.
function pushRandomDirection(target) {
  const z = Math.random() * 2 - 1;
  const angle = Math.random() * Math.PI * 2;
  const ringRadius = Math.sqrt(1 - z * z);
  target.push(
    SKY_RADIUS * ringRadius * Math.cos(angle),
    SKY_RADIUS * ringRadius * Math.sin(angle),
    SKY_RADIUS * z,
  );
}
