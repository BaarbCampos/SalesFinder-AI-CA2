const pool = require("./db");

const AUTHORIZED_SOURCES = new Set(["awin", "rakuten", "retailer_api"]);
const MATCHED_PRODUCT_STATUSES = new Set(["gtin_verified", "manual_verified"]);

const COMPARISON_QUERY = `
  SELECT
    product.id AS product_id,
    product.barcode,
    product.brand,
    product.product_name,
    product.variant_description,
    product.size_amount,
    product.size_unit,
    product.size_label,
    retailer.id AS retailer_id,
    retailer.name AS retailer_name,
    retailer.website_host,
    retailer.access_status,
    retailer_product.id AS retailer_product_id,
    retailer_product.retailer_product_name,
    retailer_product.retailer_size_label,
    retailer_product.retailer_size_amount,
    retailer_product.retailer_size_unit,
    retailer_product.product_url,
    retailer_product.match_status,
    observation.id AS observation_id,
    observation.amount,
    observation.currency,
    observation.price_type,
    observation.availability,
    observation.source_type,
    observation.verification_status,
    observation.source_reference,
    observation.store_location,
    observation.observed_at,
    observation.fetched_at,
    observation.valid_until
  FROM beauty_products AS product
  LEFT JOIN retailer_products AS retailer_product
    ON retailer_product.product_id = product.id
    AND retailer_product.is_active = TRUE
    AND retailer_product.match_status IN ('gtin_verified', 'manual_verified')
  LEFT JOIN retailers AS retailer
    ON retailer.id = retailer_product.retailer_id
    AND retailer.is_active = TRUE
  LEFT JOIN price_observations AS observation
    ON observation.retailer_product_id = retailer_product.id
    AND (observation.source_type = 'manual' OR observation.id = (
      SELECT latest.id
      FROM price_observations AS latest
      WHERE latest.retailer_product_id = retailer_product.id
        AND latest.source_type <> 'manual'
      ORDER BY latest.fetched_at DESC, latest.id DESC
      LIMIT 1
    ))
  WHERE product.barcode = ?
  ORDER BY retailer.name ASC
`;

function isRetailerProductUrl(value, websiteHost) {
  if (typeof value !== "string" || typeof websiteHost !== "string") return false;

  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    const expectedHost = websiteHost.toLowerCase();
    return url.protocol === "https:"
      && (hostname === expectedHost || hostname.endsWith(`.${expectedHost}`));
  } catch {
    return false;
  }
}

function normaliseSizeUnit(value) {
  if (typeof value !== "string") return "";
  const unit = value.trim().toLowerCase().replace(/[.\s]/g, "");
  const aliases = {
    g: "g",
    gram: "g",
    grams: "g",
    kg: "kg",
    kilogram: "kg",
    kilograms: "kg",
    ml: "ml",
    millilitre: "ml",
    millilitres: "ml",
    milliliter: "ml",
    milliliters: "ml",
    l: "l",
    litre: "l",
    litres: "l",
    liter: "l",
    liters: "l",
  };
  return aliases[unit] || "";
}

function hasExactProductSize(row) {
  const productAmount = Number(row.size_amount);
  const retailerAmount = Number(row.retailer_size_amount);
  const productUnit = normaliseSizeUnit(row.size_unit);
  const retailerUnit = normaliseSizeUnit(row.retailer_size_unit);
  return Number.isFinite(productAmount)
    && Number.isFinite(retailerAmount)
    && productAmount > 0
    && retailerAmount > 0
    && Math.abs(productAmount - retailerAmount) < 0.0005
    && productUnit !== ""
    && productUnit === retailerUnit;
}

