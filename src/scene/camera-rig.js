import { MathUtils, Matrix4, Quaternion, Vector3 } from "three";

const IDLE_MS = 8000;
const MIN_DISTANCE = 1.5;
const MAX_DISTANCE = 4.8;
// Beyond this distance the view is a plain globe: no tilt, north up.
const GLOBE_FROM = 2.4;
const GLOBE_FULL = 3.4;
const NORTH = new Vector3(0, 1, 0);
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);

// The camera always sits on a sphere around the Earth. Its state is one rotation (whose
// local z axis points from the Earth to the camera and y axis is "up" on screen) and one
// distance. Close to the Earth the view also tilts up, so the horizon comes into frame.
export function createCameraRig(camera, domElement) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const turn = new Quaternion();
  const goal = new Quaternion();
  const step = new Quaternion();
  const offset = { x: 0, y: 0 };
  const spin = { x: 0, y: 0 };
  const pointers = new Map();
  let layout = layoutFor(1, 1);
  let size = { width: 1, height: 1 };
  let distance = 4.6;
  let userDistance = null; // set once the visitor zooms, and kept
  let focus = null; // { center: Vector3 } while a city is shown
  let placed = false;
  let lastInput = -Infinity;
  let shotChangedAt = 0;

  function wantedDistance() {
    if (focus) return layout.focusDistance;
    return userDistance ?? layout.chaseDistance;
  }

  function update(deltaSeconds, time, station, sunDirection, lapse) {
    const target = wantedDistance();
    // Every new shot starts gently instead of at full speed.
    const ramp = MathUtils.smoothstep(time - shotChangedAt, 0, lapse ? 300 : 1800);
    const settle = (rate) => 1 - Math.exp(-rate * ramp * deltaSeconds);

    distance = MathUtils.lerp(distance, target, settle(1.6));
    const globe = MathUtils.smoothstep(distance, GLOBE_FROM, GLOBE_FULL);
    const tilt = tiltFor(distance, globe);

    if (focus) {
      aim(goal, focus.center, 1.03, NORTH, tilt + layout.focusAngle, 0);
    } else {
      chaseUp(station, sunDirection, globe);
      const sway = Math.sin(time / 14000) * (reducedMotion ? 0.004 : 0.012);
      aim(
        goal,
        station.position,
        station.position.length(),
        upHint,
        (tilt + layout.stationAngle.y) * (1 - globe),
        (layout.stationAngle.x + sway) * (1 - globe),
      );
    }

    if (!placed) {
      placed = true;
      shotChangedAt = time;
      turn.copy(goal).multiply(step.setFromAxisAngle(Y, reducedMotion ? -0.2 : -0.7));
    }

    const free = !focus && !lapse && (pointers.size > 0 || time - lastInput < IDLE_MS);
    if (free) {
      if (pointers.size === 0) {
        rotate(spin.x, spin.y);
        const decay = Math.exp(-4 * deltaSeconds);
        spin.x *= decay;
        spin.y *= decay;
      }
    } else {
      turn.slerp(goal, settle(lapse ? 9 : 1.5));
    }

    camera.quaternion.copy(turn).multiply(step.setFromAxisAngle(X, tilt));
    camera.position.set(0, 0, distance).applyQuaternion(turn);

    const wanted = focus ? layout.focusOffset : { x: layout.globeOffset.x * globe, y: layout.globeOffset.y * globe };
    offset.x = MathUtils.lerp(offset.x, wanted.x, settle(2.2));
    offset.y = MathUtils.lerp(offset.y, wanted.y, settle(2.2));
    camera.setViewOffset(
      size.width, size.height, offset.x * size.width, offset.y * size.height, size.width, size.height,
    );
  }

  // Up-tilt that keeps the horizon at the same height on screen while near the Earth.
  function tiltFor(d, globe) {
    const horizon = Math.asin(1 / d);
    const half = MathUtils.degToRad(camera.fov / 2);
    return Math.max(0, horizon - half * layout.horizon) * (1 - globe);
  }

  function aim(target, point, radius, up, angleUp, angleRight) {
    frame(target, point, up);
    target.multiply(step.setFromAxisAngle(X, leadAngle(distance, radius, angleUp)));
    target.multiply(step.setFromAxisAngle(Y, -leadAngle(distance, radius, angleRight)));
  }

  function rotate(dx, dy) {
    const perPixel = (MathUtils.degToRad(camera.fov) / size.height) * Math.max(distance - 1, 0.35);
    turn.multiply(step.setFromAxisAngle(Y, -dx * perPixel));
    turn.multiply(step.setFromAxisAngle(X, -dy * perPixel)).normalize();
  }

  function zoom(factor) {
    if (focus) return;
    userDistance = MathUtils.clamp(wantedDistance() * factor, MIN_DISTANCE, MAX_DISTANCE);
  }

  function onPointerDown(event) {
    domElement.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    spin.x = 0;
    spin.y = 0;
  }

  function onPointerMove(event) {
    const previous = pointers.get(event.pointerId);
    if (!previous) return;
    const before = pinchLength(pointers);
    const dx = (event.clientX - previous.x) / pointers.size;
    const dy = (event.clientY - previous.y) / pointers.size;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (before > 0) zoom(before / Math.max(pinchLength(pointers), 1));
    rotate(dx, dy);
    spin.x = dx * 0.6;
    spin.y = dy * 0.6;
    lastInput = performance.now();
  }

  function onPointerEnd(event) {
    if (!pointers.delete(event.pointerId)) return;
    // A finger that rested before lifting should not fling the globe.
    if (performance.now() - lastInput > 80) {
      spin.x = 0;
      spin.y = 0;
    }
    lastInput = performance.now();
    shotChangedAt = lastInput + IDLE_MS;
  }

  function onWheel(event) {
    event.preventDefault();
    zoom(Math.exp(MathUtils.clamp(event.deltaY, -120, 120) * 0.0016));
  }

  const listeners = [
    ["pointerdown", onPointerDown],
    ["pointermove", onPointerMove],
    ["pointerup", onPointerEnd],
    ["pointercancel", onPointerEnd],
    ["wheel", onWheel, { passive: false }],
  ];
  domElement.style.touchAction = "none";
  for (const [name, handler, options] of listeners) domElement.addEventListener(name, handler, options);

  return {
    update,
    resize(width, height) {
      size = { width, height };
      layout = layoutFor(width, height);
      camera.fov = layout.fov;
    },
    // Shows a point on the Earth beside the panel; null goes back to the station.
    setFocus(center) {
      focus = center ? { center } : null;
      lastInput = -Infinity;
      shotChangedAt = performance.now();
    },
    follow() {
      lastInput = -Infinity;
      shotChangedAt = performance.now();
    },
    dispose() {
      for (const [name, handler] of listeners) domElement.removeEventListener(name, handler);
    },
  };
}

