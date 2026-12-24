import { compass, getLanguage, t } from "./i18n.js";

const STORAGE_KEY = "city";
const SEARCH_URL = "https://geocoding-api.open-meteo.com/v1/search";
const SEARCH_TIMEOUT_MS = 10_000;
const MAX_CITIES = 5;
const SEARCH_COUNT = "20"; // more than shown, because mountains and airports are dropped
const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 86_400_000;

export function browserTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

function isValidTimeZone(timeZone) {
  try {
    new Intl.DateTimeFormat("en", { timeZone });
    return true;
  } catch {
    return false;
  }
}

function countryName(result, language) {
  // The search service answers with formal names such as "Türkiye Cumhuriyeti".
  if (!result.country_code) return result.country;
  return new Intl.DisplayNames(language, { type: "region" }).of(result.country_code);
}

function toCity(result, language) {
  // Skip a province named after its own city ("Bursa, Bursa İli").
  const province = result.admin1?.startsWith(result.name) ? null : result.admin1;
  return {
    name: [result.name, province, countryName(result, language)].filter(Boolean).join(", "),
    lat: result.latitude,
    lon: result.longitude,
    timeZone: isValidTimeZone(result.timezone) ? result.timezone : browserTimeZone(),
  };
}

// GeoNames codes: PPL, PPLA, PPLC... are populated places; MTS is mountains, AIRP an airport.
function isTown(result) {
  return result.feature_code?.startsWith("PPL") ?? false;
}

// Throws on network errors, timeouts and non-2xx answers. Resolves to [] when nothing matches.
export async function searchCities(name, language) {
  const query = new URLSearchParams({ name, count: SEARCH_COUNT, language, format: "json" });
  const response = await fetch(`${SEARCH_URL}?${query}`, {
    signal: AbortSignal.timeout?.(SEARCH_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`City search failed with status ${response.status}`);
  const data = await response.json();
  // Open-Meteo leaves out "results" entirely when there is no match.
  return (data.results ?? [])
    .filter(isTown)
    .slice(0, MAX_CITIES)
    .map((result) => toCity(result, language));
}

function isValidCity(city) {
  return (
    typeof city?.name === "string" &&
    Number.isFinite(city.lat) &&
    Number.isFinite(city.lon) &&
    typeof city.timeZone === "string" &&
    isValidTimeZone(city.timeZone)
  );
}

export function loadSavedCity() {
  try {
    const city = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return isValidCity(city) ? city : null;
  } catch {
    return null;
  }
}

export function saveCity(city) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(city));
  } catch {
    // Storage can be blocked; the city just won't be remembered.
  }
}

function partValue(parts, type) {
  return parts.find((part) => part.type === type).value;
}

// Whole days since the epoch for the calendar date that `date` has in `timeZone`.
function calendarDay(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(date);
  const [year, month, day] = ["year", "month", "day"].map((type) => Number(partValue(parts, type)));
  return Date.UTC(year, month - 1, day) / MS_PER_DAY;
}

function dayLabel(date, timeZone, now) {
  const diff = calendarDay(date, timeZone) - calendarDay(now, timeZone);
  if (diff === 0) return t("today");
  if (diff === 1) return t("tomorrow");
  if (diff === -1) return t("yesterday"); // a pass that began just before midnight
  return new Intl.DateTimeFormat(getLanguage(), { timeZone, weekday: "long" }).format(date);
}

export function formatTime(date, timeZone) {
  if (getLanguage() === "en") {
    return new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit" }).format(date);
  }
  // Built from parts so the Turkish form is always 07.05, whatever the browser's locale data says.
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  return `${partValue(parts, "hour")}.${partValue(parts, "minute")}`;
}

function passMinutes(pass) {
  return Math.max(1, Math.round((pass.end.time - pass.start.time) / MS_PER_MINUTE));
}

export function describeNextPass(pass) {
  const minutes = passMinutes(pass);
  return t("nextPass", {
    from: compass(pass.start.azimuth, "from"),
    to: compass(pass.end.azimuth, "to"),
    duration: t(minutes === 1 ? "minuteOne" : "minuteOther", { n: minutes }),
    elevation: Math.round(pass.peak.elevation),
  });
}

export function passDay(pass, timeZone, now) {
  return dayLabel(pass.start.time, timeZone, now);
}

export function passTime(pass, timeZone) {
  return formatTime(pass.start.time, timeZone);
}

// "4 saat 41 dakika sonra", or a call to look outside while it is happening.
export function describeCountdown(pass, now) {
  if (now >= pass.start.time) return t("happeningNow");
  const total = Math.ceil((pass.start.time - now) / MS_PER_MINUTE);
  const days = Math.floor(total / 1440);
  const hours = Math.floor((total % 1440) / 60);
  const minutes = total % 60;
  const parts = [];
  if (days) parts.push(t("days", { n: days }));
  if (hours) parts.push(t("hours", { n: hours }));
  if (!days && minutes) parts.push(t("minutesLeft", { n: minutes }));
  return t("startsIn", { duration: parts.join(" ") });
}

export function describePassRow(pass, timeZone, now) {
  return t("passRow", {
    day: dayLabel(pass.start.time, timeZone, now),
    time: formatTime(pass.start.time, timeZone),
    from: compass(pass.start.azimuth, "name"),
    to: compass(pass.end.azimuth, "name"),
    duration: t("minutesShort", { n: passMinutes(pass) }),
  });
}
