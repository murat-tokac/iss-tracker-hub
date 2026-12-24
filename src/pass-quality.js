// How good a pass is to watch. This list is the only place with the limits: the first line
// whose height above the horizon (degrees) and length (whole minutes) are both reached counts.
const LEVELS = [
  { name: "great", minElevation: 45, minMinutes: 4 },
  { name: "good", minElevation: 20, minMinutes: 2 },
];

export function passMinutes(pass) {
  return Math.max(1, Math.round((pass.end.time - pass.start.time) / 60_000));
}

// "great", "good" or "weak".
export function passQuality(pass) {
  const minutes = passMinutes(pass);
  const level = LEVELS.find(
    ({ minElevation, minMinutes }) => pass.peak.elevation >= minElevation && minutes >= minMinutes,
  );
  return level?.name ?? "weak";
}
