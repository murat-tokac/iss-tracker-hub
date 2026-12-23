import test from "node:test";
import assert from "node:assert/strict";
import { describePlace } from "../src/place.js";

const WELL_KNOWN_POINTS = [
  { label: "Ankara", lat: 39.93, lon: 32.86, en: /^(Turkey|Türkiye)$/, tr: "Türkiye" },
  { label: "Tokyo", lat: 35.68, lon: 139.69, en: "Japan", tr: "Japonya" },
  { label: "Brasília", lat: -15.79, lon: -47.88, en: "Brazil", tr: "Brezilya" },
  { label: "Central US", lat: 39.1, lon: -94.6, en: "United States", tr: "ABD" },
  { label: "London", lat: 51.51, lon: -0.13, en: "United Kingdom", tr: "Birleşik Krallık" },
  { label: "Central Australia", lat: -25.0, lon: 134.0, en: "Australia", tr: "Avustralya" },
  { label: "Kosovo", lat: 42.6, lon: 20.9, en: "Kosovo", tr: "Kosova" },
  { label: "Lesotho (hole in South Africa)", lat: -29.5, lon: 28.2, en: "Lesotho", tr: /^Lesoth?o$/ },
  { label: "South Africa (outside Lesotho)", lat: -26.2, lon: 28.0, en: "South Africa", tr: "Güney Afrika" },
  { label: "Eastern Russia across 180°", lat: 66.5, lon: -175.0, en: "Russia", tr: "Rusya" },
  { label: "Fiji across 180°", lat: -16.5, lon: 179.5, en: "Fiji", tr: "Fiji" },
  { label: "Antarctica (South Pole)", lat: -89.0, lon: 0.0, en: "Antarctica", tr: "Antarktika" },
  { label: "Central Pacific (west of 180°)", lat: 10.0, lon: 175.0, en: "North Pacific Ocean", tr: "Kuzey Pasifik Okyanusu" },
  { label: "Central Pacific (east of 180°)", lat: -10.0, lon: -175.0, en: "South Pacific Ocean", tr: "Güney Pasifik Okyanusu" },
  { label: "Hawaii region sea", lat: 20.0, lon: -160.0, en: "North Pacific Ocean", tr: "Kuzey Pasifik Okyanusu" },
  { label: "Mid North Atlantic", lat: 30.0, lon: -40.0, en: "North Atlantic Ocean", tr: "Kuzey Atlas Okyanusu" },
  { label: "Mid South Atlantic", lat: -20.0, lon: -20.0, en: "South Atlantic Ocean", tr: "Güney Atlas Okyanusu" },
  { label: "Mediterranean Sea", lat: 35.0, lon: 18.0, en: "Mediterranean Sea", tr: "Akdeniz" },
  { label: "Black Sea", lat: 43.0, lon: 34.0, en: "Black Sea", tr: "Karadeniz" },
  { label: "Caribbean Sea", lat: 15.0, lon: -75.0, en: "Caribbean Sea", tr: "Karayip Denizi" },
  { label: "Gulf of Mexico", lat: 25.0, lon: -90.0, en: "Gulf of Mexico", tr: "Meksika Körfezi" },
  { label: "Indian Ocean", lat: -20.0, lon: 80.0, en: "Indian Ocean", tr: "Hint Okyanusu" },
  { label: "Arabian Sea", lat: 15.0, lon: 65.0, en: "Arabian Sea", tr: "Umman Denizi" },
  { label: "South China Sea", lat: 12.0, lon: 114.0, en: "South China Sea", tr: "Güney Çin Denizi" },
  { label: "Tasman Sea", lat: -38.0, lon: 160.0, en: "Tasman Sea", tr: "Tasman Denizi" },
  { label: "Bering Sea (east of 180°)", lat: 58.0, lon: -175.0, en: "Bering Sea", tr: "Bering Denizi" },
  { label: "Caspian Sea", lat: 41.0, lon: 51.0, en: "Caspian Sea", tr: "Hazar Denizi" },
  { label: "Red Sea", lat: 20.0, lon: 38.5, en: "Red Sea", tr: "Kızıldeniz" },
  { label: "Southern Ocean", lat: -62.0, lon: 0.0, en: "Southern Ocean", tr: "Güney Okyanusu" },
];

function assertMatchOrEqual(actual, expected, message) {
  if (expected instanceof RegExp) {
    assert.match(actual, expected, message);
  } else {
    assert.equal(actual, expected, message);
  }
}

test("describePlace resolves well-known land, hole, antimeridian, sea, and ocean points", () => {
  for (const point of WELL_KNOWN_POINTS) {
    const place = describePlace(point.lat, point.lon);
    assertMatchOrEqual(place.en, point.en, `${point.label} (en)`);
    assertMatchOrEqual(place.tr, point.tr, `${point.label} (tr)`);
  }
});

test("describePlace normalizes antimeridian and out-of-range longitudes", () => {
  assert.deepEqual(describePlace(-16.5, 180), describePlace(-16.5, -180));
  assert.deepEqual(describePlace(39.93, 32.86 + 360), describePlace(39.93, 32.86));
  assert.deepEqual(describePlace(10.0, 185.0), describePlace(10.0, -175.0));
});

test("describePlace returns non-empty en and tr strings across a 5-degree global grid", () => {
  for (let lat = -90; lat <= 90; lat += 5) {
    for (let lon = -180; lon <= 180; lon += 5) {
      const place = describePlace(lat, lon);
      assert.equal(typeof place.en, "string", `en at (${lat}, ${lon})`);
      assert.equal(typeof place.tr, "string", `tr at (${lat}, ${lon})`);
      assert.ok(place.en.trim().length > 0, `empty en at (${lat}, ${lon})`);
      assert.ok(place.tr.trim().length > 0, `empty tr at (${lat}, ${lon})`);
    }
  }
});

test("names people actually use", () => {
  assert.equal(describePlace(38.5, 25).tr, "Ege Denizi");
  assert.equal(describePlace(40.7, 28.2).tr, "Marmara Denizi");
  assert.equal(describePlace(4, -53).tr, "Fransız Guyanası");
  assert.equal(describePlace(7.5, -5.5).tr, "Fildişi Sahili");
  assert.equal(describePlace(46.5, 2.5).tr, "Fransa");
});
