const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const TIMEOUT_MS = 8_000;
const HOUR = 3_600_000;
const KEEP_MS = HOUR; // the forecast itself is renewed about once an hour
const FORECAST_DAYS = "7"; // passes are listed for five days

// Cloud cover in percent, up to and including each limit.
const CLEAR_UP_TO = 30;
const PARTLY_UP_TO = 70;

const kept = new Map();

// Hourly cloud cover for a place as [{ time, cover }]. Throws when the service does not answer;
// callers then simply leave the sky out.
export async function loadClouds({ lat, lon }) {
  // One decimal is about 10 km: enough for clouds, and an exact location stays on the device.
  const key = `${lat.toFixed(1)},${lon.toFixed(1)}`;
  const saved = kept.get(key);
  if (saved && Date.now() - saved.at < KEEP_MS) return saved.hours;

  const query = new URLSearchParams({
    latitude: lat.toFixed(1),
    longitude: lon.toFixed(1),
    hourly: "cloud_cover",
    forecast_days: FORECAST_DAYS,
    timeformat: "unixtime",
    timezone: "UTC",
  });
  const response = await fetch(`${FORECAST_URL}?${query}`, { signal: AbortSignal.timeout?.(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Forecast failed with status ${response.status}`);
  const { hourly } = await response.json();
  const hours = hourly.time.map((time, index) => ({ time: time * 1000, cover: hourly.cloud_cover[index] }));
  kept.set(key, { at: Date.now(), hours });
  return hours;
}

// "clear", "partly" or "overcast" at the full hour nearest to `date`; null when nothing is known.
export function skyAt(hours, date) {
  const hour = hours?.find(({ time }) => Math.abs(time - date) <= HOUR / 2);
  if (!Number.isFinite(hour?.cover)) return null;
  if (hour.cover <= CLEAR_UP_TO) return "clear";
  return hour.cover <= PARTLY_UP_TO ? "partly" : "overcast";
}
