import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  Float32BufferAttribute,
  Mesh,
  ShaderMaterial,
  TubeGeometry,
} from "three";
import { altitudeToRadius, latLonToVector } from "./coords.js";

// One revolution (~92 min) centred on now: half behind, half ahead.
const HALF_SPAN_MS = 46 * 60 * 1000;
const STEP_MS = 20 * 1000;
const REFRESH_MS = 60 * 1000;
const TUBE_RADIUS = 0.0012;
const RADIAL_SEGMENTS = 5;

const vertexShader = /* glsl */ `
  attribute float timeFraction;
  varying float vTime;

  void main() {
    vTime = timeFraction;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  uniform float nowFraction;
  uniform vec3 color;
  varying float vTime;

  void main() {
    float offset = vTime - nowFraction;
    // abs(offset) * 2.0 is 0 at the station and 1 half a revolution away.
    float fade = 1.0 - smoothstep(0.2, 1.0, abs(offset) * 2.0);
    float strength = mix(0.16, 0.6, smoothstep(-0.004, 0.004, offset));
    gl_FragColor = vec4(color, fade * strength);
    #include <colorspace_fragment>
  }
`;

export function createOrbitLine(orbit) {
  const material = new ShaderMaterial({
    uniforms: {
      nowFraction: { value: 0.5 },
      color: { value: new Color(0xdbe8ff) },
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new Mesh(new BufferGeometry(), material);
  let sampledAt = -Infinity;

  function update(date) {
    const time = date.getTime();
    if (Math.abs(time - sampledAt) >= REFRESH_MS) {
      sampledAt = time;
      mesh.geometry.dispose();
      mesh.geometry = createGeometry(orbit, sampledAt);
    }
    // The station keeps moving between refreshes; slide the bright/dim split with it.
    material.uniforms.nowFraction.value = 0.5 + (time - sampledAt) / (2 * HALF_SPAN_MS);
  }

  return { object: mesh, update, setColor: (hex) => material.uniforms.color.value.set(hex) };
}

// Samples the orbit in the Earth-fixed frame, so the path drifts west with
// each revolution as the Earth turns underneath it.
function createGeometry(orbit, centerTime) {
  const points = [];
  for (let offset = -HALF_SPAN_MS; offset <= HALF_SPAN_MS; offset += STEP_MS) {
    const state = orbit.at(new Date(centerTime + offset));
    points.push(latLonToVector(state.lat, state.lon, altitudeToRadius(state.altKm)));
  }
  const curve = new CatmullRomCurve3(points);
  curve.arcLengthDivisions = points.length * 4;
  const segments = points.length * 2;
  const geometry = new TubeGeometry(curve, segments, TUBE_RADIUS, RADIAL_SEGMENTS);
  geometry.setAttribute("timeFraction", new Float32BufferAttribute(timeFractions(curve, segments), 1));
  return geometry;
}

// TubeGeometry spaces its rings evenly by length, but the curve parameter is
// spaced evenly in time (one sample every STEP_MS). Converting each ring's
// length fraction back to the curve parameter gives its time.
function timeFractions(curve, segments) {
  const values = [];
  for (let ring = 0; ring <= segments; ring++) {
    const time = curve.getUtoTmapping(ring / segments);
    for (let vertex = 0; vertex <= RADIAL_SEGMENTS; vertex++) values.push(time);
  }
  return values;
}