const upHint = new Vector3();
const radial = new Vector3();
const north = new Vector3();

// Up on screen is toward the Sun, so the bright edge of the Earth is in view even while
// the station is over the night side. The pull weakens where that direction is undefined
// (right under the Sun or opposite it) and the direction of flight takes over.
function chaseUp(station, sunDirection, globe) {
  radial.copy(station.position).normalize();
  upHint.copy(sunDirection).addScaledVector(radial, -sunDirection.dot(radial));
  upHint.addScaledVector(station.forward, 0.45).normalize();
  north.copy(NORTH).addScaledVector(radial, -NORTH.dot(radial)).normalize();
  upHint.lerp(north, globe);
}

const basis = new Matrix4();
const right = new Vector3();
const above = new Vector3();
const out = new Vector3();

function frame(target, direction, up) {
  out.copy(direction).normalize();
  right.crossVectors(up, out).normalize();
  above.crossVectors(out, right);
  return target.setFromRotationMatrix(basis.makeBasis(right, above, out));
}

// How far around the Earth the camera must stand from a point at `radius` to see it
// `angle` away from the line to the Earth's centre. Solved by bisection.
function leadAngle(distance, radius, angle) {
  const sign = Math.sign(angle);
  const wanted = Math.min(Math.abs(angle), Math.asin(Math.min(radius / distance, 1)) - 0.005);
  let low = 0;
  let high = Math.acos(Math.min(radius / distance, 1));
  for (let i = 0; i < 24; i++) {
    const middle = (low + high) / 2;
    const seen = Math.atan2(radius * Math.sin(middle), distance - radius * Math.cos(middle));
    if (seen < wanted) low = middle;
    else high = middle;
  }
  return sign * low;
}

function pinchLength(pointers) {
  if (pointers.size !== 2) return 0;
  const [a, b] = pointers.values();
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Where things sit on screen. Angles are in radians from the middle of the view and
// offsets are fractions of the canvas. `horizon` is a fraction of the half height.
function layoutFor(width, height) {
  if (width / height < 0.8) {
    return {
      fov: 50,
      horizon: 0.62,
      chaseDistance: 2.05,
      stationAngle: { x: 0.02, y: 0.13 },
      globeOffset: { x: 0, y: 0.14 },
      focusDistance: 2.5,
      focusAngle: 0,
      focusOffset: { x: 0, y: 0.27 },
    };
  }
  const panel = Math.min(416 / width, 0.5);
  return {
    fov: 35,
    horizon: 0.55,
    chaseDistance: 1.95,
    stationAngle: { x: 0.2 * Math.min(width / height / 1.78, 1.2), y: 0.075 },
    globeOffset: { x: -0.13, y: 0.04 },
    focusDistance: 2.15,
    focusAngle: -0.03,
    focusOffset: { x: panel / 2, y: 0 },
  };
}
