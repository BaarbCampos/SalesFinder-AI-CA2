const { test } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const app = require("../../server");

test("health and Open Beauty Facts search endpoints respond through Express", async t => {
  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const originalFetch = global.fetch;
  const searchUrl = "https://world.openbeautyfacts.org/cgi/search.pl";
  const productUrl = "https://world.openbeautyfacts.org/api/v3/product/3337875597388.json";

  global.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input.url;
    if (url.startsWith("https://world.openbeautyfacts.org/api/v3/product/9999999999999.json")) {
      return new Response("Not found", { status: 404 });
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

  for (const [query, expectedName] of [["CeraVe", "Foaming Facial Cleanser"], ["skincare", "Moisturising Cream"]]) {
    const response = await fetch(`${baseUrl}/api/beauty-products/search?q=${encodeURIComponent(query)}`);
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.products[0].name, expectedName);
  }

  const productResponse = await fetch(`${baseUrl}/api/beauty-products/3337875597388`);
  const productBody = await productResponse.json();
  assert.equal(productResponse.status, 200);
  assert.equal(productBody.product.image, "https://images.openbeautyfacts.org/images/products/333/787/559/7388/front_en.4.400.jpg");

  const missingProductResponse = await fetch(`${baseUrl}/api/beauty-products/9999999999999`);
  const missingProductBody = await missingProductResponse.json();
  assert.equal(missingProductResponse.status, 404);
  assert.equal(missingProductBody.message, "Product not found.");
});
