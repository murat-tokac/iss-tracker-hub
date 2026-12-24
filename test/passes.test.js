import assert from "node:assert/strict";
import { test } from "node:test";
import { searchCities } from "../src/passes.js";

const place = (name, feature_code) => ({
  name, feature_code, latitude: 38.4, longitude: 27.1, timezone: "Europe/Istanbul", country_code: "TR",
});

function answerWith(t, results) {
  t.mock.method(globalThis, "fetch", async () => ({ ok: true, json: async () => ({ results }) }));
}

test("the city search leaves out mountains, airports and unknown kinds", async (t) => {
  answerWith(t, [
    place("Boz Dağ", "MTS"), place("İzmir", "PPLA"), place("Kaklıç", "AIRP"), place("İzmirli", "PPL"), place("?"),
  ]);
  const cities = await searchCities("İzmir", "tr");
  assert.deepEqual(cities.map(({ name }) => name), ["İzmir, Türkiye", "İzmirli, Türkiye"]);
});

test("the city search shows at most five places and copes with no match", async (t) => {
  answerWith(t, Array.from({ length: 9 }, (_, i) => place(`Town ${i}`, "PPL")));
  assert.equal((await searchCities("Town", "en")).length, 5);
  answerWith(t, undefined);
  assert.deepEqual(await searchCities("Nowhere", "en"), []);
});
