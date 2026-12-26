require("dotenv").config({ path: require("node:path").join(__dirname, "../.env") });

const fs = require("node:fs");
const path = require("node:path");
const pool = require("../src/services/db");
const { isRetailerProductUrl, normaliseSizeUnit } = require("../src/services/comparisonService");
const {
  getBeautyProductByBarcode,
  hasUsableBrand,
  hasUsableName,
} = require("../src/services/openBeautyFactsService");

const HEADERS = [
  "barcode", "product_name", "brand", "size_amount", "size_unit", "retailer", "store_location",
  "price", "currency", "product_url", "checked_at", "evidence_reference",
];
const DEFAULT_CSV = path.join(__dirname, "../data/manual-retailer-prices.csv");
const RETAILER_ALIASES = {
  "boots": "boots_ie",
  "boots ireland": "boots_ie",
  "brown thomas": "brown_thomas_ie",
  "arnotts": "arnotts_ie",
  "superdrug": "superdrug_uk",
  "superdrug uk": "superdrug_uk",
  "roches pharmacy": "roches_pharmacy_ie",
  "ch tralee": "ch_tralee_ie",
};

function parseCsvLine(line) {
  const fields = [];
  let value = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (character === '"' && quoted && line[index + 1] === '"') {
      value += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === "," && !quoted) {
      fields.push(value);
      value = "";
    } else {
      value += character;
    }
  }
  if (quoted) throw new Error("Unclosed quoted CSV field.");
  fields.push(value);
  return fields;
}

function parseCsv(text) {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(line => line.trim() !== "");
  if (!lines.length) throw new Error("CSV is empty; include the template header row.");
  const headers = parseCsvLine(lines.shift()).map(header => header.trim());
  if (headers.length !== HEADERS.length || HEADERS.some((header, index) => headers[index] !== header)) {
    throw new Error(`CSV headers must be exactly: ${HEADERS.join(",")}`);
  }
  return lines.map((line, index) => {
    const values = parseCsvLine(line);
    if (values.length !== HEADERS.length) throw new Error(`CSV row ${index + 2} has ${values.length} fields; expected ${HEADERS.length}.`);
    return Object.fromEntries(HEADERS.map((header, fieldIndex) => [header, values[fieldIndex].trim()]));
  });
}

function normalizeCheckedAt(value) {
  if (typeof value !== "string") return null;
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(?::\d{2})?$/.test(value)) {
    const normalized = value.replace("T", " ");
    const withSeconds = normalized.length === 16 ? `${normalized}:00` : normalized;
    const expected = withSeconds.replace(" ", "T");
    const parsed = new Date(`${expected}Z`);
    return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 19) !== expected ? null : withSeconds;
  }
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) return null;
  const date = value.slice(0, 10);
  const validDate = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(validDate.getTime()) || validDate.toISOString().slice(0, 10) !== date) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 19).replace("T", " ");
}