function mapComparisonRows(rows, now = Date.now()) {
  if (rows.length === 0) return { product: null, offers: [] };

  const first = rows[0];
  const product = {
    id: String(first.product_id),
    barcode: first.barcode,
    brand: first.brand,
    name: first.product_name,
    variant: first.variant_description,
    sizeAmount: first.size_amount === null ? null : Number(first.size_amount),
    sizeUnit: first.size_unit,
    sizeLabel: first.size_label,
  };

  const offers = rows
    .filter(row => row.observation_id && row.retailer_product_id)
    .filter(row => row.source_type === "manual" && row.verification_status === "manual"
      || (row.verification_status === "verified"
        && AUTHORIZED_SOURCES.has(row.source_type)
        && row.access_status === "approved"))
    .filter(hasExactProductSize)
    .filter(row => row.source_type === "manual"
      ? (!row.product_url || isRetailerProductUrl(row.product_url, row.website_host))
      : isRetailerProductUrl(row.product_url, row.website_host))
    .map(row => {
      const manual = row.source_type === "manual" && row.verification_status === "manual";
      const fresh = !manual && new Date(row.valid_until).getTime() > now;
      const productMatchVerified = MATCHED_PRODUCT_STATUSES.has(row.match_status);
      const verified = row.verification_status === "verified"
        && AUTHORIZED_SOURCES.has(row.source_type)
        && row.access_status === "approved"
        && productMatchVerified
        && fresh;

      return {
        retailerId: String(row.retailer_id),
        retailerName: row.retailer_name,
        retailerProductName: row.retailer_product_name,
        sizeLabel: row.retailer_size_label || product.sizeLabel,
        price: Number(row.amount),
        currency: row.currency,
        priceType: row.price_type,
        availability: row.availability,
        productUrl: row.product_url,
        storeLocation: row.store_location || null,
        sourceType: row.source_type,
        verificationStatus: row.verification_status,
        sourceLabel: manual ? "Manually checked" : "Authorized retailer feed",
        evidenceReference: row.source_reference || null,
        observedAt: row.observed_at,
        verified,
        fresh,
        updatedAt: row.fetched_at,
      };
    });

  const groupedByCurrency = new Map();
  offers.filter(offer => offer.sourceType === "manual" || offer.verified).forEach(offer => {
    const sourceGroup = offer.sourceType === "manual" ? "manual" : "authorized";
    const key = `${sourceGroup}:${offer.currency}`;
    const group = groupedByCurrency.get(key) || [];
    group.push(offer);
    groupedByCurrency.set(key, group);
  });
  const lowestByCurrency = new Map();
  for (const [sourceCurrency, group] of groupedByCurrency) {
    const distinctRetailers = new Set(group.map(offer => offer.retailerId));
    if (distinctRetailers.size >= 2) lowestByCurrency.set(sourceCurrency, Math.min(...group.map(offer => offer.price)));
  }
  offers.sort((a, b) => {
    if (a.sourceType === "manual" && b.sourceType === "manual") {
      return a.currency.localeCompare(b.currency) || a.price - b.price || a.retailerName.localeCompare(b.retailerName);
    }
    return a.retailerName.localeCompare(b.retailerName);
  });

  return {
    product,
    offers: offers.map(offer => ({
      ...offer,
      lowestObservedPrice: lowestByCurrency.has(`${offer.sourceType === "manual" ? "manual" : "authorized"}:${offer.currency}`)
        && offer.price === lowestByCurrency.get(`${offer.sourceType === "manual" ? "manual" : "authorized"}:${offer.currency}`),
      lowestVerifiedPrice: offer.sourceType !== "manual"
        && offer.verified
        && lowestByCurrency.has(`authorized:${offer.currency}`)
        && offer.price === lowestByCurrency.get(`authorized:${offer.currency}`),
    })),
  };
}

async function getComparisonByBarcode(barcode) {
  const [rows] = await pool.execute(COMPARISON_QUERY, [barcode]);
  return mapComparisonRows(rows);
}

module.exports = {
  COMPARISON_QUERY,
  getComparisonByBarcode,
  isRetailerProductUrl,
  hasExactProductSize,
  mapComparisonRows,
  normaliseSizeUnit,
};
