const REPLAY_MS = 45_000;
export const REVOLUTION_MS = 92.9 * 60_000;

// The time shown by the page. Normally that is simply now; during a replay the station's
// last trip around the Earth runs in 45 seconds and ends exactly at the present.
export function createClock() {
  let startedAt = null;

  function progress() {
    if (startedAt === null) return 1;
    const value = (performance.now() - startedAt) / REPLAY_MS;
    if (value >= 1) startedAt = null;
    return Math.min(value, 1);
  }

  return {
    now() {
      const left = 1 - progress();
      return new Date(Date.now() - left * REVOLUTION_MS);
    },
    progress,
    get replaying() {
      return progress() < 1;
    },
    replay() {
      startedAt = performance.now();
    },
    stop() {
      startedAt = null;
    },
  };
}
