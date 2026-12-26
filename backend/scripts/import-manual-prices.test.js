const { test } = require("node:test");
const assert = require("node:assert/strict");
const {
  HEADERS,
  importRow,
  normalizeCheckedAt,
  parseCsv,
  validateRow,
} = require("./import-manual-prices");
const { isRetailerProductUrl, mapComparisonRows } = require("../src/services/comparisonService");

const validRow = {
  barcode: "03337875597388",
  product_name: "Moisturising Cream",
  brand: "CeraVe",
  size_amount: "340",
  size_unit: "grams",
  retailer: "Boots Ireland",
  store_location: "Dublin",
  price: "12.50",
  currency: "EUR",
  product_url: "https://www.boots.ie/example",
  checked_at: "2026-12-26 14:30:00",
  evidence_reference: "Public product page checked manually",
};

test("parses the header-only CSV template and quoted fields", () => {
  assert.deepEqual(parseCsv(`${HEADERS.join(",")}\n`), []);
  const parsed = parseCsv(`${HEADERS.join(",")}\n${Object.values(validRow).map(value => `"${value}"`).join(",")}`);
  assert.equal(parsed[0].barcode, "03337875597388");
  assert.equal(parsed[0].store_location, "Dublin");
});

test("accepts positive exact-shape EUR and GBP observations and preserves timestamp", () => {
  assert.equal(validateRow(validRow), null);
  assert.equal(validateRow({ ...validRow, retailer: "Superdrug", currency: "GBP" }), null);
  assert.equal(normalizeCheckedAt("2026-12-26T14:30"), "2026-12-26 14:30:00");
  assert.equal(normalizeCheckedAt("2026-12-26T17:39:44Z"), "2026-12-26 17:39:44");
  assert.equal(normalizeCheckedAt("2026-12-26T19:39:44+02:00"), "2026-12-26 17:39:44");
  assert.equal(normalizeCheckedAt("2026-02-30T17:39:44Z"), null);
});

test("rejects invalid barcode, price, currency, size and missing evidence", () => {
  assert.match(validateRow({ ...validRow, barcode: "12-34" }), /barcode/);
  assert.match(validateRow({ ...validRow, price: "0" }), /Price/);
  assert.match(validateRow({ ...validRow, currency: "USD" }), /Currency/);
  assert.match(validateRow({ ...validRow, size_unit: "scoop" }), /size/);
  assert.match(validateRow({ ...validRow, evidence_reference: "" }), /evidence/);
});

test("rejects missing observation timestamp and non-HTTPS retailer URL", () => {
  assert.match(validateRow({ ...validRow, checked_at: "" }), /checked_at/);
  assert.match(validateRow({ ...validRow, checked_at: "2026-02-30 14:30:00" }), /checked_at/);
  assert.match(validateRow({ ...validRow, product_url: "http://boots.ie/product" }), /HTTPS/);
});

