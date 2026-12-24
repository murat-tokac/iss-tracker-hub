import {
  degreesLat,
  degreesLong,
  degreesToRadians,
  ecfToLookAngles,
  eciToEcf,
  eciToGeodetic,
  gstime,
  propagate,
  twoline2satrec,
} from "satellite.js";

const EARTH_RADIUS_KM = 6371;
const DEG = 180 / Math.PI;
const MINUTE = 60_000;

// A pass is worth going outside for when the station is this high...
const MIN_ELEVATION = 10;
// ...and the Sun is this far below the observer's horizon (civil twilight).
const MAX_SUN_ELEVATION = -6;

export function createOrbit({ line1, line2 }) {
  let satrec = twoline2satrec(line1, line2);

  function stateAt(date) {
    const state = propagate(satrec, date);
    if (!state?.position) throw new Error("Orbit data is not usable for this date");
    return state;
  }

  return {
    at(date) {
      const { position, velocity } = stateAt(date);
      const ground = eciToGeodetic(position, gstime(date));
      return {
        lat: degreesLat(ground.latitude),
        lon: degreesLong(ground.longitude),
        altKm: ground.height,
        speedKmh: Math.hypot(velocity.x, velocity.y, velocity.z) * 3600,
      };
    },
    positionEci: (date) => stateAt(date).position,
    // Newer orbit data, for a page that stays open for hours.
    update(tle) {
      satrec = twoline2satrec(tle.line1, tle.line2);
    },
  };
}

// Unit vector from the Earth to the Sun, in the same inertial frame as the orbit.
// Low-precision almanac formula, good to about 0.01 degrees.
function sunDirection(date) {
  const days = date.getTime() / 86_400_000 - 10_957.5; // since 2000-01-01 12:00 UTC
  const anomaly = (357.528 + 0.9856003 * days) / DEG;
  const longitude =
    (280.46 + 0.9856474 * days + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) / DEG;
  const tilt = (23.439 - 0.0000004 * days) / DEG;
  return {
    x: Math.cos(longitude),
    y: Math.cos(tilt) * Math.sin(longitude),
    z: Math.sin(tilt) * Math.sin(longitude),
  };
}

// The point on Earth where the Sun is straight overhead.
export function sunPosition(date) {
  const sun = sunDirection(date);
  const lon = (Math.atan2(sun.y, sun.x) - gstime(date)) * DEG;
  return { lat: Math.asin(sun.z) * DEG, lon: ((((lon + 180) % 360) + 360) % 360) - 180 };
}

export function sunElevation({ lat, lon }, date) {
  const sun = sunPosition(date);
  const a = lat / DEG;
  const b = sun.lat / DEG;
  const cosine =
    Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos((lon - sun.lon) / DEG);
  return Math.asin(Math.max(-1, Math.min(1, cosine))) * DEG;
}

// The station shines only by reflected sunlight, so it disappears in the Earth's shadow.
export function isSunlit(position, date) {
  const sun = sunDirection(date);
  const along = position.x * sun.x + position.y * sun.y + position.z * sun.z;
  if (along > 0) return true;
  const distance = Math.hypot(position.x, position.y, position.z);
  return Math.sqrt(distance ** 2 - along ** 2) > EARTH_RADIUS_KM;
}

function lookFrom(place, position, date) {
  const observer = {
    latitude: degreesToRadians(place.lat),
    longitude: degreesToRadians(place.lon),
    height: 0,
  };
  const look = ecfToLookAngles(observer, eciToEcf(position, gstime(date)));
  return { time: date, azimuth: look.azimuth * DEG, elevation: look.elevation * DEG };
}

// Where the station is during a pass: over the ground (lat, lon, altKm) and in the
// observer's sky (azimuth, elevation), at evenly spaced moments.
export function passTrack(orbit, place, pass, samples = 40) {
  const start = pass.start.time.getTime();
  const span = pass.end.time.getTime() - start;
  return Array.from({ length: samples + 1 }, (_, index) => {
    const date = new Date(start + (span * index) / samples);
    return { ...orbit.at(date), ...lookFrom(place, orbit.positionEci(date), date) };
  });
}

// Only the part of each pass that can really be seen: high enough, dark sky, sunlit station.
export function findVisiblePasses(orbit, place, { from = new Date(), days = 5 } = {}) {
  const passes = [];
  const end = from.getTime() + days * 86_400_000;
  let current = null;

  for (let time = from.getTime(); time <= end; ) {
    const date = new Date(time);
    const position = orbit.positionEci(date);
    const look = lookFrom(place, position, date);
    const visible =
      look.elevation >= MIN_ELEVATION &&
      isSunlit(position, date) &&
      sunElevation(place, date) <= MAX_SUN_ELEVATION;

    if (visible) {
      current ??= { start: look, peak: look, end: look };
      if (look.elevation > current.peak.elevation) current.peak = look;
      current.end = look;
    } else if (current) {
      passes.push(current);
      current = null;
    }

    // Far below the horizon nothing can happen for a while, so take bigger steps.
    time += look.elevation < -20 ? MINUTE : 5_000;
  }

  if (current) passes.push(current);
  return passes.filter(({ start, end: last }) => last.time - start.time >= 30_000);
}
