const { test } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const app = require("../../server");

test("health and Open Beauty Facts search endpoints respond through Express", async t => {
  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const originalFetch = global.fetch;
  const searchUrl = "https://world.openbeautyfacts.org/cgi/search.pl";

  global.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input.url;
    if (url.startsWith(searchUrl)) {
      return new Response(JSON.stringify({
        products: [{
          code: "1234567890123",
          product_name: "Curl Defining Spray",
          brands: "Sample Haircare",
          categories: "Hair styling products",
          ingredients_text: "Water",
          image_url: "https://images.example.test/curl-spray.jpg",
          quantity: "150 ml",
          countries: "Ireland",
        }],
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
});
