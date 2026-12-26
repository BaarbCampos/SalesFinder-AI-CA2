
const BASE_URL = "https://world.openbeautyfacts.org/api/v3";
const SEARCH_URL = "https://world.openbeautyfacts.org/cgi/search.pl";
const STRUCTURED_SEARCH_URL = "https://world.openbeautyfacts.org/api/v2/search";
const SEARCH_PAGE_SIZE = "50";
const { fetchWithTimeout } = require("./fetchWithTimeout");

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
  skincare: ["en:skincare", "en:skin-care", "en:skin-care-products", "en:face-care", "en:face-creams", "en:facial-creams", "en:facial-cleansers", "fr:soins-du-visage", "fr:soins-de-la-peau", "nl:huidverzorging", "de:hautpflege", "es:cuidado-de-la-piel", "it:prodotti-per-la-cura-della-pelle"],
  makeup: ["en:makeup", "en:make-up", "en:makeup-products", "en:make-up-products", "en:eyes-makeup", "en:eye-makeup", "en:lip-makeup", "en:lips-makeup", "en:nail-makeup", "en:nails-makeup", "nl:lipmake-up", "fr:maquillage", "de:make-up", "es:maquillaje", "it:trucco"],
  perfume: ["en:perfumes", "en:perfume", "en:fragrances", "en:eau-de-parfum", "en:eau-de-toilette", "fr:parfums", "nl:parfums", "de:parfum", "es:perfumes", "it:profumi"],
  haircare: ["en:haircare", "en:hair-care", "en:hair-products", "en:hair-styling-products", "en:hair-gel", "en:hair-masks", "en:hair-oils", "en:shampoos", "en:hair-conditioners", "fr:soins-capillaires", "nl:haarverzorging", "de:haarpflege", "es:cuidado-del-cabello", "it:prodotti-per-capelli"],
};

const CATEGORY_SLUGS = {
  skincare: ["skincare", "skin-care", "skin-care-products", "face-care", "face-creams", "facial-creams", "facial-cleansers", "soins-du-visage", "soins-de-la-peau", "huidverzorging", "hautpflege", "cuidado-de-la-piel", "prodotti-per-la-cura-della-pelle"],
  makeup: ["makeup", "make-up", "makeup-products", "make-up-products", "eyes-makeup", "eye-makeup", "lip-makeup", "lips-makeup", "nail-makeup", "nails-makeup", "lipmake-up", "maquillage", "maquillaje", "trucco"],
  perfume: ["perfumes", "perfume", "fragrances", "eau-de-parfum", "eau-de-toilette", "parfums", "parfum", "profumi"],
  haircare: ["haircare", "hair-care", "hair-products", "hair-styling-products", "hair-gel", "hair-masks", "hair-oils", "shampoos", "hair-conditioners", "soins-capillaires", "haarverzorging", "haarpflege", "cuidado-del-cabello", "prodotti-per-capelli"],
};

async function getBeautyProductByBarcode(barcode) {
  if (!/^\d{8,14}$/.test(barcode)) {
    throw new Error("Invalid barcode. Use 8 to 14 digits.");
  }

  const url = `${BASE_URL}/product/${barcode}.json?fields=${FIELDS}`;

  const response = await fetchWithTimeout(url, {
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
  const normalised = normalizeCategorySlug(query);
  const exactCategory = Object.entries(CATEGORY_SLUGS).find(([, slugs]) => slugs.includes(normalised))?.[0];
  return exactCategory || Object.entries(CATEGORY_PATTERNS).find(([, pattern]) => pattern.test(query))?.[0] || null;
}

function normalizeCategorySlug(value) {
  return String(value || "").trim().toLowerCase().replace(/^[a-z]{2,3}:/, "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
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
  if (!category || !CATEGORY_SLUGS[category]) return true;
  const tags = Array.isArray(product.categories_tags) ? product.categories_tags : [];
  const normalisedTags = new Set(tags.map(normalizeCategorySlug));
  const matchingCategories = Object.entries(CATEGORY_SLUGS)
    .filter(([, slugs]) => slugs.some(slug => normalisedTags.has(slug)))
    .map(([matchedCategory]) => matchedCategory);
  return matchingCategories.length === 1 && matchingCategories[0] === category;
}

function mapSearchResults(products, category) {
  return (products || [])
    .filter(product => hasValidBarcode(product.code))
    .filter(product => hasUsableName(product.product_name))
    .filter(product => isRelevantCategory(product, category))
    .sort((a, b) => getProductQuality(b) - getProductQuality(a))
    .map(mapProduct);
}

async function searchStructuredCatalogue(category, page = 1) {
  const params = new URLSearchParams({
    fields: FIELDS,
    page_size: SEARCH_PAGE_SIZE,
    page: String(page),
  });
  if (category && CATEGORY_TAGS[category]) {
    params.set("categories_tags", CATEGORY_TAGS[category].join("|"));
  }
  const response = await fetchWithTimeout(`${STRUCTURED_SEARCH_URL}?${params}`, {
    headers: { "User-Agent": "SalesFinderAI/1.0 (student project)" },
  });
  if (!response.ok) throw new Error(`Open Beauty Facts search failed (HTTP ${response.status}).`);
  const data = await response.json();
  const returnedPageSize = Number.isInteger(data.page_size) ? data.page_size : Number(SEARCH_PAGE_SIZE);
  return {
    products: mapSearchResults(data.products, category),
    page,
    hasMore: Number.isInteger(data.count)
      ? page * returnedPageSize < data.count
      : Array.isArray(data.products) && data.products.length === returnedPageSize,
  };
}

async function searchBeautyProductsPage(query, category, page = 1) {
  const searchTerm = typeof query === "string" ? query.trim() : "";
  const exactCategory = inferCategory(searchTerm);
  const exactCategoryQuery = exactCategory && CATEGORY_SLUGS[exactCategory].includes(normalizeCategorySlug(searchTerm));
  if (exactCategoryQuery && (!category || category === exactCategory)) {
    return searchStructuredCatalogue(exactCategory, page);
  }
  if (!searchTerm) return searchStructuredCatalogue(category, page);

  const params = new URLSearchParams({
    search_terms: searchTerm,
    search_simple: "1",
    action: "process",
    json: "1",
    page_size: SEARCH_PAGE_SIZE,
    page: String(page),
    fields: FIELDS
  });

  const response = await fetchWithTimeout(`${SEARCH_URL}?${params}`, {
    headers: { "User-Agent": "SalesFinderAI/1.0 (student project)" }
  });

  if (!response.ok) {
    throw new Error(`Open Beauty Facts search failed (HTTP ${response.status}).`);
  }

  const data = await response.json();

  return {
    products: mapSearchResults(data.products, category),
    page,
    hasMore: Number.isInteger(data.count)
      ? page * (Number.isInteger(data.page_size) ? data.page_size : Number(SEARCH_PAGE_SIZE)) < data.count
      : Number.isInteger(data.page_count) && data.page_count > page,
  };
}

async function searchBeautyProductsByCategory(query, category = inferCategory(query)) {
  const result = await searchBeautyProductsPage(query, category, 1);
  return result.products;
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
  searchBeautyProductsPage,
  mapProduct,
  inferCategory,
  isRelevantCategory,
  hasUsableName,
  hasUsableBrand,
  hasValidBarcode,
  CATEGORY_TAGS,
  searchStructuredCatalogue,
};
