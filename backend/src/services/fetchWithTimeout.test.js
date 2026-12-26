const { test } = require("node:test");
const assert = require("node:assert/strict");
const { fetchWithTimeout } = require("./fetchWithTimeout");

test("reports a useful upstream host when the backend cannot reach it", async t => {
  const originalFetch = global.fetch;
  t.after(() => { global.fetch = originalFetch; });
  global.fetch = async () => { throw new TypeError("fetch failed"); };
  await assert.rejects(
    fetchWithTimeout("https://world.openbeautyfacts.org/api/v2/search", {}, 100),
    /Could not reach world\.openbeautyfacts\.org.*backend's internet connection/
  );
});

test("reports backend request timeouts separately from network failures", async t => {
  const originalFetch = global.fetch;
  t.after(() => { global.fetch = originalFetch; });
  global.fetch = (_url, { signal }) => new Promise((_resolve, reject) => {
    signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
  });
  await assert.rejects(fetchWithTimeout("https://example.test/data", {}, 5), /Request timed out after 5 ms/);
});
