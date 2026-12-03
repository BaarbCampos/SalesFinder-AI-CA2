
const {
  getBeautyProductByBarcode,
  searchBeautyProducts
} = require("../services/openBeautyFactsService");

async function getProductByBarcode(req, res) {
  try {
    const { barcode } = req.params;
    const product = await getBeautyProductByBarcode(barcode);

    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found." });
    }

    return res.json({ success: true, product });
  } catch (error) {
    console.error("Open Beauty Facts error:", error.message);
    return res.status(500).json({ success: false, error: error.message });
  }
}

async function searchProducts(req, res) {
  try {
    const query = req.query.q;

    if (!query || !query.trim()) {
      return res.status(400).json({ success: false, error: "Query is required." });
    }

    const products = await searchBeautyProducts(query.trim());
    return res.json({ success: true, products });
  } catch (error) {
    console.error("Search error:", error.message);
    return res.status(500).json({ success: false, error: error.message });
  }
}

module.exports = { getProductByBarcode, searchProducts };
