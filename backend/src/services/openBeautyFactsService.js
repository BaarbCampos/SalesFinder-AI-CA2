
const BASE_URL = "https://world.openbeautyfacts.org/api/v3";
const SEARCH_URL = "https://world.openbeautyfacts.org/cgi/search.pl";

const FIELDS = [
  "code",
  "product_name",
  "brands",
  "categories",
  "ingredients_text",
  "image_url",
  "quantity",
  "countries"
].join(",");

async function getBeautyProductByBarcode(barcode) {
  if (!/^\d{8,14}$/.test(barcode)) {
    throw new Error("Invalid barcode. Use 8 to 14 digits.");
  }

  const url = `${BASE_URL}/product/${barcode}.json?fields=${FIELDS}`;

  const response = await fetch(url, {
    headers: { "User-Agent": "SalesFinderAI/1.0 (student project)" }
  });

  if (!response.ok) {
    throw new Error(`Open Beauty Facts error: ${response.status}`);
  }

  const data = await response.json();

  if (data.status !== "success" || !data.product) return null;

  return mapProduct(data.product);
}

async function searchBeautyProducts(query) {
  const params = new URLSearchParams({
    search_terms: query,
    search_simple: "1",
    action: "process",
    json: "1",
    page_size: "20",
    fields: FIELDS
  });

  const response = await fetch(`${SEARCH_URL}?${params}`, {
    headers: { "User-Agent": "SalesFinderAI/1.0 (student project)" }
  });

  if (!response.ok) {
    throw new Error(`Open Beauty Facts search error: ${response.status}`);
  }

  const data = await response.json();

  return (data.products || [])
    .filter(p => p.product_name)
    .map(mapProduct);
}

function mapProduct(p) {
  return {
    id: p.code || "",
    name: p.product_name || "Unknown product",
    brand: p.brands || "Unknown brand",
    categories: p.categories || "",
    ingredients: p.ingredients_text || "",
    image: p.image_url || "",
    quantity: p.quantity || "",
    countries: p.countries || ""
  };
}

module.exports = { getBeautyProductByBarcode, searchBeautyProducts };
