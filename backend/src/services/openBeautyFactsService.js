
const BASE_URL = "https://world.openbeautyfacts.org/api/v3";
const SEARCH_URL = "https://world.openbeautyfacts.org/cgi/search.pl";
const STRUCTURED_SEARCH_URL = "https://world.openbeautyfacts.org/api/v2/search";
const SEARCH_PAGE_SIZE = "50";

const FIELDS = [
  "code",
  "product_name",
  "brands",
  "categories",
  "categories_tags",
  "ingredients_text",
  "image_url",
  "image_front_url",
  "image_front_small_url",
  "quantity",
  "countries"
].join(",");

const CATEGORY_TAGS = {
  skincare: ["nl:Skincare", "en:skincare", "en:skin-care-products", "fr:soins-du-visage", "nl:huidverzorging"],
  makeup: ["en:makeup", "en:cosmetics", "nl:lipmake-up", "fr:maquillage", "de:make-up"],
  perfume: ["en:perfumes", "en:perfume", "en:fragrances", "fr:parfums", "nl:parfums", "de:parfum"],
  haircare: ["en:Haircare", "en:haircare", "en:hair-care", "fr:soins-capillaires", "nl:haarverzorging", "de:haarpflege"],
};

const CATEGORY_SYNONYMS = {
  skincare: ["skincare", "skin care", "skin-care", "huidverzorging", "gezichtsreiniging", "hautpflege", "gesichtspflege", "soin du visage", "soins du visage", "soin de la peau", "face care", "face cleanser", "skin cleanser", "face", "facial", "cream", "lotion", "moisturiser", "moisturizer", "cleanser", "serum", "sunscreen", "spf", "toner"],
  makeup: ["makeup", "make-up", "make up", "cosmetic", "maquillage", "lipmake-up", "lip makeup", "augen-make-up", "lipstick", "mascara", "foundation", "blush", "eyeshadow", "concealer", "lip gloss"],
  perfume: ["perfume", "perfumes", "fragrance", "fragrances", "cologne", "scent", "parfum", "parfums", "eau de toilette", "eau de parfum", "herenparfum"],
  haircare: ["haircare", "hair care", "hair-care", "hair", "cheveux", "capillaire", "haarverzorging", "haarpflege", "soins capillaires", "shampoo", "conditioner", "hairspray", "mousse", "scalp", "curl"],
};

async function getBeautyProductByBarcode(barcode) {
  if (!/^\d{8,14}$/.test(barcode)) {
    throw new Error("Invalid barcode. Use 8 to 14 digits.");
  }

  const url = `${BASE_URL}/product/${barcode}.json?fields=${FIELDS}`;

  const response = await fetch(url, {
    headers: { "User-Agent": "SalesFinderAI/1.0 (student project)" }
  });

  // Open Beauty Facts returns HTTP 404 when a barcode has no product record.
  // Treat that as a normal miss so callers can show their existing fallback.
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`Open Beauty Facts product lookup failed (HTTP ${response.status}).`);
  }

  const data = await response.json();

  if (data.status !== "success" || !data.product) return null;

  return mapProduct(data.product);
}

async function searchBeautyProducts(query, category) {
  return searchBeautyProductsByCategory(query, category);
}

const CATEGORY_PATTERNS = {
  skincare: /\b(skin\s*care|skincare|moisturi[sz]er|cleanser|serum|sunscreen|spf|acne|face\s*wash|toner|facial)\b/i,
  makeup: /\b(make\s*up|cosmetic|lipstick|mascara|foundation|blush|eyeshadow|concealer|lip\s*gloss)\b/i,
  perfume: /\b(perfume|fragrance|cologne|scent|eau\s+de\s+toilette|eau\s+de\s+parfum|parfum)\b/i,
  haircare: /\b(hair|shampoo|conditioner|hairspray|hair\s*spray|mousse|hair\s*gel|hair\s*care)\b/i,
};

function inferCategory(query) {
  return Object.entries(CATEGORY_PATTERNS).find(([, pattern]) => pattern.test(query))?.[0] || null;
}

function hasUsableName(value) {
  const name = typeof value === "string" ? value.trim() : "";
  return name.length >= 3
    && !/^(unknown|unnamed|n\/?a|none|null|product)$/i.test(name)
    && !/^(packaging|test product|sample product)$/i.test(name)
    && /[a-z]/i.test(name);
}

