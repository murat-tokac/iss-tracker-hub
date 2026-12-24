import { browserTimeZone, isValidTimeZone } from "./passes.js";

// The chosen city lives in the address, so the link can be sent to someone else:
// ?city=İzmir, Türkiye&lat=38.413&lon=27.138&tz=Europe/Istanbul
const NAMES = ["city", "lat", "lon", "tz"];
const MAX_NAME_LENGTH = 120;

// The address with this city in it. A position from the device has no name and is never written,
// because people share links without thinking of what they contain.
export function linkForCity(address, city) {
  const url = new URL(address);
  for (const name of NAMES) url.searchParams.delete(name);
  if (city?.name) {
    url.searchParams.set("city", city.name);
    url.searchParams.set("lat", city.lat.toFixed(3));
    url.searchParams.set("lon", city.lon.toFixed(3));
    url.searchParams.set("tz", city.timeZone);
  }
  return url.href;
}

function readNumber(text, limit) {
  const value = text?.trim() ? Number(text) : NaN;
  return Math.abs(value) <= limit ? value : null;
}

// The city in an address, or null. Anyone can write a link, so nothing in it is trusted.
export function cityFromLink(address) {
  const { searchParams } = new URL(address);
  const name = searchParams.get("city")?.trim().slice(0, MAX_NAME_LENGTH);
  const lat = readNumber(searchParams.get("lat"), 90);
  const lon = readNumber(searchParams.get("lon"), 180);
  if (!name || lat === null || lon === null) return null;
  const timeZone = searchParams.get("tz");
  return { name, lat, lon, timeZone: timeZone && isValidTimeZone(timeZone) ? timeZone : browserTimeZone() };
}