function makeFakeDatabase({ existingProduct = true, failObservationInsert = false } = {}) {
  const state = {
    products: existingProduct ? [{ id: 8, barcode: validRow.barcode, brand: validRow.brand, product_name: validRow.product_name, size_amount: 340, size_unit: "g", size_label: "340 g" }] : [],
    retailers: [
      { id: 1, retailer_key: "boots_ie", name: "Boots Ireland", website_host: "boots.ie", default_currency: "EUR" },
      { id: 2, retailer_key: "superdrug_uk", name: "Superdrug UK (Ireland delivery)", website_host: "superdrug.com", default_currency: "GBP" },
      { id: 3, retailer_key: "roches_pharmacy_ie", name: "Roches Pharmacy", website_host: "rochespharmacy.ie", default_currency: "EUR", access_status: "not_configured" },
      { id: 4, retailer_key: "ch_tralee_ie", name: "CH Tralee", website_host: "chtralee.com", default_currency: "EUR", access_status: "not_configured" },
    ],
    retailerProducts: [],
    observations: [],
    nextRetailerProductId: 10,
    nextProductId: 20,
    rollbackCount: 0,
  };
  const database = {
    state,
    async getConnection() {
      let snapshot;
      return {
        async beginTransaction() { snapshot = structuredClone({ products: state.products, retailerProducts: state.retailerProducts, observations: state.observations, nextRetailerProductId: state.nextRetailerProductId, nextProductId: state.nextProductId }); },
        async commit() {},
        async rollback() {
          state.products = snapshot.products;
          state.retailerProducts = snapshot.retailerProducts;
          state.observations = snapshot.observations;
          state.nextRetailerProductId = snapshot.nextRetailerProductId;
          state.nextProductId = snapshot.nextProductId;
          state.rollbackCount += 1;
        },
        release() {},
        async execute(sql, parameters) {
          if (sql.includes("FROM beauty_products")) return [[state.products.find(product => product.barcode === parameters[0])].filter(Boolean)];
          if (sql.includes("INSERT INTO beauty_products")) {
            const [barcode, brand, productName, sizeAmount, sizeUnit, sizeLabel] = parameters;
            const product = { id: state.nextProductId++, barcode, brand, product_name: productName, size_amount: sizeAmount, size_unit: sizeUnit, size_label: sizeLabel, product_data_source: "open_beauty_facts" };
            state.products.push(product);
            return [{ insertId: product.id }];
          }
          if (sql.includes("FROM retailers")) {
            const retailer = state.retailers.find(item => item.retailer_key === parameters[0] || item.name.toLowerCase() === parameters[1]);
            return [[retailer].filter(Boolean)];
          }
          if (sql.includes("INSERT INTO retailer_products")) {
            const [retailerId, productId, sku, name, sizeLabel, sizeAmount, sizeUnit, barcode, url] = parameters;
            let item = state.retailerProducts.find(existing => existing.retailerId === retailerId && existing.sku === sku);
            if (!item) {
              item = { id: state.nextRetailerProductId++, retailerId, productId, sku };
              state.retailerProducts.push(item);
            }
            Object.assign(item, { name, sizeLabel, sizeAmount, sizeUnit, barcode, url });
            return [[]];
          }
          if (sql.includes("FROM retailer_products")) {
            const item = state.retailerProducts.find(existing => existing.retailerId === parameters[0] && existing.sku === parameters[1]);
            return [[item ? { id: item.id } : undefined].filter(Boolean)];
          }
          if (sql.includes("FROM price_observations")) {
            const [retailerProductId, amount, currency, observedAt] = parameters;
            const found = state.observations.find(item => item.retailerProductId === retailerProductId && item.amount === amount && item.currency === currency && item.observedAt === observedAt);
            return [[found ? { id: found.id } : undefined].filter(Boolean)];
          }
          if (sql.includes("INSERT INTO price_observations")) {
            if (failObservationInsert) throw new Error("simulated observation insert failure");
            const [retailerProductId, amount, currency, storeLocation, observedAt, , evidenceReference] = parameters;
            state.observations.push({ id: state.observations.length + 1, retailerProductId, amount, currency, storeLocation, observedAt, evidenceReference, sourceType: "manual" });
            return [[]];
          }
          throw new Error(`Unexpected SQL in importer test: ${sql}`);
        },
      };
    },
  };
  return database;
}

test("reuses an existing exact canonical product without querying Open Beauty Facts", async () => {
  const database = makeFakeDatabase();
  let lookupCount = 0;
  assert.deepEqual(await importRow(validRow, database, async () => { lookupCount += 1; return null; }), { status: "imported" });
  assert.equal(lookupCount, 0);
  assert.equal(database.state.products.length, 1);
  assert.equal(database.state.products[0].id, 8);
});

const factsProduct = {
  id: validRow.barcode,
  name: validRow.product_name,
  brand: validRow.brand,
  quantity: "340 g",
};

test("registers a new product from an exact Open Beauty Facts barcode and canonical fields", async () => {
  const database = makeFakeDatabase({ existingProduct: false });
  let requestedBarcode = null;
  const result = await importRow(validRow, database, async barcode => { requestedBarcode = barcode; return factsProduct; });
  assert.deepEqual(result, { status: "imported" });
  assert.equal(requestedBarcode, validRow.barcode);
  assert.equal(database.state.products.length, 1);
  assert.deepEqual(
    [database.state.products[0].barcode, database.state.products[0].brand, database.state.products[0].product_name, database.state.products[0].size_amount, database.state.products[0].size_unit, database.state.products[0].product_data_source],
    [validRow.barcode, validRow.brand, validRow.product_name, 340, "g", "open_beauty_facts"]
  );
});

test("rejects an unknown barcode without creating any canonical or retailer records", async () => {
  const database = makeFakeDatabase({ existingProduct: false });
  const result = await importRow(validRow, database, async () => null);
  assert.equal(result.status, "rejected");
  assert.match(result.reason, /Open Beauty Facts has no product/);
  assert.equal(database.state.products.length, 0);
  assert.equal(database.state.retailerProducts.length, 0);
});

test("rejects an Open Beauty Facts response whose returned barcode is not exact", async () => {
  const database = makeFakeDatabase({ existingProduct: false });
  const result = await importRow(validRow, database, async () => ({ ...factsProduct, id: `0${validRow.barcode}` }));
  assert.equal(result.status, "rejected");
  assert.match(result.reason, /did not return this exact barcode/);
  assert.equal(database.state.products.length, 0);
});

