
const express = require("express");
const { getProductByBarcode, searchProducts } = require("../controllers/beautyProductController");

const router = express.Router();

router.get("/search", searchProducts);
router.get("/:barcode", getProductByBarcode);

module.exports = router;
