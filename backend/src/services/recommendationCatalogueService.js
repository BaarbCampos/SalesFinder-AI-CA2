const pool = require("./db");
const { searchBeautyProducts, isRelevantCategory } = require("./openBeautyFactsService");

const categoryPatterns = {
  haircare: /\b(hair|curly|curls|curl|shampoo|conditioner|hairspray|hair\s+spray|mousse|hair\s+gel)\b/i,
  skincare: /\b(skin\s*care|skincare|moisturiser|moisturizer|cleanser|serum|sunscreen|spf|acne|face\s+wash|toner)\b/i,
  makeup: /\b(make\s*up|cosmetic|lipstick|mascara|foundation|blush|eyeshadow|concealer|lip\s+gloss)\b/i,
  perfume: /\b(perfume|fragrance|cologne|scent|eau\s+de\s+toilette|eau\s+de\s+parfum|parfum)\b/i,
};

const categoryLabels = {
  haircare: "haircare",
  skincare: "skincare",
  makeup: "makeup",
  perfume: "perfume",
};

const productTypeTerms = {
  haircare: ["shampoo", "conditioner", "spray", "hairspray", "mousse", "gel", "serum", "oil", "mask", "cream", "foam"],
  skincare: ["moisturiser", "moisturizer", "cleanser", "serum", "sunscreen", "spf", "toner", "cream", "lotion"],
  makeup: ["lipstick", "mascara", "foundation", "blush", "eyeshadow", "concealer", "gloss"],
  perfume: ["perfume", "fragrance", "cologne", "parfum", "toilette"],
};

const genericCategoryWords = {
  haircare: new Set(["hair", "haircare"]),
  skincare: new Set(["skin", "skincare"]),
  makeup: new Set(["makeup"]),
  perfume: new Set(["perfume"]),
};

const stopWords = new Set([
  "a", "an", "and", "are", "based", "can", "do", "find", "for", "from", "get", "help", "i", "in", "looking", "me", "my", "of", "on", "please", "previous", "recommend", "recommendation", "recommendations", "search", "searches", "show", "some", "suggest", "the", "to", "want", "with", "you", "your", "history", "product", "products", "beauty", "haircare", "hair", "skincare", "skin", "makeup", "perfume",
]);

function detectRequestedCategory(query) {
  // Hair intent is checked first because words such as "spray" can occur in
  // products from other categories too.
  for (const category of ["haircare", "skincare", "makeup", "perfume"]) {
    if (categoryPatterns[category].test(query)) return category;
  }
  return null;
}

function getCatalogueText(product) {
  return [product.name, product.brand, product.categories, product.category, product.description, product.ingredients, ...(product.tags || [])]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function productMatchesCategory(product, category, source) {
  if (source === "demo") return String(product.category || "").toLowerCase() === category;
  return isRelevantCategory({
    product_name: product.name,
    categories: product.categories,
    categories_tags: product.categoriesTags,
  }, category);
}

function getCatalogueSearchQuery(query, category) {
  return (query.toLowerCase().match(/[a-z0-9]+/g) || [])
    .filter(term => term.length > 1 && !stopWords.has(term) && !genericCategoryWords[category].has(term))
    .join(" ") || categoryLabels[category];
}

function buildRelevantCandidates(category, query, localProducts, externalProducts) {
  const queryTerms = query.toLowerCase().match(/[a-z0-9]+/g) || [];
  const typeTerms = productTypeTerms[category].filter(term => queryTerms.includes(term));
  const attributeTerms = [...new Set(queryTerms.filter(term =>
    term.length > 2 && !stopWords.has(term) && !productTypeTerms[category].includes(term) && !genericCategoryWords[category].has(term)
  ).map(term => term === "curly" || term === "curls" ? "curl" : term))];

  const candidates = [
    ...localProducts.filter(product => productMatchesCategory(product, category, "demo")).map(product => ({ ...product, source: "demo" })),
    ...externalProducts.filter(product => productMatchesCategory(product, category, "open-beauty-facts")).map(product => ({ ...product, source: "open-beauty-facts" })),
  ];

  const seen = new Set();
  return candidates.filter(product => {
    const text = getCatalogueText(product);
    const identityText = `${product.name || ""} ${product.categories || ""} ${product.category || ""} ${(product.categoriesTags || []).join(" ")}`.toLowerCase();
    if (typeTerms.length > 0 && !typeTerms.some(term => identityText.includes(term))) return false;
    if (attributeTerms.length > 0 && !attributeTerms.some(term => text.includes(term))) return false;
    const key = `${String(product.name).toLowerCase()}|${String(product.brand || "").toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 20);
}

async function findRelevantCatalogue(query) {
  const category = detectRequestedCategory(query);
  if (!category) return null;

  let externalProducts = [];
  let catalogueSearchFailed = false;
  try {
    externalProducts = await searchBeautyProducts(getCatalogueSearchQuery(query, category), category);
  } catch (error) {
    catalogueSearchFailed = true;
    console.warn("Open Beauty Facts recommendation search failed:", error.message);
  }

  let localProducts = [];
try {
  const [rows] = await pool.execute(
    "SELECT id, brand, product_name, variant_description, size_label FROM beauty_products"
  );
  localProducts = rows.map(product => ({
    id: String(product.id),
    name: [product.product_name, product.variant_description].filter(Boolean).join(" "),
    brand: product.brand,
    categories: "",
    category: "",
    description: product.size_label || "",
    tags: [],
  }));
} catch (err) {
  console.warn("Could not load products from DB:", err.message);
}

return {
  category,
  categoryLabel: categoryLabels[category],
  catalogueSearchFailed,
  products: buildRelevantCandidates(category, query, localProducts, externalProducts),
};
}

module.exports = {
  detectRequestedCategory,
  getCatalogueSearchQuery,
  buildRelevantCandidates,
  findRelevantCatalogue,
};
