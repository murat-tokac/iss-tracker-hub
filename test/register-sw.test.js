import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import vm from "node:vm";

const script = readFileSync(new URL("../public/registerSW.js", import.meta.url), "utf8");

async function run(register) {
  const warnings = [];
  let onLoad;
  vm.runInNewContext(script, {
    URL,
    console: { warn: (...parts) => warnings.push(parts.join(" ")) },
    document: { currentScript: { src: "https://example.org/iss-tracker-hub/registerSW.js" } },
    navigator: { serviceWorker: { register } },
    window: { addEventListener: (name, listener) => name === "load" && (onLoad = listener) },
  });
  onLoad();
  await new Promise(setImmediate); // an unhandled rejection would fail the test here
  return warnings;
}

test("the service worker is registered for the folder of the page", async () => {
  const calls = [];
  const warnings = await run(async (url, { scope }) => calls.push([url, scope]));
  assert.deepEqual(calls, [["/iss-tracker-hub/sw.js", "/iss-tracker-hub/"]]);
  assert.deepEqual(warnings, []);
});

test("a failed registration is caught", async () => {
  const warnings = await run(() => Promise.reject(new TypeError("unknown error")));
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /unknown error/);
});
