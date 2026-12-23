const express = require("express");
const { discoverPricedProducts, getCommunityPrices } = require("../controllers/communityPriceController");

const router = express.Router();
router.get("/discover", discoverPricedProducts);
router.get("/:barcode", getCommunityPrices);

module.exports = router;
