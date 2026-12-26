const { test } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const app = require("../../server");

test("health and Open Beauty Facts search endpoints respond through Express", async t => {
  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const originalFetch = global.fetch;
  let failPriceRequests = false;
  const searchUrl = "https://world.openbeautyfacts.org/cgi/search.pl";
  const productUrl = "https://world.openbeautyfacts.org/api/v3/product/3337875597388.json";

  global.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input.url;
    if (url.startsWith("https://world.openbeautyfacts.org/api/v2/search?")) {
      const tags = new URL(url).searchParams.get("categories_tags") || "";
      const category = tags.toLowerCase().includes("makeup") ? "makeup"
        : tags.toLowerCase().includes("perfume") ? "perfume"
          : tags.toLowerCase().includes("hair") ? "haircare"
            : tags ? "skincare" : "general";
      return new Response(JSON.stringify({ products: [{
        code: category === "general" ? "1234567890123" : `123456789012${category.length}`,
        product_name: category === "general" ? "Unbranded catalogue product" : `Real ${category} catalogue product`,
        brands: null,
        categories_tags: tags ? [tags.split("|")[0]] : [],
      }] }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (url.startsWith("https://prices.openfoodfacts.org/api/v1/prices?")) {
      if (failPriceRequests) return new Response("Unavailable", { status: 503 });
      return new Response(JSON.stringify({ items: [{
        id: 317739,
        product_code: "3337875917872",
        price: 20.8,
        currency: "EUR",
        date: "2026-08-24",
        price_is_discounted: true,
        price_without_discount: 26,
        duplicate_of: null,
        product: { code: "3337875917872", source: "obf", product_name: "Anthelios UVMUNE 400", brands: "La Roche-Posay", quantity: "150 ml", product_quantity: 150, product_quantity_unit: "ml" },
        location: { id: 6928, osm_address_country_code: "IE", osm_name: "Point Square Dublin", osm_address_city: "Dublin" },
        proof: { id: 128929, type: "PRICE_TAG", date: "2026-08-24", file_path: "0300/example.jpg" },
      }], pages: 1 }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (url.startsWith("https://world.openbeautyfacts.org/api/v3/product/9999999999999.json")) {
      return new Response("Not found", { status: 404 });
    }
    if (url.startsWith("https://world.openbeautyfacts.org/api/v3/product/3337875917872.json")) {
      return new Response(JSON.stringify({ status: "success", product: {
        code: "3337875917872",
        product_name: "Anthelios UVMUNE 400",
        brands: "La Roche-Posay",
        quantity: "150 ml",
      } }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (url.startsWith(productUrl)) {
      return new Response(JSON.stringify({
        status: "success",
        product: {
          code: "3337875597388",
          product_name: "Moisturising Cream",
          brands: "CeraVe",
          image_front_url: "https://images.openbeautyfacts.org/images/products/333/787/559/7388/front_en.4.400.jpg",
          image_url: "https://images.openbeautyfacts.org/images/products/333/787/559/7388/generic.400.jpg",
        },
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (url.startsWith(searchUrl)) {
      const query = new URL(url).searchParams.get("search_terms");
      const product = query === "CeraVe"
        ? { code: "3337875597357", product_name: "Foaming Facial Cleanser", brands: "CeraVe" }
        : query === "skincare"
          ? { code: "3337875597388", product_name: "Moisturising Cream", brands: "CeraVe" }
          : {
            code: "1234567890123",
            product_name: "Curl Defining Spray",
            brands: "Sample Haircare",
            categories: "Hair styling products",
            categories_tags: ["en:hair-care"],
            ingredients_text: "Water",
            image_url: "https://images.example.test/curl-spray.jpg",
            quantity: "150 ml",
            countries: "Ireland",
          };
      return new Response(JSON.stringify({
        products: [product],
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    return originalFetch(input, init);
  };

  t.after(() => {
    global.fetch = originalFetch;
    server.close();
  });

  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const healthResponse = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthResponse.status, 200);
  assert.equal((await healthResponse.json()).success, true);

  const searchResponse = await fetch(`${baseUrl}/api/beauty-products/search?q=curl%20spray`);
  const searchBody = await searchResponse.json();
  assert.equal(searchResponse.status, 200);
  assert.equal(searchBody.products[0].name, "Curl Defining Spray");
  assert.equal(searchBody.products[0].ingredients, "Water");

  for (const [category, expectedName] of [["makeup", "Real makeup catalogue product"], ["perfume", "Real perfume catalogue product"], ["haircare", "Real haircare catalogue product"], ["skincare", "Real skincare catalogue product"]]) {
    const response = await fetch(`${baseUrl}/api/beauty-products/search?query=${category}`);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.ok(body.products.length > 0);
    assert.ok(body.products.every(product => product.name === expectedName));
    if (category === "makeup") assert.ok(body.products.every(product => !/hair|shampoo|curl/i.test(product.name)));
  }
  const legacyQueryResponse = await fetch(`${baseUrl}/api/beauty-products/search?q=makeup`);
  const legacyQueryBody = await legacyQueryResponse.json();
  assert.equal(legacyQueryResponse.status, 200);
  assert.ok(legacyQueryBody.products.length > 0);
  assert.ok(legacyQueryBody.products.every(product => product.name === "Real makeup catalogue product"));

  const pagedSearchResponse = await fetch(`${baseUrl}/api/beauty-products/search?category=makeup&page=2`);
  const pagedSearchBody = await pagedSearchResponse.json();
  assert.equal(pagedSearchResponse.status, 200);
  assert.equal(pagedSearchBody.page, 2);
  assert.ok(Array.isArray(pagedSearchBody.products));

  for (const [query, expectedName] of [["CeraVe", "Foaming Facial Cleanser"], ["skincare", "Real skincare catalogue product"]]) {
    const response = await fetch(`${baseUrl}/api/beauty-products/search?q=${encodeURIComponent(query)}`);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.products[0].name, expectedName);
  }

  for (const category of ["skincare", "makeup", "perfume", "haircare"]) {
    const response = await fetch(`${baseUrl}/api/beauty-products/search?category=${category}`);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.products.length, 1);
    assert.equal(body.products[0].brand, "");
    assert.match(body.products[0].name, new RegExp(category, "i"));
  }
  const allCategoryResponse = await fetch(`${baseUrl}/api/beauty-products/search?q=`);
  const allCategoryBody = await allCategoryResponse.json();
  assert.equal(allCategoryResponse.status, 200);
  assert.equal(allCategoryBody.products[0].name, "Unbranded catalogue product");

  const productResponse = await fetch(`${baseUrl}/api/beauty-products/3337875597388`);
  const productBody = await productResponse.json();
  assert.equal(productResponse.status, 200);
  assert.equal(productBody.product.image, "https://images.openbeautyfacts.org/images/products/333/787/559/7388/front_en.4.400.jpg");

  const missingProductResponse = await fetch(`${baseUrl}/api/beauty-products/9999999999999`);
  const missingProductBody = await missingProductResponse.json();
  assert.equal(missingProductResponse.status, 404);
  assert.equal(missingProductBody.message, "Product not found.");

  const communityResponse = await fetch(`${baseUrl}/api/community-prices/3337875917872?size=150%20ml`);
  const communityBody = await communityResponse.json();
  assert.equal(communityResponse.status, 200);
  assert.equal(communityBody.observations[0].price, 20.8);
  assert.equal(communityBody.observations[0].location.countryCode, "IE");
  assert.equal(communityBody.comparison.canCompare, false);
  assert.equal(communityBody.comparison.recordedPriceCount, 1);
  assert.match(communityBody.attribution, /ODbL 1\.0/);

  const noMatchingObservationResponse = await fetch(`${baseUrl}/api/community-prices/3337875917872?size=200%20ml`);
  const noMatchingObservationBody = await noMatchingObservationResponse.json();
  assert.equal(noMatchingObservationResponse.status, 200);
  assert.deepEqual(noMatchingObservationBody.observations, []);

  const discoveryResponse = await fetch(`${baseUrl}/api/community-prices/discover`);
  const discoveryBody = await discoveryResponse.json();
  assert.equal(discoveryResponse.status, 200);
  assert.equal(discoveryBody.items.length, 1);
  assert.equal(discoveryBody.items[0].product.id, "3337875917872");
  assert.equal(discoveryBody.items[0].product.quantity, "150 ml");
  assert.equal(discoveryBody.items[0].observation.price, 20.8);

  failPriceRequests = true;
  const failedDiscoveryResponse = await fetch(`${baseUrl}/api/community-prices/discover`);
  const failedDiscoveryBody = await failedDiscoveryResponse.json();
  assert.equal(failedDiscoveryResponse.status, 502);
  assert.match(failedDiscoveryBody.error, /unavailable/i);
});
