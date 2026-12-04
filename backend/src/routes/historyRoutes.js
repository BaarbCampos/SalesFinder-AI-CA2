const express = require("express");
const { getHistory, addSearch, addProductView, clearHistory } = require("../services/historyService");

const router = express.Router();
const userIdFrom = req => req.get("X-User-Id");

router.get("/", (req, res) => {
  try { return res.json({ success: true, history: getHistory(userIdFrom(req)) }); }
  catch (error) { return res.status(400).json({ success: false, error: error.message }); }
});

router.post("/search", (req, res) => {
  try {
    const history = addSearch(userIdFrom(req), req.body.query, req.body.resultCount);
    return res.status(201).json({ success: true, history });
  } catch (error) { return res.status(400).json({ success: false, error: error.message }); }
});

router.post("/view", (req, res) => {
  try {
    const history = addProductView(userIdFrom(req), req.body.product);
    return res.status(201).json({ success: true, history });
  } catch (error) { return res.status(400).json({ success: false, error: error.message }); }
});

router.delete("/", (req, res) => {
  try { clearHistory(userIdFrom(req)); return res.json({ success: true }); }
  catch (error) { return res.status(400).json({ success: false, error: error.message }); }
});

module.exports = router;