function validateRow(row) {
  if (!/^\d{8,14}$/.test(row.barcode)) return "Invalid barcode; use 8 to 14 digits and preserve leading zeroes.";
  if (!row.product_name || !row.brand) return "Product name and brand are required for exact product identification.";
  if (row.product_name.length > 255 || row.brand.length > 255) return "Product name and brand must be 255 characters or fewer.";
  const amount = Number(row.size_amount);
  if (!/^\d+(?:\.\d{1,3})?$/.test(row.size_amount)
    || !Number.isFinite(amount) || amount <= 0 || !normaliseSizeUnit(row.size_unit)) {
    return "A positive product size with at most three decimal places and a supported unit is required.";
  }
  const price = Number(row.price);
  if (!Number.isFinite(price) || price <= 0 || !/^\d+(?:\.\d{1,2})?$/.test(row.price)) return "Price must be a positive amount with at most two decimal places.";
  if (!["EUR", "GBP"].includes(row.currency.toUpperCase())) return "Currency must be EUR or GBP.";
  if (!row.retailer) return "Retailer is required.";
  if (!normalizeCheckedAt(row.checked_at)) return "checked_at must be YYYY-MM-DD HH:mm[:ss] or ISO-8601 date-time with a timezone.";
  if (!row.evidence_reference || row.evidence_reference.length > 255) return "A source/evidence reference of 1 to 255 characters is required.";
  if (row.store_location.length > 255) return "Store location must be 255 characters or fewer.";
  if (row.product_url && !/^https:\/\//i.test(row.product_url)) return "Product URL must use HTTPS.";
  return null;
}

function parseCanonicalSize(quantity) {
  if (typeof quantity !== "string") return null;
  const match = quantity.trim().match(/^(\d+(?:[.,]\d{1,3})?)\s*(kg|kilograms?|g|grams?|ml|millilit(?:re|er)s?|l|lit(?:re|er)s?)$/i);
  if (!match) return null;
  const amount = Number(match[1].replace(",", "."));
  const unit = normaliseSizeUnit(match[2]);
  return Number.isFinite(amount) && amount > 0 && unit ? { amount, unit } : null;
}

function canonicalProductFromFacts(product, requestedBarcode) {
  if (!product || product.id !== requestedBarcode) return { error: "Open Beauty Facts did not return this exact barcode." };
  if (!hasUsableName(product.name) || !hasUsableBrand(product.brand)) {
    return { error: "Open Beauty Facts does not provide a usable canonical product name and brand for this barcode." };
  }
  const size = parseCanonicalSize(product.quantity);
  if (!size) return { error: "Open Beauty Facts does not provide a single supported, unambiguous pack size for this barcode." };
  if (product.name.length > 255 || product.brand.length > 255 || product.quantity.length > 100) {
    return { error: "Open Beauty Facts product fields exceed the database column limits." };
  }
  return {
    product: {
      barcode: product.id,
      brand: product.brand,
      product_name: product.name,
      size_amount: size.amount,
      size_unit: size.unit,
      size_label: product.quantity,
    },
  };
}

function matchesCanonicalProduct(row, product) {
  return product.brand.trim().toLowerCase() === row.brand.toLowerCase()
    && product.product_name.trim().toLowerCase() === row.product_name.toLowerCase()
    && Number.isFinite(Number(product.size_amount))
    && Math.abs(Number(product.size_amount) - Number(row.size_amount)) < 0.0005
    && normaliseSizeUnit(product.size_unit) === normaliseSizeUnit(row.size_unit);
}

async function findRetailer(connection, value) {
  const normalized = value.trim().toLowerCase();
  const retailerKey = RETAILER_ALIASES[normalized] || normalized;
  const [rows] = await connection.execute(
    "SELECT id, name, website_host, default_currency FROM retailers WHERE is_active = TRUE AND (LOWER(retailer_key) = ? OR LOWER(name) = ?) LIMIT 1",
    [retailerKey, normalized]
  );
  return rows[0] || null;
}

async function importRow(row, database = pool, lookupProduct = getBeautyProductByBarcode) {
  const error = validateRow(row);
  if (error) return { status: "rejected", reason: error };

  const connection = await database.getConnection();
  try {
    await connection.beginTransaction();
    const [products] = await connection.execute(
      "SELECT id, barcode, brand, product_name, size_amount, size_unit, size_label FROM beauty_products WHERE barcode = ? LIMIT 1 FOR UPDATE",
      [row.barcode]
    );
    let product = products[0];
    if (!product) {
      let factsProduct;
      try {
        factsProduct = await lookupProduct(row.barcode);
      } catch (lookupError) {
        await connection.rollback();
        return { status: "rejected", reason: `Open Beauty Facts lookup failed: ${lookupError.message}` };
      }
      if (!factsProduct) {
        await connection.rollback();
        return { status: "rejected", reason: "Open Beauty Facts has no product for this exact barcode." };
      }
      const canonical = canonicalProductFromFacts(factsProduct, row.barcode);
      if (canonical.error) {
        await connection.rollback();
        return { status: "rejected", reason: canonical.error };
      }
      product = canonical.product;
    }
    if (!matchesCanonicalProduct(row, product)) {
      await connection.rollback();
      return { status: "rejected", reason: "Product name, brand, or exact normalized size does not match the canonical barcode record." };
    }

    if (!products[0]) {
      const [insertedProduct] = await connection.execute(
        `INSERT INTO beauty_products
          (barcode, brand, product_name, size_amount, size_unit, size_label, product_data_source)
         VALUES (?, ?, ?, ?, ?, ?, 'open_beauty_facts')`,
        [product.barcode, product.brand, product.product_name, product.size_amount, product.size_unit, product.size_label]
      );
      product.id = insertedProduct.insertId;
    }

    const retailer = await findRetailer(connection, row.retailer);
    if (!retailer) {
      await connection.rollback();
      return { status: "rejected", reason: "Unknown retailer; use Boots Ireland, Superdrug, Brown Thomas, or Arnotts." };
    }
    if (row.currency.toUpperCase() !== retailer.default_currency) {
      await connection.rollback();
      return { status: "rejected", reason: `Currency must match this retailer's configured currency (${retailer.default_currency}).` };
    }
    if (row.product_url && !isRetailerProductUrl(row.product_url, retailer.website_host)) {
      await connection.rollback();
      return { status: "rejected", reason: "Product URL is not on the configured retailer HTTPS domain." };
    }

    const normalizedUnit = normaliseSizeUnit(product.size_unit);
    const retailerSku = `manual:${row.barcode}`;
    const retailerSizeLabel = product.size_label || `${product.size_amount} ${normalizedUnit}`;
    await connection.execute(
      `INSERT INTO retailer_products
        (retailer_id, product_id, retailer_sku, retailer_product_name, retailer_size_label,
         retailer_size_amount, retailer_size_unit, retailer_barcode, product_url, match_status, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual_verified', TRUE)
       ON DUPLICATE KEY UPDATE product_id = VALUES(product_id), retailer_product_name = VALUES(retailer_product_name),
         retailer_size_label = VALUES(retailer_size_label), retailer_size_amount = VALUES(retailer_size_amount),
         retailer_size_unit = VALUES(retailer_size_unit), retailer_barcode = VALUES(retailer_barcode),
         product_url = COALESCE(VALUES(product_url), product_url), match_status = 'manual_verified', is_active = TRUE`,
      [retailer.id, product.id, retailerSku, product.product_name, retailerSizeLabel,
        Number(product.size_amount), normalizedUnit, product.barcode, row.product_url || null]
    );
    const [retailerProducts] = await connection.execute(
      "SELECT id FROM retailer_products WHERE retailer_id = ? AND retailer_sku = ? LIMIT 1",
      [retailer.id, retailerSku]
    );
    const retailerProductId = retailerProducts[0].id;
    const observedAt = normalizeCheckedAt(row.checked_at);
    const [duplicates] = await connection.execute(
      `SELECT id FROM price_observations
       WHERE retailer_product_id = ? AND source_type = 'manual' AND amount = ? AND currency = ? AND observed_at = ?
       LIMIT 1 FOR UPDATE`,
      [retailerProductId, Number(row.price), row.currency.toUpperCase(), observedAt]
    );
    if (duplicates.length) {
      await connection.commit();
      return { status: "duplicate" };
    }
    await connection.execute(
      `INSERT INTO price_observations
        (retailer_product_id, amount, currency, price_type, availability, source_type,
         verification_status, store_location, observed_at, fetched_at, valid_until, source_reference)
       VALUES (?, ?, ?, 'regular', 'unknown', 'manual', 'manual', ?, ?, UTC_TIMESTAMP(), ?, ?)`,
      [retailerProductId, Number(row.price), row.currency.toUpperCase(), row.store_location || null,
        observedAt, observedAt, row.evidence_reference]
    );
    await connection.commit();
    return { status: "imported" };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function main(filePath = process.argv[2] || DEFAULT_CSV) {
  const csvPath = path.resolve(filePath);
  if (!fs.existsSync(csvPath)) throw new Error(`CSV file not found: ${csvPath}`);
  const rows = parseCsv(fs.readFileSync(csvPath, "utf8"));
  const report = { imported: 0, duplicates: 0, rejected: [] };
  for (let index = 0; index < rows.length; index += 1) {
    try {
      const result = await importRow(rows[index]);
      if (result.status === "imported") report.imported += 1;
      else if (result.status === "duplicate") report.duplicates += 1;
      else report.rejected.push({ row: index + 2, reason: result.reason });
    } catch (error) {
      report.rejected.push({ row: index + 2, reason: `Database import failed: ${error.message}` });
    }
  }
  console.log(JSON.stringify(report, null, 2));
  if (report.rejected.length) process.exitCode = 1;
}

if (require.main === module) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  }).finally(() => pool.end());
}

module.exports = {
  DEFAULT_CSV,
  HEADERS,
  canonicalProductFromFacts,
  importRow,
  main,
  matchesCanonicalProduct,
  normalizeCheckedAt,
  parseCanonicalSize,
  parseCsv,
  validateRow,
};
