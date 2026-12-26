const {
  getCommunityPriceObservations,
  getLatestIrishPriceObservations,
  sameProductSize,
  preparePriceComparison,
} = require("../services/openPricesService");
const { getBeautyProductByBarcode } = require("../services/openBeautyFactsService");

const DISCOVERY_ENRICHMENT_CONCURRENCY = 8;

async function discoverPricedProducts(req, res) {
  try {
    const observations = await getLatestIrishPriceObservations();
    const barcodes = [...new Set(observations.map(item => item.productBarcode))]
      .filter(barcode => /^\d{8,14}$/.test(barcode));
    const productsByBarcode = new Map();
    for (let index = 0; index < barcodes.length; index += DISCOVERY_ENRICHMENT_CONCURRENCY) {
      const batch = await Promise.all(barcodes.slice(index, index + DISCOVERY_ENRICHMENT_CONCURRENCY).map(async barcode => {
        try {
          return await getBeautyProductByBarcode(barcode);
        } catch (error) {
          console.warn(`Open Beauty Facts discovery lookup failed for ${barcode}:`, error.message);
          return null;
        }
      }));
      batch.filter(Boolean).forEach(product => productsByBarcode.set(product.id, product));
    }
    const items = observations.flatMap(observation => {
      const product = productsByBarcode.get(observation.productBarcode);
      if (!product || !product.name.trim() || !product.quantity.trim()) return [];
      if (!sameProductSize(product.quantity, observation.productSize)) return [];
      return [{ product, observation }];
    });
    return res.json({
      success: true,
      items,
      attribution: "Price observations from Open Prices; product information from Open Beauty Facts. Open Prices data is licensed under ODbL 1.0.",
    });
  } catch (error) {
    console.error("Open Prices discovery error:", error.message);
    return res.status(502).json({ success: false, error: `Irish price discovery is unavailable: ${error.message || "please try again."}` });
  }
}

async function getCommunityPrices(req, res) {
  const barcode = String(req.params.barcode || "");
  const size = typeof req.query.size === "string" ? req.query.size : "";
  if (!/^\d{8,14}$/.test(barcode)) return res.status(400).json({ success: false, error: "A valid product barcode is required." });
  if (!size) return res.status(400).json({ success: false, error: "The exact product size is required." });

  try {
    const observations = await getCommunityPriceObservations(barcode, size);
    const comparison = preparePriceComparison(observations);
    return res.json({
      success: true,
      observations: comparison.observations,
      comparison: {
        recordedPriceCount: comparison.recordedPriceCount,
        distinctLocationCount: comparison.distinctLocationCount,
        canCompare: comparison.canCompare,
      },
      attribution: "Price observations from Open Prices and Open Food Facts contributors, licensed under ODbL 1.0.",
    });
  } catch (error) {
    console.error("Open Prices lookup error:", error.message);
    return res.status(502).json({ success: false, error: `Community price observations are unavailable: ${error.message || "please try again."}` });
  }
}

module.exports = { discoverPricedProducts, getCommunityPrices };
