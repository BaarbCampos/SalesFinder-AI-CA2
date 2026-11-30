
const {
  getBeautyProductByBarcode
} = require("../services/openBeautyFactsService");

async function getProductByBarcode(req, res) {
  try {
    const { barcode } = req.params;

    const product = await getBeautyProductByBarcode(barcode);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found in Open Beauty Facts."
      });
    }

    return res.json({
      success: true,
      product
    });

  } catch (error) {
    console.error("Open Beauty Facts error:", error.message);

    return res.status(500).json({
      success: false,
      error: error.message
    });
  }
}

module.exports = { getProductByBarcode };
