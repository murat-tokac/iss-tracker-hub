import assert from "node:assert/strict";
import { test } from "node:test";
import { coveredBy, shiftInside } from "../src/scene/framing.js";

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} is not ${expected}`);

test("something already in view is not moved", () => {
  near(shiftInside(0.5, 0.2, 0, 1), 0);
});

test("something past an edge moves just inside it", () => {
  near(shiftInside(0.95, 0.1, 0, 1), 0.87 - 0.95);
  near(shiftInside(-0.2, 0.1, 0, 1), 0.13 + 0.2);
  // A panel over the right third moves the edge.
  near(shiftInside(0.64, 0.1, 0, 0.65), 0.52 - 0.64);
});

test("something wider than the free space goes in its middle", () => {
  near(shiftInside(0.9, 0.4, 0, 0.6), 0.3 - 0.9);
});

test("a side sheet covers the right and a bottom sheet the bottom", () => {
  const screen = { width: 1000, height: 800 };
  assert.deepEqual(coveredBy({ width: 400, height: 800 }, screen), { right: 0.4, bottom: 0 });
  assert.deepEqual(coveredBy({ width: 1000, height: 400 }, screen), { right: 0, bottom: 0.5 });
  assert.deepEqual(coveredBy({ width: 0, height: 0 }, screen), { right: 0, bottom: 0 });
  assert.deepEqual(coveredBy(null, screen), { right: 0, bottom: 0 });
});
