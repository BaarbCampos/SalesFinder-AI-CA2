const express = require("express");
const { getComparison } = require("../controllers/comparisonController");

const router = express.Router();

router.get("/:barcode", getComparison);

module.exports = router;
