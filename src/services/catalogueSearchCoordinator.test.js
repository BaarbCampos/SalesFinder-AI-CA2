const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createCatalogueSearchCache, createLatestRequestGuard } = require("./catalogueSearchCoordinator");

test("identical catalogue searches reuse one in-flight request and cache its result", async () => {
  const cache = createCatalogueSearchCache(1000, 4);
  let calls = 0;
  let resolveRequest;
  const loader = () => {
    calls += 1;
    return new Promise(resolve => { resolveRequest = resolve; });
  };
  const first = cache.get("skincare", loader);
  const second = cache.get("skincare", loader);
  await Promise.resolve();
  assert.equal(calls, 1);
  resolveRequest(["product"]);
  assert.deepEqual(await first, ["product"]);
  assert.deepEqual(await second, ["product"]);
  assert.deepEqual(await cache.get("skincare", async () => { calls += 1; return []; }), ["product"]);
  assert.equal(calls, 1);
});

test("a failed catalogue request is not cached", async () => {
  const cache = createCatalogueSearchCache();
  await assert.rejects(cache.get("makeup", async () => { throw new Error("offline"); }), /offline/);
  assert.deepEqual(await cache.get("makeup", async () => ["retry result"]), ["retry result"]);
});

test("only the latest request sequence can update catalogue results", () => {
  const guard = createLatestRequestGuard();
  const slowRequest = guard.next();
  const newestRequest = guard.next();
  assert.equal(guard.isCurrent(slowRequest), false);
  assert.equal(guard.isCurrent(newestRequest), true);
});