test("rejects a size mismatch from Open Beauty Facts before registering the product", async () => {
  const database = makeFakeDatabase({ existingProduct: false });
  const result = await importRow({ ...validRow, size_amount: "250" }, database, async () => factsProduct);
  assert.equal(result.status, "rejected");
  assert.match(result.reason, /exact normalized size/);
  assert.equal(database.state.products.length, 0);
});

test("skips a duplicate import and keeps a second retailer separately", async () => {
  const database = makeFakeDatabase();
  assert.deepEqual(await importRow(validRow, database), { status: "imported" });
  assert.deepEqual(await importRow(validRow, database), { status: "duplicate" });
  assert.equal(database.state.observations.length, 1);
  assert.equal(database.state.observations[0].sourceType, "manual");

  const secondRetailer = {
    ...validRow,
    retailer: "Superdrug",
    currency: "GBP",
    price: "15.00",
    product_url: "https://www.superdrug.com/example",
    checked_at: "2026-12-26 15:30:00",
  };
  assert.deepEqual(await importRow(secondRetailer, database), { status: "imported" });
  assert.equal(database.state.observations.length, 2);
  assert.deepEqual(database.state.observations.map(item => item.currency), ["EUR", "GBP"]);
});

test("recognizes Roches Pharmacy and CH Tralee, validates their HTTPS domains, and imports manual observations", async () => {
  const retailers = [
    { retailer: "Roches Pharmacy", id: 3, host: "rochespharmacy.ie", url: "https://rochespharmacy.ie/product" },
    { retailer: "CH Tralee", id: 4, host: "chtralee.com", url: "https://www.chtralee.com/product" },
  ];
  for (const retailer of retailers) {
    assert.equal(isRetailerProductUrl(retailer.url, retailer.host), true);
    assert.equal(isRetailerProductUrl(`https://unrelated.example/${retailer.id}`, retailer.host), false);
    assert.equal(isRetailerProductUrl(`https://${retailer.host}.unrelated.example/product`, retailer.host), false);
    assert.equal(isRetailerProductUrl(`http://${retailer.host}/product`, retailer.host), false);
    const database = makeFakeDatabase();
    const result = await importRow({ ...validRow, retailer: retailer.retailer, product_url: retailer.url }, database);
    assert.deepEqual(result, { status: "imported" });
    assert.equal(database.state.retailerProducts[0].retailerId, retailer.id);
    assert.equal(database.state.observations[0].sourceType, "manual");
  }
});

test("manual observations do not depend on affiliate approval status", () => {
  const row = {
    product_id: 1,
    barcode: validRow.barcode,
    brand: validRow.brand,
    product_name: validRow.product_name,
    size_amount: 340,
    size_unit: "g",
    size_label: "340 g",
    retailer_id: 3,
    retailer_name: "Roches Pharmacy",
    website_host: "rochespharmacy.ie",
    access_status: "not_configured",
    retailer_product_id: 30,
    retailer_product_name: validRow.product_name,
    retailer_size_label: "340 g",
    retailer_size_amount: 340,
    retailer_size_unit: "g",
    product_url: "https://rochespharmacy.ie/product",
    match_status: "manual_verified",
    observation_id: 40,
    amount: "12.50",
    currency: "EUR",
    source_type: "manual",
    verification_status: "manual",
    observed_at: new Date("2026-12-26T14:30:00Z"),
    fetched_at: new Date("2026-12-26T14:30:00Z"),
    valid_until: new Date("2026-12-26T14:30:00Z"),
  };
  const comparison = mapComparisonRows([row]);
  assert.equal(comparison.offers.length, 1);
  assert.equal(comparison.offers[0].sourceLabel, "Manually checked");
  assert.equal(comparison.offers[0].verified, false);
});

test("rejects a CSV row when the canonical barcode product has a different exact size", async () => {
  const database = makeFakeDatabase();
  database.state.products[0].size_amount = 250;
  const result = await importRow(validRow, database);
  assert.equal(result.status, "rejected");
  assert.match(result.reason, /exact normalized size/);
});

test("rolls back canonical product and retailer mapping when observation insertion fails", async () => {
  const database = makeFakeDatabase({ existingProduct: false, failObservationInsert: true });
  await assert.rejects(importRow(validRow, database, async () => factsProduct), /simulated observation insert failure/);
  assert.equal(database.state.rollbackCount, 1);
  assert.equal(database.state.products.length, 0);
  assert.equal(database.state.retailerProducts.length, 0);
  assert.equal(database.state.observations.length, 0);
});
