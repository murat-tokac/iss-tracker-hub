import assert from "node:assert/strict";
import { test } from "node:test";
import { cityFromLink, linkForCity } from "../src/city-link.js";

const PAGE = "https://example.org/iss-tracker-hub/";
const IZMIR = { name: "İzmir, Türkiye", lat: 38.41273, lon: 27.13838, timeZone: "Europe/Istanbul" };

test("a city survives the trip through a link", () => {
  assert.deepEqual(cityFromLink(linkForCity(PAGE, IZMIR)), { ...IZMIR, lat: 38.413, lon: 27.138 });
});

test("a new city replaces the old one and other parts of the address stay", () => {
  const first = linkForCity(`${PAGE}?ref=a#top`, IZMIR);
  const second = linkForCity(first, { ...IZMIR, name: "Bursa, Türkiye", lat: 40.2 });
  assert.equal(cityFromLink(second).name, "Bursa, Türkiye");
  assert.equal(new URL(second).searchParams.getAll("city").length, 1);
  assert.match(second, /ref=a.*#top$/);
});

test("the position of the device is never written into the address", () => {
  const link = linkForCity(linkForCity(PAGE, IZMIR), { name: null, lat: 41.01234, lon: 28.9, timeZone: "UTC" });
  assert.equal(link, PAGE);
});

test("broken links are ignored", () => {
  for (const query of [
    "", "?city=X", "?city=X&lat=&lon=", "?city=X&lat=91&lon=0", "?city=X&lat=1&lon=181",
    "?city=X&lat=abc&lon=1", "?city=X&lat=Infinity&lon=1", "?city=%20&lat=1&lon=1", "?lat=1&lon=1",
  ]) {
    assert.equal(cityFromLink(PAGE + query), null, query);
  }
});

test("an unknown time zone falls back to the visitor's own, and long names are cut", () => {
  const city = cityFromLink(`${PAGE}?city=${"a".repeat(500)}&lat=1&lon=2&tz=Mars/Olympus`);
  assert.equal(city.timeZone, Intl.DateTimeFormat().resolvedOptions().timeZone);
  assert.equal(city.name.length, 120);
});
