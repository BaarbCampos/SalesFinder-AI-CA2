const API_BASE = "https://prices.openfoodfacts.org/api/v1";
const PAGE_SIZE = 100;
const MAX_DISCOVERY_PAGES = 20;
const MIN_REQUEST_INTERVAL_MS = 600;
const { fetchWithTimeout } = require("./fetchWithTimeout");

let requestQueue = Promise.resolve();
let lastRequestAt = 0;

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function rateLimitedFetch(url) {
  const task = requestQueue.then(async () => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const remaining = MIN_REQUEST_INTERVAL_MS - (Date.now() - lastRequestAt);
      if (remaining > 0) await wait(remaining);
      const response = await fetchWithTimeout(url, { headers: { "User-Agent": "SalesFinderAI/1.0 (public read-only Open Prices client)" } }, 20000);
      lastRequestAt = Date.now();
      if (response.status !== 429 || attempt === 2) return response;
      const retryAfterSeconds = Number(response.headers.get("retry-after"));
      await wait(Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0 ? retryAfterSeconds * 1000 : 2000);
    }
    throw new Error("Open Prices rate limit retry failed.");
  });
  requestQueue = task.catch(() => {});
  return task;
}

function normaliseUnit(value) {
  const unit = String(value || "").trim().toLowerCase().replace(/\s+/g, "");
  const aliases = { millilitre: "ml", millilitres: "ml", milliliter: "ml", milliliters: "ml", litre: "l", litres: "l", liter: "l", liters: "l", gram: "g", grams: "g", kilogram: "kg", kilograms: "kg", cl: "cl", oz: "oz" };
  return aliases[unit] || unit;
}

function parseSize(amount, unit) {
  const numeric = Number(String(amount ?? "").replace(",", "."));
  const normalisedUnit = normaliseUnit(unit);
  if (!Number.isFinite(numeric) || numeric <= 0 || !normalisedUnit) return null;
  return { amount: numeric, unit: normalisedUnit };
}

function sizeFromLabel(label) {
  if (/\b\d+\s*[x×]\s*\d/i.test(String(label || ""))) return null;
  const match = String(label || "").match(/(?:^|\b)(\d+(?:[.,]\d+)?)\s*(ml|mL|cl|l|g|kg|oz|fl\s*oz)\b/i);
  if (!match) return null;
  return parseSize(match[1], match[2].replace(/\s+/g, "").toLowerCase());
}

function sameSize(expected, product) {
  const expectedSize = sizeFromLabel(expected);
  if (!expectedSize) return false;
  const observedSize = parseSize(product?.product_quantity, product?.product_quantity_unit)
    || sizeFromLabel(product?.product_quantity);
  return Boolean(observedSize && observedSize.amount === expectedSize.amount && observedSize.unit === expectedSize.unit);
}

function sameProductSize(firstLabel, secondLabel) {
  const first = sizeFromLabel(firstLabel);
  const second = sizeFromLabel(secondLabel);
  return Boolean(first && second && first.amount === second.amount && first.unit === second.unit);
}

