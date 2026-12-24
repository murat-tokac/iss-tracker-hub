import assert from "node:assert/strict";
import { test } from "node:test";
import { passMinutes, passQuality } from "../src/pass-quality.js";

function pass(elevation, minutes) {
  const start = Date.parse("2026-12-25T06:00:00Z");
  return {
    start: { time: new Date(start) },
    peak: { elevation },
    end: { time: new Date(start + minutes * 60_000) },
  };
}

test("low or short passes are weak", () => {
  assert.equal(passQuality(pass(15, 1)), "weak");
  assert.equal(passQuality(pass(80, 1)), "weak"); // high, but over at once
  assert.equal(passQuality(pass(12, 6)), "weak"); // long, but behind the houses
});

test("the limits themselves already count", () => {
  assert.equal(passQuality(pass(19.9, 5)), "weak");
  assert.equal(passQuality(pass(20, 2)), "good");
  assert.equal(passQuality(pass(44.9, 6)), "good");
  assert.equal(passQuality(pass(70, 3)), "good");
  assert.equal(passQuality(pass(45, 4)), "great");
});

test("the length is the one shown to the visitor", () => {
  assert.equal(passMinutes(pass(30, 0.6)), 1);
  assert.equal(passMinutes(pass(30, 1.6)), 2);
});
