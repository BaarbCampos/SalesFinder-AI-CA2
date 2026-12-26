const { test } = require("node:test");
const assert = require("node:assert/strict");
const { hasExactProductSize, isRetailerProductUrl, mapComparisonRows } = require("./comparisonService");

function offerRow(overrides = {}) {
  const now = Date.now();
  return {
    product_id: 1,
    barcode: "3337875597388",
    brand: "CeraVe",
    product_name: "Moisturising Cream",
    variant_description: "",
    size_amount: 340,
    size_unit: "g",
    size_label: "340 g",
    retailer_id: 1,
    retailer_name: "Boots Ireland",
    website_host: "boots.ie",
    access_status: "approved",
    retailer_product_id: 101,
    retailer_product_name: "CeraVe Moisturising Cream 340 g",
    retailer_size_label: "340 g",
    retailer_size_amount: 340,
    retailer_size_unit: "g",
    product_url: "https://www.boots.ie/example-product",
    match_status: "gtin_verified",
    observation_id: 201,
    amount: "12.00",
    currency: "EUR",
    price_type: "regular",
    availability: "unknown",
    source_type: "awin",
    verification_status: "verified",
    fetched_at: new Date(now - 1000),
    valid_until: new Date(now + 60_000),
    ...overrides,
  };
}

test("marks the lowest price only across two current, verified EUR retailer offers", () => {
  const now = Date.now();
  const comparison = mapComparisonRows([
    offerRow({ retailer_id: 1, retailer_name: "Boots Ireland", amount: "12.00" }),
    offerRow({
      retailer_id: 2,
      retailer_name: "Brown Thomas",
      website_host: "brownthomas.com",
      product_url: "https://www.brownthomas.com/example-product",
      retailer_product_id: 102,
      observation_id: 202,
      amount: "10.00",
      source_type: "rakuten",
    }),
  ], now);

  assert.equal(comparison.offers[0].lowestVerifiedPrice, false);
  assert.equal(comparison.offers[1].lowestVerifiedPrice, true);
  assert.equal(comparison.offers.every(offer => offer.verified), true);
});

test("does not treat manual, sample, expired, or non-EUR offers as verified lows", () => {
  const now = Date.now();
  const comparison = mapComparisonRows([
    offerRow({ verification_status: "manual", source_type: "manual" }),
    offerRow({ retailer_id: 2, retailer_product_id: 102, source_type: "sample", verification_status: "sample" }),
    offerRow({
      retailer_id: 3,
      retailer_product_id: 103,
      source_type: "rakuten",
      amount: "1.00",
      valid_until: new Date(now - 1000),
    }),
    offerRow({
      retailer_id: 4,
      retailer_product_id: 104,
      source_type: "awin",
      amount: "2.00",
      currency: "GBP",
    }),
  ], now);

  assert.equal(comparison.offers.some(offer => offer.verified && offer.currency === "GBP"), true);
  assert.equal(comparison.offers.every(offer => !offer.lowestVerifiedPrice), true);
  assert.equal(comparison.offers.filter(offer => offer.sourceType === "manual" || offer.sourceType === "sample")
    .every(offer => !offer.verified), true);
});

test("rejects retailer links outside the retailer HTTPS domain", () => {
  assert.equal(isRetailerProductUrl("https://www.boots.ie/product", "boots.ie"), true);
  assert.equal(isRetailerProductUrl("http://www.boots.ie/product", "boots.ie"), false);
  assert.equal(isRetailerProductUrl("https://boots.ie.attacker.example/product", "boots.ie"), false);
  assert.equal(isRetailerProductUrl("https://example.com/product", "boots.ie"), false);
});

test("requires an exact size and an approved retailer before verifying an offer", () => {
  assert.equal(hasExactProductSize(offerRow()), true);
  assert.equal(hasExactProductSize(offerRow({ retailer_size_amount: 30 })), false);

  const comparison = mapComparisonRows([
    offerRow({ access_status: "pending_approval" }),
    offerRow({ retailer_id: 2, retailer_product_id: 102, retailer_size_unit: "ml" }),
  ]);
  assert.equal(comparison.offers.every(offer => !offer.verified && !offer.lowestVerifiedPrice), true);
});

test("compares manually checked prices across distinct retailers, sorted per currency", () => {
  const manual = (retailerId, price, currency = "EUR", overrides = {}) => offerRow({
    retailer_id: retailerId,
    retailer_name: `Retailer ${retailerId}`,
    website_host: "boots.ie",
    product_url: null,
    retailer_product_id: 300 + retailerId,
    observation_id: 400 + retailerId,
    source_type: "manual",
    verification_status: "manual",
    access_status: "pending_approval",
    amount: String(price),
    currency,
    observed_at: new Date("2026-01-02T09:30:00Z"),
    store_location: `Store ${retailerId}`,
    ...overrides,
  });
  const comparison = mapComparisonRows([
    manual(1, 15, "EUR"),
    manual(2, 12, "EUR"),
    manual(3, 10, "GBP"),
  ]);

  assert.deepEqual(comparison.offers.map(offer => [offer.currency, offer.price]), [["EUR", 12], ["EUR", 15], ["GBP", 10]]);
  assert.equal(comparison.offers[0].lowestObservedPrice, true);
  assert.equal(comparison.offers[1].lowestObservedPrice, false);
  assert.equal(comparison.offers[2].lowestObservedPrice, false);
  assert.equal(comparison.offers[0].sourceLabel, "Manually checked");
  assert.equal(comparison.offers[0].storeLocation, "Store 2");
  assert.equal(comparison.offers[0].verified, false);
});

test("does not claim a comparison for two records at one retailer or for different currencies", () => {
  const manual = (observationId, price, currency, retailerId = 1) => offerRow({
    retailer_id: retailerId,
    retailer_product_id: 500 + retailerId,
    observation_id: observationId,
    source_type: "manual",
    verification_status: "manual",
    access_status: "pending_approval",
    product_url: null,
    amount: String(price),
    currency,
    observed_at: new Date("2026-01-02T09:30:00Z"),
  });
  const oneRetailer = mapComparisonRows([manual(1, 10, "EUR"), manual(2, 9, "EUR")]);
  assert.equal(oneRetailer.offers.every(offer => !offer.lowestObservedPrice), true);
  const splitCurrency = mapComparisonRows([manual(3, 10, "EUR", 1), manual(4, 8, "GBP", 2)]);
  assert.equal(splitCurrency.offers.every(offer => !offer.lowestObservedPrice), true);
});

test("rejects manual price observations with a mismatched exact product size", () => {
  const comparison = mapComparisonRows([offerRow({
    source_type: "manual",
    verification_status: "manual",
    product_url: null,
    retailer_size_amount: 250,
  })]);
  assert.equal(comparison.offers.length, 0);
});
