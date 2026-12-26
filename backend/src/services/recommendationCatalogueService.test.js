const { test } = require("node:test");
const assert = require("node:assert/strict");
const { detectRequestedCategory, getCatalogueSearchQuery, buildRelevantCandidates, findRelevantCatalogue } = require("./recommendationCatalogueService");
const { parseSelectedIds } = require("./geminiService");

test("detects haircare intent before generic product types such as spray", () => {
  assert.equal(detectRequestedCategory("Can you find me a curly hair spray?"), "haircare");
  assert.equal(getCatalogueSearchQuery("Can you find me a curly hair spray?", "haircare"), "curly spray");
  assert.equal(getCatalogueSearchQuery("Recommend one suitable haircare product for curly hair.", "haircare"), "curly");
  assert.equal(detectRequestedCategory("Recommend a floral perfume"), "perfume");
  assert.equal(detectRequestedCategory("Find a moisturiser for dry skin"), "skincare");
  assert.equal(detectRequestedCategory("Recommend a lipstick"), "makeup");
});

test("keeps recommendations in the requested category and product type", () => {
  const externalProducts = [
    { id: "curl-spray", name: "Curl Defining Spray", brand: "Hair Brand", categories: "Hair styling products", categoriesTags: ["en:hair-care"] },
    { id: "shampoo", name: "Curly Hair Shampoo", brand: "Hair Brand", categories: "Shampoos", categoriesTags: ["en:hair-care"] },
    { id: "tagged-haircare", name: "Conditioner", categoriesTags: ["nl:haarverzorging"] },
    { id: "perfume", name: "Eau de Parfum", brand: "Perfume Brand", categories: "Perfumes", description: "A fragrance with a fine spray application, inspired by curls." },
  ];

  const candidates = buildRelevantCandidates(
    "haircare",
    "Can you find me a curly hair spray?",
    [],
    externalProducts
  );

  assert.deepEqual(candidates.map(product => product.id), ["curl-spray"]);

  const multilingualCandidates = buildRelevantCandidates("haircare", "Show haircare products", [], externalProducts);
  assert.ok(multilingualCandidates.some(product => product.id === "tagged-haircare"));
});

test("keeps historical skincare terms out of a moisturiser search", () => {
  assert.equal(
    getCatalogueSearchQuery("Recommend a moisturiser based on my previous searches", "skincare"),
    "moisturiser"
  );
});

test("Gemini-selected recommendations are restricted to catalogue IDs", () => {
  const allowed = new Set(["off-123", "off-456"]);
  assert.deepEqual(parseSelectedIds('{"productIds":["off-123","made-up","off-456"]}', allowed), ["off-123", "off-456"]);
  assert.deepEqual(parseSelectedIds('{"productIds":[]}', allowed), []);
  assert.equal(parseSelectedIds("not json", allowed), null);
});

test("uses Open Beauty Facts for general product discovery and skips catalogue requests for non-product chat", async t => {
  const originalFetch = global.fetch;
  t.after(() => { global.fetch = originalFetch; });
  let requests = 0;
  global.fetch = async input => {
    requests += 1;
    const url = new URL(typeof input === "string" ? input : input.url);
    assert.equal(url.searchParams.get("search_terms"), "Find a face cream");
    return new Response(JSON.stringify({ products: [{
      code: "1234567890123",
      product_name: "Face cream",
      brands: "Real Brand",
      quantity: "50 ml",
      categories_tags: ["en:face-creams"],
    }], page_count: 1 }), { status: 200 });
  };
  const catalogue = await findRelevantCatalogue("Find a face cream");
  assert.equal(catalogue.category, null);
  assert.equal(catalogue.products[0].source, "open-beauty-facts");
  assert.equal(catalogue.products[0].name, "Face cream");
  assert.equal(await findRelevantCatalogue("Hi there"), null);
  assert.equal(requests, 1);
});
