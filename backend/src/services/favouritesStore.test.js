const { test } = require("node:test");
const assert = require("node:assert/strict");
const { loadFavourites, saveFavourites, toggleFavourite } = require("../../../src/services/favouritesStore");

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    async getItem(key) { return values.has(key) ? values.get(key) : null; },
    async setItem(key, value) { values.set(key, value); },
  };
}

test("favourites load, toggle, persist and reload using the same product key", async () => {
  const storage = memoryStorage();
  const product = { id: "3337875917872", name: "Anthelios", brand: "La Roche-Posay", categories: "Sunscreens", ingredients: "", image: "", quantity: "150 ml", countries: "Ireland" };
  const initial = await loadFavourites(storage, []);
  const added = toggleFavourite(initial, product);
  await saveFavourites(storage, added);
  assert.deepEqual(await loadFavourites(storage, []), [product]);
  assert.deepEqual(toggleFavourite(added, product), []);
});

test("legacy favourite IDs migrate to available products", async () => {
  const storage = memoryStorage({ "salesfinder.favouriteProductIds": '["legacy-id"]' });
  const legacy = { id: "legacy-id", name: "Saved product", brand: "Brand", price: 10, category: "skincare", description: "Sample", rating: 4 };
  assert.deepEqual(await loadFavourites(storage, [legacy]), [legacy]);
});
