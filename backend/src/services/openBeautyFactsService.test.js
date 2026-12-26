const { test } = require("node:test");
const assert = require("node:assert/strict");
const { searchBeautyProducts, searchBeautyProductsPage, CATEGORY_TAGS } = require("./openBeautyFactsService");

test("search excludes invalid records and ranks complete products with images and sizes first", async t => {
  const originalFetch = global.fetch;
  global.fetch = async () => new Response(JSON.stringify({ products: [
    { code: "1234567890123", product_name: "Hydrating Face Cream", brands: "Brand A", categories_tags: ["en:skincare"] },
    { code: "1234567890124", product_name: "Hydrating Face Cream", brands: "Brand A", categories_tags: ["fr:soins-du-visage"], image_front_url: "https://img.test/cream.jpg", quantity: "50 ml" },
    { code: "1234567890125", product_name: "Unknown", brands: "Brand A", image_url: "https://img.test/unknown.jpg" },
    { code: "bad-barcode", product_name: "Face Cream", brands: "Brand A", image_url: "https://img.test/invalid.jpg" },
    { code: "1234567890126", product_name: "Face Cream", brands: "Unknown", categories_tags: ["en:skin-care-products"], image_url: "https://img.test/unknown-brand.jpg" },
    { code: "1234567890127", product_name: "Hydrating Face Lotion", categories: "nl:Huidverzorging", categories_tags: ["nl:huidverzorging"] },
  ] }), { status: 200 });
  t.after(() => { global.fetch = originalFetch; });

  const products = await searchBeautyProducts("face cream", "skincare");
  assert.deepEqual(products.map(product => product.id), ["1234567890124", "1234567890126", "1234567890127", "1234567890123"]);
  assert.equal(products[0].name, "Hydrating Face Cream");
  assert.equal(products[0].brand, "Brand A");
  assert.equal(products[0].quantity, "50 ml");
  assert.equal(products[1].brand, "");
  assert.equal(products[3].image, "");
  assert.equal(products[3].quantity, "");
});

test("category filters exclude records that do not match the requested product type", async t => {
  const originalFetch = global.fetch;
  global.fetch = async () => new Response(JSON.stringify({ products: [
    { code: "1234567890123", product_name: "Floral Eau de Parfum", brands: "Brand A", categories: "Perfumes", image_url: "https://img.test/perfume.jpg" },
    { code: "1234567890124", product_name: "Hydrating Face Cream", brands: "Brand B", categories: "Face creams", categories_tags: ["en:skin-care-products"], image_url: "https://img.test/cream.jpg" },
  ] }), { status: 200 });
  t.after(() => { global.fetch = originalFetch; });

  const products = await searchBeautyProducts("beauty", "skincare");
  assert.deepEqual(products.map(product => product.name), ["Hydrating Face Cream"]);
});

test("category validation uses normalized multilingual taxonomy tags, never product names", () => {
  const { isRelevantCategory } = require("./openBeautyFactsService");
  assert.equal(isRelevantCategory({ product_name: "Makeup kit", categories_tags: ["fr:maquillage"] }, "makeup"), true);
  assert.equal(isRelevantCategory({ product_name: "Lip gloss", categories_tags: ["en:lip-makeup"] }, "makeup"), true);
  assert.equal(isRelevantCategory({ product_name: "Body wash", categories_tags: ["en:cosmetics"] }, "makeup"), false);
  assert.equal(isRelevantCategory({ product_name: "Makeup hair gel", categories_tags: ["en:hair-care"] }, "makeup"), false);
  assert.equal(isRelevantCategory({ product_name: "Hair spray makeup", categories_tags: ["en:makeup", "en:hair-styling-products"] }, "makeup"), false);
  assert.equal(isRelevantCategory({ product_name: "Perfume", categories_tags: [] }, "perfume"), false);
});