function hasUsableBrand(value) {
  const brand = typeof value === "string" ? value.trim() : "";
  return brand.length >= 2 && !/^(unknown|unnamed|n\/?a|none|null)$/i.test(brand);
}

function hasValidBarcode(value) {
  return /^\d{8,14}$/.test(String(value || ""));
}

function getImage(product) {
  const image = product.image_front_url || product.image_url || product.image_front_small_url
    || product.selected_images?.front?.display?.en || "";
  const normalised = image.startsWith("//") ? `https:${image}` : image;
  try {
    const url = new URL(normalised);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : "";
  } catch {
    return "";
  }
}

function getProductQuality(product) {
  return (getImage(product) ? 4 : 0)
    + (/\b\d+(?:[.,]\d+)?\s*(?:ml|mL|cl|l|g|kg|oz|fl\s*oz)\b/i.test(String(product.quantity || "")) ? 2 : 0)
    + (String(product.categories || "").trim() ? 1 : 0)
    + (String(product.ingredients_text || "").trim() ? 1 : 0);
}

function isRelevantCategory(product, category) {
  if (!category || !CATEGORY_SYNONYMS[category]) return true;
  const tags = Array.isArray(product.categories_tags) ? product.categories_tags : [];
  const acceptedTags = new Set((CATEGORY_TAGS[category] || []).map(tag => tag.toLowerCase()));
  if (tags.some(tag => acceptedTags.has(String(tag).toLowerCase()))) return true;
  const text = [product.product_name, product.categories, ...tags].filter(Boolean).join(" ").toLowerCase();
  return CATEGORY_SYNONYMS[category].some(term => text.includes(term));
}

function mapSearchResults(products, category, trustStructuredCategory = false) {
  return (products || [])
    .filter(product => hasValidBarcode(product.code))
    .filter(product => hasUsableName(product.product_name))
    .filter(product => trustStructuredCategory || isRelevantCategory(product, category))
    .sort((a, b) => getProductQuality(b) - getProductQuality(a))
    .map(mapProduct);
}

async function searchStructuredCatalogue(category) {
  const params = new URLSearchParams({
    fields: FIELDS,
    page_size: SEARCH_PAGE_SIZE,
    page: "1",
  });
  if (category && CATEGORY_TAGS[category]) {
    params.set("categories_tags", CATEGORY_TAGS[category].join("|"));
  }
  const response = await fetch(`${STRUCTURED_SEARCH_URL}?${params}`, {
    headers: { "User-Agent": "SalesFinderAI/1.0 (student project)" },
  });
  if (!response.ok) throw new Error(`Open Beauty Facts search failed (HTTP ${response.status}).`);
  const data = await response.json();
  return mapSearchResults(data.products, category, Boolean(category && CATEGORY_TAGS[category]));
}

async function searchBeautyProductsByCategory(query, category = inferCategory(query)) {
  const searchTerm = typeof query === "string" ? query.trim() : "";
  if (!searchTerm) return searchStructuredCatalogue(category);

  const params = new URLSearchParams({
    search_terms: searchTerm,
    search_simple: "1",
    action: "process",
    json: "1",
    page_size: SEARCH_PAGE_SIZE,
    fields: FIELDS
  });

  const response = await fetch(`${SEARCH_URL}?${params}`, {
    headers: { "User-Agent": "SalesFinderAI/1.0 (student project)" }
  });

  if (!response.ok) {
    throw new Error(`Open Beauty Facts search failed (HTTP ${response.status}).`);
  }

  const data = await response.json();

  return mapSearchResults(data.products, category);
}

function mapProduct(p) {
  const image = getImage(p);

  return {
    id: String(p.code || ""),
    name: typeof p.product_name === "string" ? p.product_name.trim() : "",
    brand: hasUsableBrand(p.brands) ? p.brands.trim() : "",
    categories: p.categories || "",
    categoriesTags: Array.isArray(p.categories_tags) ? p.categories_tags : [],
    ingredients: p.ingredients_text || "",
    image,
    quantity: p.quantity || "",
    countries: p.countries || ""
  };
}

module.exports = {
  getBeautyProductByBarcode,
  searchBeautyProducts,
  searchBeautyProductsByCategory,
  mapProduct,
  inferCategory,
  isRelevantCategory,
  hasUsableName,
  hasUsableBrand,
  hasValidBarcode,
  CATEGORY_TAGS,
  searchStructuredCatalogue,
};
