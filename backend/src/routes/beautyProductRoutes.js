
const express = require("express");

const {
  getProductByBarcode
} = require("../controllers/beautyProductController");

const router = express.Router();

router.get("/:barcode", getProductByBarcode);

module.exports = router;