function validDate(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

function mapObservation(item, barcode) {
  const price = Number(item.price);
  const previous = Number(item.price_without_discount);
  const hasDiscount = item.price_is_discounted === true && Number.isFinite(previous) && previous > price && Number.isFinite(price) && price > 0;
  const location = item.location || {};
  const proof = item.proof || {};
  return {
    id: String(item.id),
    productBarcode: barcode,
    price,
    currency: "EUR",
    date: item.date,
    location: {
      id: item.location?.id == null ? null : String(item.location.id),
      name: [location.osm_name, location.osm_address_city, location.osm_address_state].filter(Boolean).join(", ") || null,
      city: location.osm_address_city || null,
      countryCode: "IE",
    },
    priceIsDiscounted: hasDiscount,
    priceWithoutDiscount: hasDiscount ? previous : null,
    savings: hasDiscount ? Number((previous - price).toFixed(2)) : null,
    savingsPercent: hasDiscount ? Number((((previous - price) / previous) * 100).toFixed(2)) : null,
    proof: proof.id ? { id: String(proof.id), type: proof.type || null, date: proof.date || null, filePath: proof.file_path || null } : null,
    productSize: item.product?.quantity || (item.product?.product_quantity && item.product?.product_quantity_unit
      ? `${item.product.product_quantity} ${item.product.product_quantity_unit}` : ""),
  };
}

function hasEligibleIrishPrice(item, barcode) {
  const product = item.product || {};
  return (!barcode || String(item.product_code || product.code || "") === barcode)
    && (!barcode || String(product.code || item.product_code || "") === barcode)
    && String(item.currency || "").toUpperCase() === "EUR"
    && String(item.location?.osm_address_country_code || "").toLowerCase() === "ie"
    && item.duplicate_of == null
    && Number.isFinite(Number(item.price)) && Number(item.price) > 0
    && validDate(item.date);
}

function isEligible(item, barcode, expectedSize) {
  return hasEligibleIrishPrice(item, barcode)
    && sameSize(expectedSize, item.product || {});
}

function observationKey(item, observation) {
  return String(item.id || `${observation.productBarcode}|${observation.date}|${observation.price}|${observation.location.id || observation.location.name}|${item.proof?.id || ""}`);
}

function mapAndDeduplicate(items, barcode, expectedSize) {
  const observations = [];
  const seen = new Set();
  for (const item of items) {
    if (!hasEligibleIrishPrice(item, barcode)) continue;
    if (expectedSize && !sameSize(expectedSize, item.product || {})) continue;
    const observation = mapObservation(item, String(item.product_code || item.product?.code || ""));
    const key = observationKey(item, observation);
    if (seen.has(key)) continue;
    seen.add(key);
    observations.push(observation);
  }
  return observations;
}

function preparePriceComparison(observations) {
  const locations = new Set(observations.map(item => {
    const id = item.location?.id;
    if (id) return `id:${id}`;
    const name = [item.location?.name, item.location?.city].filter(Boolean).join(" ").trim().toLowerCase();
    return name ? `name:${name}` : null;
  }).filter(Boolean));
  const canCompare = observations.length >= 2 && locations.size >= 2;
  const sorted = [...observations].sort(canCompare
    ? (a, b) => a.price - b.price || b.date.localeCompare(a.date)
    : (a, b) => b.date.localeCompare(a.date));
  return {
    observations: sorted,
    recordedPriceCount: observations.length,
    distinctLocationCount: locations.size,
    canCompare,
  };
}

async function getCommunityPriceObservations(barcode, expectedSize) {
  if (!/^\d{8,14}$/.test(String(barcode || ""))) throw new Error("Invalid product barcode.");
  if (typeof expectedSize !== "string" || !sizeFromLabel(expectedSize)) return [];

  const items = [];
  let page = 1;
  let pages = 1;
  while (page <= pages) {
    const params = new URLSearchParams({
      product_code: barcode,
      "location__osm_address_country_code": "ie",
      currency: "EUR",
      "duplicate_of__isnull": "true",
      size: String(PAGE_SIZE),
      page: String(page),
    });
    const response = await rateLimitedFetch(`${API_BASE}/prices?${params}`);
    if (!response.ok) throw new Error(`Open Prices lookup failed (HTTP ${response.status}).`);
    const data = await response.json();
    if (!Array.isArray(data.items)) throw new Error("Open Prices returned an invalid response.");
    pages = Number.isInteger(data.pages) && data.pages > 0 ? data.pages : 1;
    items.push(...data.items);
    page += 1;
  }
  return mapAndDeduplicate(items, barcode, expectedSize).sort((a, b) => b.date.localeCompare(a.date));
}

async function getLatestIrishPriceObservations() {
  const observations = [];
  let page = 1;
  let pages = 1;
  while (page <= pages && page <= MAX_DISCOVERY_PAGES) {
    const params = new URLSearchParams({
      "location__osm_address_country_code": "ie",
      currency: "EUR",
      "duplicate_of__isnull": "true",
      ordering: "-date",
      size: String(PAGE_SIZE),
      page: String(page),
    });
    const response = await rateLimitedFetch(`${API_BASE}/prices?${params}`);
    if (!response.ok) throw new Error(`Open Prices discovery failed (HTTP ${response.status}).`);
    const data = await response.json();
    if (!Array.isArray(data.items)) throw new Error("Open Prices returned an invalid response.");
    pages = Number.isInteger(data.pages) && data.pages > 0 ? data.pages : 1;
    observations.push(...mapAndDeduplicate(data.items, "", ""));
    page += 1;
  }
  return observations.sort((a, b) => b.date.localeCompare(a.date));
}

module.exports = {
  getCommunityPriceObservations,
  getLatestIrishPriceObservations,
  sameSize,
  sameProductSize,
  isEligible,
  preparePriceComparison,
};
