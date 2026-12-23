import { describePlace } from "./place.js";

const STEP_MS = 10_000;
const LOOK_AHEAD_MS = 60 * 60_000;

// The next country or sea on the way: { place, at }, or null when nothing changes.
export function findNextPlace(orbit, from) {
  const placeAt = (time) => {
    const { lat, lon } = orbit.at(new Date(time));
    return describePlace(lat, lon);
  };
  const start = from.getTime();
  const current = placeAt(start).en;
  for (let time = start + STEP_MS; time <= start + LOOK_AHEAD_MS; time += STEP_MS) {
    const place = placeAt(time);
    if (place.en !== current) return { place, at: new Date(time) };
  }
  return null;
}
