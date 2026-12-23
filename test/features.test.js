import assert from "node:assert/strict";
import { test } from "node:test";
import { createCalendarEvent } from "../src/calendar.js";
import { findNextPlace } from "../src/next-place.js";

test("a calendar event has UTC times, escaped text and a reminder", () => {
  const text = createCalendarEvent({
    start: new Date("2026-12-24T07:08:22+03:00"),
    end: new Date("2026-12-24T07:12:24+03:00"),
    title: "Pass, Ankara",
    details: "Look north; then northeast",
  });
  assert.match(text, /DTSTART:20261224T040822Z\r\n/);
  assert.match(text, /DTEND:20261224T041224Z\r\n/);
  assert.match(text, /SUMMARY:Pass\\, Ankara\r\n/);
  assert.match(text, /DESCRIPTION:Look north\\; then northeast\r\n/);
  assert.match(text, /TRIGGER:-PT10M/);
});

test("the next place is the first different one on the way", () => {
  // A made-up path straight east along 39° N: Türkiye first, then Iran or Armenia.
  const start = Date.parse("2026-12-24T00:00:00Z");
  const orbit = { at: (date) => ({ lat: 39, lon: 35 + (date - start) / 20_000 }) };
  const next = findNextPlace(orbit, new Date(start));
  assert.notEqual(next.place.en, "Türkiye");
  assert.ok(next.at.getTime() > start + 100_000);
});
