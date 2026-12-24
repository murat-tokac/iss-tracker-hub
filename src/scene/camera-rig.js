import { MathUtils, Matrix4, Quaternion, Vector3 } from "three";
import { shiftInside } from "./framing.js";

const MIN_FOLLOW_DISTANCE = 1.6;
const MIN_FREE_DISTANCE = 1.1;
const MAX_DISTANCE = 4.8;
const GLOBE_DISTANCE = 3.7;
const WINDOW_FOV = 62;
// Beyond this distance the view is a plain globe: no tilt, north up.
const GLOBE_FROM = 2.4;
const GLOBE_FULL = 3.4;
const STATION_RADIUS = 0.15; // from the middle of the drawn model to its farthest corner
const NORTH = new Vector3(0, 1, 0);
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);

// The camera always sits on a sphere around the Earth. Its state is one rotation (whose
// local z axis points from the Earth to the camera and y axis is "up" on screen) and one
// distance. Close to the Earth the view also tilts up, so the horizon comes into frame.
//
// Views: "chase" flies behind the station, "window" looks out of it, "globe" is far away.
// Dragging the Earth lets go of the station until follow() or setView() is called.
export function createCameraRig(camera, domElement, { onFree }) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const turn = new Quaternion();
  const goal = new Quaternion();
  const step = new Quaternion();
  const offset = { x: 0, y: 0 };
  const spin = { x: 0, y: 0 };
  let covered = { right: 0, bottom: 0 }; // by an open panel, as fractions of the screen
  const cover = { right: 0, bottom: 0 }; // the same, but moving smoothly
  let hold = 1; // how firmly the station is kept in view
  const pointers = new Map();
  let layout = layoutFor(1, 1);
  let size = { width: 1, height: 1 };
  let distance = 4.6;
  let userDistance = null; // set once the visitor zooms, and kept
  let focus = null; // { center: Vector3 } while a city is shown
  let placed = false;
  let view = "chase";
  let free = false;
  let sight = null; // { center } of the last place flown to while exploring
  let flying = false;
  let tiltAmount = 1;
  let groundAngle = 0; // from below the camera to the spot in the middle of the view
  const look = { yaw: 0, pitch: 0, fov: WINDOW_FOV };
  let lastInput = -Infinity;
  let stationRadius = 1.066;
  let shotChangedAt = 0;

  function wantedDistance() {
    if (focus) return layout.focusDistance;
    if (view === "window") return stationRadius;
    return userDistance ?? (view === "globe" ? GLOBE_DISTANCE : layout.chaseDistance);
  }

  function update(deltaSeconds, time, station, sunDirection, lapse) {
    stationRadius = station.position.length();
    const outside = view !== "window" || focus;
    let target = wantedDistance();
    if (flying) {
      aim(goal, sight.center, 1, NORTH, 0, 0);
      const angle = turn.angleTo(goal);
      // Long flights rise first, so the ground does not rush by.
      if (angle > 0.3) target = Math.max(target, Math.min(1.5 + angle, 2.6));
      else if (angle < 0.002) flying = false;
    }
    // Every new shot starts gently instead of at full speed.
    const ramp = MathUtils.smoothstep(time - shotChangedAt, 0, lapse ? 300 : 1800);
    const settle = (rate) => 1 - Math.exp(-rate * ramp * deltaSeconds);

    distance = MathUtils.lerp(distance, target, settle(outside ? 1.6 : 2.4));
    camera.fov = MathUtils.lerp(camera.fov, outside ? layout.fov : look.fov, settle(2.4));
    camera.updateProjectionMatrix();
    tiltAmount = MathUtils.lerp(tiltAmount, free ? 0 : 1, 1 - Math.exp(-2 * deltaSeconds));
    const globe = MathUtils.smoothstep(distance, GLOBE_FROM, GLOBE_FULL);
    const tilt = tiltFor(distance, globe) * tiltAmount;

    if (flying) {
      // The goal is set above.
    } else if (focus) {
      aim(goal, focus.center, 1.03, NORTH, tilt + layout.focusAngle, 0);
    } else if (!outside) {
      aim(goal, station.position, stationRadius, station.forward, 0, 0);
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

    const previousAngle = groundAngle;
    groundAngle = angleAhead(distance, tilt);
    if (free && !focus) {
      // As the view straightens or comes closer, the same spot stays in the middle.
      turn.multiply(step.setFromAxisAngle(X, groundAngle - previousAngle));
      if (flying) {
        turn.slerp(goal, settle(1.5));
      } else if (pointers.size === 0) {
        rotate(spin.x, spin.y);
        const decay = Math.exp(-4 * deltaSeconds);
        spin.x *= decay;
        spin.y *= decay;
      }
    } else {
      turn.slerp(goal, settle(lapse ? 9 : outside ? 1.5 : 3));
    }

    camera.quaternion.copy(turn);
    if (!outside) camera.quaternion.multiply(step.setFromAxisAngle(Z, look.yaw));
    camera.quaternion.multiply(step.setFromAxisAngle(X, tilt + (outside ? 0 : look.pitch)));
    camera.position.set(0, 0, distance).applyQuaternion(turn);

    const wanted = focus ? layout.focusOffset : sight ? layout.sightOffset : { x: layout.globeOffset.x * globe, y: layout.globeOffset.y * globe };
    const glide = 1 - Math.exp(-4 * deltaSeconds);
    cover.right = MathUtils.lerp(cover.right, covered.right, glide);
    cover.bottom = MathUtils.lerp(cover.bottom, covered.bottom, glide);
    const following = outside && !focus && !free;
    offset.x = MathUtils.lerp(offset.x, wanted.x + (following ? covered.right / 2 : 0), settle(2.2));
    offset.y = MathUtils.lerp(offset.y, wanted.y, settle(2.2));
    hold = MathUtils.lerp(hold, following ? 1 : 0, glide);
    const kept = keepStationInView(station.position);
    camera.setViewOffset(
      size.width, size.height, (offset.x - kept.x) * size.width, (offset.y - kept.y) * size.height, size.width, size.height,
    );
  }

  // How far the picture must move so that the station is neither cut off nor behind a panel.
  function keepStationInView(position) {
    // Coming back from the other side of the Earth, the station only counts once it is near.
    const strength = hold * (1 - MathUtils.smoothstep(turn.angleTo(goal), 1.1, 1.6));
    if (strength < 0.001) return NO_SHIFT;
    seen.copy(position).sub(camera.position).applyQuaternion(step.copy(camera.quaternion).invert());
    if (seen.z > -0.05) return NO_SHIFT;
    const perUnit = 0.5 / (-seen.z * Math.tan(MathUtils.degToRad(camera.fov / 2))); // of the screen height
    const aspect = size.width / size.height;
    const radius = STATION_RADIUS * perUnit;
    const x = 0.5 + (seen.x * perUnit) / aspect - offset.x;
    const y = 0.5 - seen.y * perUnit - offset.y;
    return {
      x: shiftInside(x, radius / aspect, 0, 1 - cover.right) * strength,
      y: shiftInside(y, radius, 0, 1 - cover.bottom) * strength,
    };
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
    const perPixel = (MathUtils.degToRad(camera.fov) / size.height) * Math.max(distance - 1, 0.04);
    turn.multiply(step.setFromAxisAngle(Y, -dx * perPixel));
    turn.multiply(step.setFromAxisAngle(X, -dy * perPixel)).normalize();
  }

  // Zooming scales the height above the ground, so it stays smooth right down to it.
  function zoom(factor) {
    if (focus) return;
    if (view === "window") {
      look.fov = MathUtils.clamp(look.fov * factor, 25, 80);
      return;
    }
    // Coming closer than the station allows means the visitor wants to see the ground.
    if (!free && factor < 1 && wantedDistance() <= MIN_FOLLOW_DISTANCE) becomeFree();
    const lowest = free ? MIN_FREE_DISTANCE : MIN_FOLLOW_DISTANCE;
    const height = (wantedDistance() - 1) * factor ** 1.6;
    userDistance = MathUtils.clamp(1 + height, lowest, MAX_DISTANCE);
  }

  function drag(dx, dy) {
    flying = false;
    if (view === "window" && !focus) {
      const perPixel = MathUtils.degToRad(camera.fov) / size.height;
      look.yaw += dx * perPixel;
      look.pitch = MathUtils.clamp(look.pitch + dy * perPixel, -0.95, 0.35);
      return;
    }
    if (focus) return;
    if (!free) becomeFree();
    rotate(dx, dy);
  }

  function becomeFree() {
    free = true;
    userDistance = distance;
    onFree(true);
  }

  function letGo() {
    if (free) onFree(false);
    free = false;
    sight = null;
    flying = false;
    userDistance = null;
    spin.x = 0;
    spin.y = 0;
    shotChangedAt = performance.now();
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
    drag(dx, dy);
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
  }

  function onWheel(event) {
    event.preventDefault();
    zoom(Math.exp(MathUtils.clamp(event.deltaY, -120, 120) * 0.0016));
  }

  const KEYS = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] };

  function onKeyDown(event) {
    if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector("dialog[open]")) return;
    if (KEYS[event.key]) drag(...KEYS[event.key]);
    else if (event.key === "+" || event.key === "=") zoom(0.85);
    else if (event.key === "-") zoom(1.18);
    else if (event.key === "Escape" && free) letGo();
    else return;
    event.preventDefault();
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

  document.addEventListener("keydown", onKeyDown);

  return {
    update,
    resize(width, height) {
      size = { width, height };
      layout = layoutFor(width, height);
    },
    // The part of the screen an open panel hides, see coveredBy().
    setCovered(next) {
      covered = next;
    },
    // Shows a point on the Earth beside the panel; null goes back to the station.
    setFocus(center) {
      focus = center ? { center } : null;
      letGo();
    },
    setView(next) {
      view = next;
      look.yaw = 0;
      look.pitch = 0;
      look.fov = WINDOW_FOV;
      letGo();
    },
    follow: letGo,
    // Lets go of the station and flies to a place on the ground.
    explore(center, height) {
      view = "chase";
      sight = { center };
      flying = true;
      spin.x = 0;
      spin.y = 0;
      shotChangedAt = performance.now();
      if (!free) becomeFree();
      userDistance = 1 + height;
    },
    get free() {
      return free && !focus;
    },
    get flying() {
      return flying;
    },
    // Height of the ground patch worth loading in detail, in degrees.
    get detailSpan() {
      if (view === "window" && !focus) return 26;
      // Where the zoom is heading, not where it is, so the right picture is asked for at once.
      const half = Math.tan(MathUtils.degToRad(layout.fov / 2)) * Math.max(size.width / size.height, 1);
      const visible = MathUtils.radToDeg(2 * half * (wantedDistance() - 1));
      return MathUtils.clamp(visible * 1.4, 8, 60);
    },
    // From close up the clouds would only hide what the visitor came to see.
    get clouds() {
      if (focus) return 0.35;
      return free ? MathUtils.mapLinear(MathUtils.clamp(distance, 1.3, 2.2), 1.3, 2.2, 0.08, 0.85) : 0.85;
    },
    // The model is far larger than life, so it shrinks out of the way of a close look.
    get stationScale() {
      return free && !focus ? MathUtils.smoothstep(distance, 1.2, 1.6) : 1;
    },
    get insideStation() {
      return view === "window" && !focus && distance < stationRadius + 0.12;
    },
    dispose() {
      document.removeEventListener("keydown", onKeyDown);
      for (const [name, handler] of listeners) domElement.removeEventListener(name, handler);
    },
  };
}

const NO_SHIFT = { x: 0, y: 0 };
const seen = new Vector3();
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

// How far ahead, around the Earth, a view tilted up by `tilt` meets the ground.
function angleAhead(distance, tilt) {
  const reach = distance * Math.sin(tilt);
  return reach < 1 ? Math.asin(reach) - tilt : Math.acos(1 / distance);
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
      stationAngle: { x: 0, y: 0.13 },
      globeOffset: { x: 0, y: 0.14 },
      focusDistance: 2.5,
      focusAngle: 0,
      focusOffset: { x: 0, y: 0.27 },
      sightOffset: { x: 0, y: 0.17 },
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
    sightOffset: { x: -0.1, y: 0.04 },
  };
}
