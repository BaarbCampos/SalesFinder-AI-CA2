
require("dotenv").config();

const express = require("express");
const cors = require("cors");

const productRoutes = require("./src/routes/productRoutes");
const recommendationRoutes = require("./src/routes/recommendationRoutes");
const beautyProductRoutes = require("./src/routes/beautyProductRoutes");
const historyRoutes = require("./src/routes/historyRoutes");
const comparisonRoutes = require("./src/routes/comparisonRoutes");
const communityPriceRoutes = require("./src/routes/communityPriceRoutes");
const { getHistory } = require("./src/services/historyService");
const { findRelevantCatalogue } = require("./src/services/recommendationCatalogueService");

const { generateBeautyResponse } = require("./src/services/geminiService");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    message: "SalesFinder AI Backend is running!"
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    status: "OK"
  });
});

app.use("/api/products", productRoutes);
app.use("/api/recommendations", recommendationRoutes);
app.use("/api/beauty-products", beautyProductRoutes);
app.use("/api/history", historyRoutes);
app.use("/api/comparisons", comparisonRoutes);
app.use("/api/community-prices", communityPriceRoutes);

app.post("/api/chat", async (req, res) => {
  try {
    const { message, history = [] } = req.body;

    if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        success: false,
        error: "Message is required."
      });
    }

    let userHistory = [];
    const userId = req.get("X-User-Id");
    if (userId) userHistory = getHistory(userId);
    const recommendationCatalogue = await findRelevantCatalogue(message.trim());
    const reply = await generateBeautyResponse(message.trim(), history, userHistory, recommendationCatalogue);

    res.json({
      success: true,
      reply
    });

  } catch (error) {
    console.error("Gemini error:", error.message);
    const missingApiKey = String(error.message || "").includes("GEMINI_API_KEY is missing");
    res.status(missingApiKey ? 503 : 502).json({
      success: false,
      error: missingApiKey
        ? "The AI assistant is not configured. Add GEMINI_API_KEY to backend/.env."
        : "The AI assistant could not complete that request. Please try again."
    });
  }
});

if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`SalesFinder AI backend running on port ${PORT}`);
  });
}

module.exports = app;
