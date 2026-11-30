
const BASE_URL = "https://world.openbeautyfacts.org/api/v3";

async function getBeautyProductByBarcode(barcode) {
  if (!/^\d{8,14}$/.test(barcode)) {
    throw new Error("Invalid barcode. Use 8 to 14 digits.");
  }

  const fields = [
    "code",
    "product_name",
    "brands",
    "categories",
    "ingredients_text",
    "image_url",
    "quantity",
    "countries"
  ].join(",");

  const url = `${BASE_URL}/product/${barcode}.json?fields=${fields}`;

  const response = await fetch(url, {
    headers: {
      "User-Agent": "SalesFinderAI/1.0 (student project)"
    }
  });

  if (!response.ok) {
    throw new Error(`Open Beauty Facts error: ${response.status}`);
  }

  const data = await response.json();

  if (data.status !== "success" || !data.product) {
    return null;
  }

  const product = data.product;

  return {
    id: product.code,
    name: product.product_name || "Unknown product",
    brand: product.brands || "Unknown brand",
    categories: product.categories || "",
    ingredients: product.ingredients_text || "",
    image: product.image_url || "",
    quantity: product.quantity || "",
    countries: product.countries || ""
  };
}

module.exports = { getBeautyProductByBarcode };