test("empty search retrieves each category through structured multilingual category tags", async t => {
  const originalFetch = global.fetch;
  const categories = ["skincare", "makeup", "perfume", "haircare"];
  const requestedTags = [];
  global.fetch = async input => {
    const url = new URL(typeof input === "string" ? input : input.url);
    assert.equal(url.pathname, "/api/v2/search");
    const tags = url.searchParams.get("categories_tags") || "";
    requestedTags.push(tags);
    const categoryIndex = requestedTags.length - 1;
    const category = categories[categoryIndex];
    const tag = CATEGORY_TAGS[category][0];
    return new Response(JSON.stringify({ products: [{
      code: `123456789012${categoryIndex}`,
      product_name: `Real ${category} product`,
      brands: "",
      categories_tags: [tag],
    }] }), { status: 200 });
  };
  t.after(() => { global.fetch = originalFetch; });

  for (const [index, category] of categories.entries()) {
    const products = await searchBeautyProducts("", category);
    assert.equal(products.length, 1);
    assert.equal(products[0].brand, "");
    assert.deepEqual(products[0].categoriesTags, [CATEGORY_TAGS[category][0]]);
    assert.ok(requestedTags[index].includes(CATEGORY_TAGS[category][0]));
  }
});

test("empty All search requests the general catalogue without a category filter", async t => {
  const originalFetch = global.fetch;
  global.fetch = async input => {
    const url = new URL(typeof input === "string" ? input : input.url);
    assert.equal(url.pathname, "/api/v2/search");
    assert.equal(url.searchParams.has("categories_tags"), false);
    return new Response(JSON.stringify({ products: [
      { code: "1234567890123", product_name: "Product without a brand", brands: null },
    ] }), { status: 200 });
  };
  t.after(() => { global.fetch = originalFetch; });

  const products = await searchBeautyProducts("");
  assert.equal(products.length, 1);
  assert.equal(products[0].brand, "");
});

test("supports catalogue pagination and returns whether more pages exist", async t => {
  const originalFetch = global.fetch;
  t.after(() => { global.fetch = originalFetch; });
  global.fetch = async input => {
    const url = new URL(typeof input === "string" ? input : input.url);
    assert.equal(url.searchParams.get("page"), "2");
    assert.ok(url.searchParams.has("categories_tags"));
    return new Response(JSON.stringify({
      count: 125,
      page_size: 50,
      page_count: 50,
      products: [{ code: "1234567890123", product_name: "Second page cream", brands: "Brand", categories_tags: ["en:skincare"] }],
    }), { status: 200 });
  };
  const result = await searchBeautyProductsPage("", "skincare", 2);
  assert.equal(result.page, 2);
  assert.equal(result.hasMore, true);
  assert.equal(result.products[0].name, "Second page cream");
});

test("the final structured catalogue page stops when count is exhausted", async t => {
  const originalFetch = global.fetch;
  t.after(() => { global.fetch = originalFetch; });
  global.fetch = async () => new Response(JSON.stringify({
    count: 75,
    page_size: 50,
    page_count: 25,
    products: [{ code: "1234567890123", product_name: "Final page cream", brands: "Brand", categories_tags: ["en:skincare"] }],
  }), { status: 200 });
  const result = await searchBeautyProductsPage("", "skincare", 2);
  assert.equal(result.hasMore, false);
});

test("an explicit selected category remains authoritative over a category-word query", async t => {
  const originalFetch = global.fetch;
  t.after(() => { global.fetch = originalFetch; });
  global.fetch = input => {
    const url = new URL(typeof input === "string" ? input : input.url);
    assert.equal(url.pathname, "/cgi/search.pl");
    assert.equal(url.searchParams.get("search_terms"), "makeup");
    return Promise.resolve(new Response(JSON.stringify({ products: [
      { code: "1234567890123", product_name: "Skincare cream", brands: "Brand", categories_tags: ["en:skincare"] },
      { code: "1234567890124", product_name: "Makeup", brands: "Brand", categories_tags: ["en:makeup"] },
    ] }), { status: 200 }));
  };
  const result = await searchBeautyProductsPage("makeup", "skincare", 1);
  assert.deepEqual(result.products.map(product => product.name), ["Skincare cream"]);
});
