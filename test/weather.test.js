import assert from "node:assert/strict";
import { test } from "node:test";
import { loadClouds, skyAt } from "../src/weather.js";

const NOON = Date.parse("2026-12-25T12:00:00Z");
const HOUR = 3_600_000;
const hours = [10, 30, 31, 70, 71, null].map((cover, index) => ({ time: NOON + index * HOUR, cover }));

test("cloud cover becomes clear, partly or overcast", () => {
  const names = hours.map(({ time }) => skyAt(hours, new Date(time)));
  assert.deepEqual(names, ["clear", "clear", "partly", "partly", "overcast", null]);
});

test("the nearest hour counts, and nothing is guessed outside the forecast", () => {
  assert.equal(skyAt(hours, new Date(NOON + 3.6 * HOUR)), "overcast");
  assert.equal(skyAt(hours, new Date(NOON + 3.4 * HOUR)), "partly");
  assert.equal(skyAt(hours, new Date(NOON - 2 * HOUR)), null);
  assert.equal(skyAt(hours, new Date(NOON + 9 * HOUR)), null);
  assert.equal(skyAt(null, new Date(NOON)), null);
});

test("the forecast is asked for once, with a rounded location", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => ({
    ok: true,
    json: async () => ({ hourly: { time: [NOON / 1000], cloud_cover: [5] } }),
  }));
  const clouds = await loadClouds({ lat: 38.41273, lon: 27.13838 });
  await loadClouds({ lat: 38.41273, lon: 27.13838 });
  assert.deepEqual(clouds, [{ time: NOON, cover: 5 }]);
  assert.equal(fetch.mock.callCount(), 1);
  const url = new URL(fetch.mock.calls[0].arguments[0]);
  assert.equal(url.searchParams.get("latitude"), "38.4");
  assert.equal(url.searchParams.get("longitude"), "27.1");
});

test("a failing service is reported and not remembered", async (t) => {
  t.mock.method(globalThis, "fetch", async () => ({ ok: false, status: 503 }));
  await assert.rejects(loadClouds({ lat: 1, lon: 1 }));
  await assert.rejects(loadClouds({ lat: 1, lon: 1 }));
});
