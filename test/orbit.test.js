import assert from "node:assert/strict";
import { test } from "node:test";
import { createOrbit, findVisiblePasses, passTrack, sunElevation, sunPosition } from "../src/orbit.js";
import { isUsable, parseTle, tleEpoch } from "../src/tle.js";

const TLE = `ISS (ZARYA)
1 25544U 98067A   26357.51045748  .00004187  00000+0  81399-4 0  9990
2 25544  51.6328  83.0428 0006747 159.0065 201.1202 15.49964450601105`;

const ANKARA = { lat: 39.93, lon: 32.86 };
const orbit = createOrbit(parseTle(TLE));

// Independent reference: heavens-above.com, Ankara, same week (UTC+3).
// [start, start elevation, peak, peak elevation, end]
const REFERENCE = [
  ["2026-12-24T07:08:22", 10, "2026-12-24T07:10:23", 15, "2026-12-24T07:12:24"],
  ["2026-12-25T06:21:49", 13, "2026-12-25T06:21:49", 13, "2026-12-25T06:23:21"],
  ["2026-12-26T07:08:18", 12, "2026-12-26T07:10:47", 24, "2026-12-26T07:13:35"],
  ["2026-12-27T06:21:53", 18, "2026-12-27T06:22:14", 18, "2026-12-27T06:24:38"],
];

function assertNear(actual, expected, tolerance, label) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} is not near ${expected}`);
}

test("visible passes match an independent source", () => {
  const passes = findVisiblePasses(orbit, ANKARA, { from: new Date("2026-12-24T01:00:00+03:00"), days: 4 });
  assert.equal(passes.length, REFERENCE.length);
  REFERENCE.forEach(([start, startElevation, peak, peakElevation, end], index) => {
    const pass = passes[index];
    const seconds = (time) => new Date(`${time}+03:00`) / 1000;
    assertNear(pass.start.time / 1000, seconds(start), 15, "start");
    assertNear(pass.peak.time / 1000, seconds(peak), 15, "peak");
    assertNear(pass.end.time / 1000, seconds(end), 15, "end");
    assertNear(pass.start.elevation, startElevation, 1, "start elevation");
    assertNear(pass.peak.elevation, peakElevation, 1, "peak elevation");
  });
});

test("a pass track starts, peaks and ends with its pass", () => {
  const [pass] = findVisiblePasses(orbit, ANKARA, { from: new Date("2026-12-24T01:00:00+03:00"), days: 1 });
  const track = passTrack(orbit, ANKARA, pass);
  assert.equal(track.length, 41);
  assertNear(track[0].azimuth, pass.start.azimuth, 0.01, "start azimuth");
  assertNear(track.at(-1).azimuth, pass.end.azimuth, 0.01, "end azimuth");
  assertNear(Math.max(...track.map((point) => point.elevation)), pass.peak.elevation, 0.2, "peak");
  // Seen low in the north from Ankara, so the station itself is well north of the city.
  assert.ok(track.every((point) => point.lat > ANKARA.lat && point.altKm > 400));
});

test("old orbits and predictions for later days are refused", () => {
  const tle = parseTle(TLE);
  const epoch = tleEpoch(tle);
  const day = 86_400_000;
  assert.equal(isUsable(tle, epoch + day), true);
  assert.equal(isUsable(tle, epoch - 0.2 * day), true);
  assert.equal(isUsable(tle, epoch + 8 * day), false);
  assert.equal(isUsable(tle, epoch - 9 * day), false);
});

test("every visible pass happens in a dark sky", () => {
  for (const { start, end } of findVisiblePasses(orbit, ANKARA, { from: new Date("2026-12-24T00:00:00Z") })) {
    assert.ok(sunElevation(ANKARA, start.time) <= -6);
    assert.ok(sunElevation(ANKARA, end.time) <= -6);
  }
});

test("the ISS stays within its real limits", () => {
  for (let minute = 0; minute < 24 * 60; minute += 7) {
    const { lat, lon, altKm, speedKmh } = orbit.at(new Date(Date.UTC(2026, 11, 24, 0, minute)));
    assert.ok(Math.abs(lat) < 52 && Math.abs(lon) <= 180);
    assert.ok(altKm > 380 && altKm < 450);
    assert.ok(speedKmh > 27_300 && speedKmh < 27_900);
  }
});

test("the Sun is over the right latitude at solstice and equinox", () => {
  assertNear(sunPosition(new Date("2026-06-21T12:00:00Z")).lat, 23.44, 0.05, "June");
  assertNear(sunPosition(new Date("2026-12-21T12:00:00Z")).lat, -23.44, 0.05, "December");
  assertNear(sunPosition(new Date("2026-03-20T14:46:00Z")).lat, 0, 0.05, "March");
});

test("newer orbit data moves the station without a new orbit object", () => {
  const live = createOrbit(parseTle(TLE));
  const date = new Date("2026-12-24T12:00:00Z");
  const before = live.at(date);
  // The same orbit with the station a quarter of a turn further along.
  const line2 = parseTle(TLE).line2.replace("201.1202", "291.1202");
  live.update({ line1: parseTle(TLE).line1, line2 });
  assert.ok(Math.abs(live.at(date).lat - before.lat) + Math.abs(live.at(date).lon - before.lon) > 20);
});

test("bad orbit data is rejected", () => {
  assert.throws(() => parseTle("No GP data found"));
  assert.throws(() => parseTle(TLE.slice(0, 100)));
});

test("the age of orbit data is read from the data itself", () => {
  assert.equal(new Date(tleEpoch(parseTle(TLE))).toISOString().slice(0, 16), "2026-12-23T12:15");
});
