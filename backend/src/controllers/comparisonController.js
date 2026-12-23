const { getComparisonByBarcode } = require("../services/comparisonService");

async function getComparison(req, res) {
  const { barcode } = req.params;
  if (!/^\d{8,14}$/.test(barcode)) {
    return res.status(400).json({ success: false, error: "A valid product barcode is required." });
  }

  try {
    const comparison = await getComparisonByBarcode(barcode);
    return res.json({ success: true, ...comparison });
  } catch (error) {
    console.error("Product comparison lookup failed:", error.message);
    return res.status(503).json({ success: false, error: "Retailer price data is unavailable right now." });
  }
}

module.exports = { getComparison };
