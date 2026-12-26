const { test } = require("node:test");
const assert = require("node:assert/strict");
const { getCommunityPriceObservations, getLatestIrishPriceObservations, sameSize, sameProductSize, preparePriceComparison } = require("./openPricesService");

function item(overrides = {}) {
  return {
    id: 8,
    product_code: "3337875917872",
    price: 20.8,
    currency: "EUR",
    date: "2026-08-24",
    price_is_discounted: true,
    price_without_discount: 26,
    duplicate_of: null,
    product: { code: "3337875917872", source: "obf", product_quantity: 150, product_quantity_unit: "ml" },
    location: { id: 6928, osm_address_country_code: "IE", osm_name: "Point Square Dublin", osm_address_city: "Dublin" },
    proof: { id: 128929, type: "PRICE_TAG", date: "2026-08-24", file_path: "0300/example.jpg" },
    ...overrides,
  };
}

test("Open Prices observations require exact barcode, Irish EUR and exact pack size without a source restriction", async t => {
  const originalFetch = global.fetch;
  t.after(() => { global.fetch = originalFetch; });
  global.fetch = async input => {
    const url = new URL(typeof input === "string" ? input : input.url);
    assert.equal(url.searchParams.get("product_code"), "3337875917872");
    assert.equal(url.searchParams.get("location__osm_address_country_code"), "ie");
    assert.equal(url.searchParams.get("currency"), "EUR");
    assert.equal(url.searchParams.has("product__source"), false);
    return new Response(JSON.stringify({ items: [
      item(),
      item({ id: 9, product: { code: "3337875917872", source: "obf", product_quantity: 50, product_quantity_unit: "ml" } }),
      item({ id: 10, location: { osm_address_country_code: "FR" } }),
      item({ id: 11, currency: "GBP" }),
      item({ id: 12, duplicate_of: 8 }),
      item({ id: 13, product: { code: "3337875917873", source: "obf", product_quantity: 150, product_quantity_unit: "ml" } }),
    ], pages: 1 }), { status: 200 });
  };

  const observations = await getCommunityPriceObservations("3337875917872", "150 ml");
  assert.equal(observations.length, 1);
  assert.equal(observations[0].price, 20.8);
  assert.equal(observations[0].location.name, "Point Square Dublin, Dublin");
  assert.equal(observations[0].location.id, "6928");
  assert.equal(observations[0].priceIsDiscounted, true);
  assert.equal(observations[0].priceWithoutDiscount, 26);
  assert.equal(observations[0].savings, 5.2);
  assert.equal(observations[0].proof.id, "128929");
});

test("discount is withheld unless the previous source price is higher", async t => {
  const originalFetch = global.fetch;
  t.after(() => { global.fetch = originalFetch; });
  global.fetch = async () => new Response(JSON.stringify({
    items: [item({ price_without_discount: 26, price_is_discounted: false })], pages: 1,
  }), { status: 200 });
  const [observation] = await getCommunityPriceObservations("3337875917872", "150 ml");
  assert.equal(observation.priceIsDiscounted, false);
  assert.equal(observation.priceWithoutDiscount, null);
  assert.equal(observation.savings, null);
});

test("discovery walks available pages and keeps eligible observations from any source", async t => {
  const originalFetch = global.fetch;
  t.after(() => { global.fetch = originalFetch; });
  const requestedPages = [];
  global.fetch = async input => {
    const url = new URL(typeof input === "string" ? input : input.url);
    requestedPages.push(Number(url.searchParams.get("page")));
    assert.equal(url.searchParams.get("location__osm_address_country_code"), "ie");
    assert.equal(url.searchParams.get("currency"), "EUR");
    assert.equal(url.searchParams.has("product__source"), false);
    const page = Number(url.searchParams.get("page"));
    return new Response(JSON.stringify({ items: [item({
      id: page,
      product_code: `33378759178${page}2`,
      product: { code: `33378759178${page}2`, source: "other-source", product_quantity: 150, product_quantity_unit: "ml" },
      date: `2026-08-${String(20 + page).padStart(2, "0")}`,
    })], pages: 4 }), { status: 200 });
  };
  const observations = await getLatestIrishPriceObservations();
  assert.deepEqual(requestedPages, [1, 2, 3, 4]);
  assert.equal(observations.length, 4);
  assert.deepEqual(observations.map(observation => observation.date), ["2026-08-24", "2026-08-23", "2026-08-22", "2026-08-21"]);
});

test("pack sizes are exact and do not treat different quantities as equivalents", () => {
  assert.equal(sameSize("150 ml", { product_quantity: 150, product_quantity_unit: "ml" }), true);
  assert.equal(sameSize("150 ml", { product_quantity: 50, product_quantity_unit: "ml" }), false);
  assert.equal(sameSize("150 ml", { product_quantity: 0.15, product_quantity_unit: "l" }), false);
  assert.equal(sameSize("2 x 75 ml", { product_quantity: 150, product_quantity_unit: "ml" }), false);
  assert.equal(sameProductSize("150 ml", "150ml"), true);
  assert.equal(sameProductSize("150 ml", "50 ml"), false);
  assert.equal(sameProductSize("150 ml", "0.15 l"), false);
  assert.equal(sameProductSize("2 x 75 ml", "150 ml"), false);
});

test("walks paginated observations sequentially and removes repeated records", async t => {
  const originalFetch = global.fetch;
  t.after(() => { global.fetch = originalFetch; });
  const requestedPages = [];
  global.fetch = async input => {
    const url = new URL(typeof input === "string" ? input : input.url);
    requestedPages.push(Number(url.searchParams.get("page")));
    return new Response(JSON.stringify({ items: [item()], pages: 2 }), { status: 200 });
  };
  const observations = await getCommunityPriceObservations("3337875917872", "150 ml");
  assert.deepEqual(requestedPages, [1, 2]);
  assert.equal(observations.length, 1);
});

test("zero and one observation never claim a comparison", () => {
  assert.deepEqual(preparePriceComparison([]), {
    observations: [], recordedPriceCount: 0, distinctLocationCount: 0, canCompare: false,
  });
  const one = { id: "1", price: 20.8, date: "2026-08-24", location: { id: "shop-a" } };
  const result = preparePriceComparison([one]);
  assert.equal(result.canCompare, false);
  assert.equal(result.recordedPriceCount, 1);
  assert.deepEqual(result.observations, [one]);
});

test("two or more observations from different locations compare and sort lowest first", () => {
  const observations = [
    { id: "high", price: 26, date: "2026-08-24", location: { id: "shop-a" } },
    { id: "low", price: 20.8, date: "2026-08-20", location: { id: "shop-b" } },
    { id: "mid", price: 22, date: "2026-08-22", location: { id: "shop-a" } },
  ];
  const result = preparePriceComparison(observations);
  assert.equal(result.canCompare, true);
  assert.equal(result.distinctLocationCount, 2);
  assert.deepEqual(result.observations.map(item => item.price), [20.8, 22, 26]);
});

test("multiple observations at one location remain historical records, not a comparison", () => {
  const observations = [
    { id: "older", price: 20.8, date: "2026-08-20", location: { id: "shop-a" } },
    { id: "newer", price: 26, date: "2026-08-24", location: { id: "shop-a" } },
  ];
  const result = preparePriceComparison(observations);
  assert.equal(result.canCompare, false);
  assert.equal(result.recordedPriceCount, 2);
  assert.equal(result.distinctLocationCount, 1);
  assert.deepEqual(result.observations.map(item => item.id), ["newer", "older"]);
});
