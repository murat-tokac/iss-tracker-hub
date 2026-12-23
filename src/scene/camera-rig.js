import { MathUtils, Spherical, Vector3 } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const IDLE_MS = 8000;
// How quickly the camera catches up with its follow position (per second).
const FOLLOW_RATE = 1.2;
const INTRO_MS = 2500;
const REDUCED_MOTION_INTRO_MS = 800;
const MIN_DISTANCE = 1.35;
const PORTRAIT_ASPECT = 0.8;
const WORLD_UP = new Vector3(0, 1, 0);

export function createCameraRig(camera, domElement) {
  // A valid start position: OrbitControls cannot work from the Earth's centre.
  camera.position.set(0, 0, 10);
  const controls = new OrbitControls(camera, domElement);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.rotateSpeed = 0.45;
  controls.zoomSpeed = 0.6;
  controls.minDistance = MIN_DISTANCE;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const introDuration = reducedMotion ? REDUCED_MOTION_INTRO_MS : INTRO_MS;
  const followTarget = new Vector3();
  const introFrom = new Vector3();
  let followDistance = 4;
  let introPending = false;
  let introStart = null;
  let interacting = false;
  let lastInput = -Infinity;

  function handleStart() {
    interacting = true;
    introPending = false;
    introStart = null;
  }

  function handleEnd() {
    interacting = false;
    lastInput = performance.now();
  }

  controls.addEventListener("start", handleStart);
  controls.addEventListener("end", handleEnd);

  function update(deltaSeconds, time, station, sunDirection) {
    followPosition(station, sunDirection, followDistance, followTarget);
    if (introPending) {
      // Start farther out and swung around, then glide into the follow position.
      introFrom.copy(followTarget).applyAxisAngle(WORLD_UP, -0.8).multiplyScalar(1.8);
      introStart = time;
      introPending = false;
    }
    if (introStart !== null) {
      const progress = Math.min((time - introStart) / introDuration, 1);
      moveAlongSphere(camera.position, introFrom, followTarget, easeInOutCubic(progress));
      if (progress === 1) introStart = null;
    } else if (!interacting && time - lastInput > IDLE_MS) {
      // Frame-rate independent easing toward the follow position.
      const amount = 1 - Math.exp(-FOLLOW_RATE * deltaSeconds);
      moveAlongSphere(camera.position, camera.position, followTarget, amount);
    }
    controls.update();
  }

  function resize(width, height) {
    const aspect = width / height;
    const layout = layoutFor(aspect);
    // Rendering a shifted window of a same-sized image moves the Earth
    // right/up without changing perspective, leaving room for the text.
    camera.setViewOffset(width, height, layout.offsetX * width, layout.offsetY * height, width, height);
    followDistance = fitDistance(camera.fov, aspect, layout);
    controls.maxDistance = followDistance * 2.5;
  }

  function startIntro() {
    introPending = true;
  }

  function reset() {
    interacting = false;
    lastInput = -Infinity;
  }

  function dispose() {
    controls.removeEventListener("start", handleStart);
    controls.removeEventListener("end", handleEnd);
    controls.dispose();
  }

  return { update, resize, startIntro, reset, dispose };
}

const up = new Vector3();
const side = new Vector3();
const terminator = new Vector3();

// Behind and to one side of the station, looking at the Earth's centre.
// The view is also pulled toward the nearest point of the day/night line.
// That pull is the terminator vector's length (the sine of the station's
// angle from the sun axis), so it fades smoothly to zero when the station
// passes right under the sun or opposite it, where the direction is undefined.
function followPosition(station, sunDirection, distance, target) {
  up.copy(station.position).normalize();
  side.crossVectors(up, station.forward);
  target.copy(up).addScaledVector(station.forward, -0.35).addScaledVector(side, 0.3).normalize();
  terminator.copy(up).addScaledVector(sunDirection, -up.dot(sunDirection));
  target.addScaledVector(terminator, 0.45);
  return target.normalize().multiplyScalar(distance);
}

const fromAngles = new Spherical();
const toAngles = new Spherical();

// Blends distance, latitude and longitude separately, so the camera swings
// around the Earth and never crosses a pole, where the view would flip over.
function moveAlongSphere(target, from, to, amount) {
  fromAngles.setFromVector3(from);
  toAngles.setFromVector3(to);
  const turn = toAngles.theta - fromAngles.theta;
  const shortestTurn = Math.atan2(Math.sin(turn), Math.cos(turn));
  fromAngles.radius = MathUtils.lerp(fromAngles.radius, toAngles.radius, amount);
  fromAngles.phi = MathUtils.lerp(fromAngles.phi, toAngles.phi, amount);
  fromAngles.theta += shortestTurn * amount;
  return target.setFromSpherical(fromAngles.makeSafe());
}

// Where the Earth sits on screen, as fractions of the canvas size. Wide screens
// keep the lower left free; portrait phones keep the bottom third free.
function layoutFor(aspect) {
  if (aspect < PORTRAIT_ASPECT) {
    return { offsetX: 0, offsetY: 0.17, verticalFill: 0.6, horizontalFill: 1.05 };
  }
  const wideness = MathUtils.clamp((aspect - PORTRAIT_ASPECT) / 0.8, 0, 1);
  const offsetX = -0.14 * wideness;
  return {
    offsetX,
    offsetY: 0.06,
    verticalFill: 1.02,
    horizontalFill: 0.95,
  };
}

// Camera distance at which the Earth (radius 1) fills the given share of the
// view. A sphere at distance d covers a half-angle of asin(1 / d).
function fitDistance(fov, aspect, layout) {
  const halfVertical = MathUtils.degToRad(fov / 2);
  const halfHorizontal = Math.atan(Math.tan(halfVertical) * aspect);
  const halfAngle = Math.min(
    halfVertical * layout.verticalFill,
    halfHorizontal * layout.horizontalFill,
  );
  return 1 / Math.sin(halfAngle);
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}
