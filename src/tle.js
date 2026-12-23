// A TLE is two lines of numbers describing an orbit. From it the position can be
// calculated for any moment, so one small download replaces constant polling.
const SOURCES = [
  {
    url: "https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE",
    read: async (response) => parseTle(await response.text()),
  },
  {
    url: "https://tle.ivanstanojevic.me/api/tle/25544",
    read: async (response) => {
      const { line1, line2 } = await response.json();
      return parseTle(`${line1}\n${line2}`);
    },
  },
];

const STORAGE_KEY = "iss-tle";
const HOUR = 3_600_000;
const FRESH_FOR = 6 * HOUR;
const USABLE_FOR = 14 * 24 * HOUR;

export function parseTle(text) {
  const lines = text.split("\n").map((line) => line.trim());
  const line1 = lines.find((line) => line.startsWith("1 25544"));
  const line2 = lines.find((line) => line.startsWith("2 25544"));
  if (!line1 || !line2) throw new Error("Not an ISS TLE");
  return { line1, line2 };
}

function readSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return saved && Date.now() - saved.savedAt < USABLE_FOR ? saved : null;
  } catch {
    return null;
  }
}

function save(tle) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...tle, savedAt: Date.now() }));
  } catch {
    // Private browsing: the page still works, it just downloads again next time.
  }
}

export async function loadTle() {
  const saved = readSaved();
  if (saved && Date.now() - saved.savedAt < FRESH_FOR) {
    return { line1: saved.line1, line2: saved.line2, stale: false };
  }

  for (const { url, read } of SOURCES) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(8_000) });
      if (!response.ok) continue;
      const tle = await read(response);
      save(tle);
      return { ...tle, stale: false };
    } catch {
      // Try the next source.
    }
  }

  if (saved) return { line1: saved.line1, line2: saved.line2, stale: true };
  throw new Error("Orbit data could not be loaded");
}
