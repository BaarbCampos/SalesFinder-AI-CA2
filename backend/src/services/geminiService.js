const { GoogleGenAI } = require("@google/genai");
const { getComparisonByBarcode } = require("./comparisonService");
const { getCommunityPriceObservations } = require("./openPricesService");

const apiKey = process.env.GEMINI_API_KEY;
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

function parseSelectedIds(responseText, allowedIds) {
  try {
    const jsonText = responseText.match(/\{[\s\S]*\}/)?.[0];
    if (!jsonText) return null;
    const ids = JSON.parse(jsonText).productIds;
    if (!Array.isArray(ids)) return null;
    return [...new Set(ids.filter(id => allowedIds.has(id)))].slice(0, 3);
  } catch {
    return null;
  }
}

function formatObservedAt(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value || "date not supplied") : date.toISOString();
}

async function getPriceContext(product) {
  const tasks = [getComparisonByBarcode(product.id)];
  if (product.quantity) tasks.push(getCommunityPriceObservations(product.id, product.quantity));
  else tasks.push(Promise.resolve([]));
  const [comparisonResult, communityResult] = await Promise.allSettled(tasks);
  const manualOffers = comparisonResult.status === "fulfilled"
    ? comparisonResult.value.offers.filter(offer => offer.sourceType === "manual")
    : null;
  const community = communityResult.status === "fulfilled" ? communityResult.value : null;

  const manualText = manualOffers === null
    ? "Manual retailer observations are unavailable right now."
    : manualOffers.length
      ? `MANUALLY CHECKED historical observations: ${manualOffers.slice(0, 10).map(offer => {
        const location = offer.storeLocation ? ` at ${offer.storeLocation}` : "";
        const url = offer.productUrl ? `; official product page ${offer.productUrl}` : "";
        return `${offer.retailerName}: ${offer.currency} ${offer.price.toFixed(2)}, size ${offer.sizeLabel}, checked ${formatObservedAt(offer.observedAt)}${location}${url}`;
      }).join("; ")}. These records are historical, not live offers.`
      : "No manually checked retailer observations are recorded.";

  const communityText = community === null
    ? "Open Prices community observations are unavailable right now."
    : community.length
      ? `Historical community-reported Open Prices observations: ${community.slice(0, 10).map(offer => {
        const location = offer.location.name || offer.location.city || "location not supplied";
        const discount = offer.priceIsDiscounted && offer.priceWithoutDiscount !== null
          ? `; source-reported previous price ${offer.currency} ${offer.priceWithoutDiscount.toFixed(2)}`
          : "";
        return `${offer.currency} ${offer.price.toFixed(2)} on ${offer.date} at ${location}${discount}`;
      }).join("; ")}. These are not retailer offers.`
      : "No matching Open Prices community observations are available.";

  return { manualText, communityText };
}

async function generateBeautyResponse(message, history = [], userHistory = [], recommendationCatalogue = null) {
  if (recommendationCatalogue && recommendationCatalogue.products.length === 0) {
    if (recommendationCatalogue.catalogueSearchFailed) {
      return "I couldn't check the live product catalogue right now. Please try your search again in a moment.";
    }
    return `I checked the current catalogue and didn't find a suitable ${recommendationCatalogue.categoryLabel} product for that request. You can try another search or explore skincare, makeup, perfume, or haircare.`;
  }
  if (!ai) throw new Error("GEMINI_API_KEY is missing from .env");

  const historyText = history.map(item => `${item.role === "user" ? "User" : "Assistant"}: ${item.text}`).join("\n");
  const relevantHistory = [...userHistory]
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, 30);
  const preferenceContext = relevantHistory.map(entry => {
    if (entry.type === "search") return { type: "search", query: entry.query, timestamp: entry.timestamp };
    if (entry.type === "view" && entry.product) {
      return {
        type: "product_view",
        productName: entry.product.name,
        brand: entry.product.brand || "",
        categories: entry.product.categories || "",
        timestamp: entry.timestamp,
      };
    }
    return null;
  }).filter(Boolean).slice(0, 20);

  if (recommendationCatalogue) {
    const allowedProducts = recommendationCatalogue.products.map(product => ({
      id: `off-${product.id}`,
      barcode: product.id,
      name: product.name,
      brand: product.brand,
      category: product.category || product.categories || recommendationCatalogue.categoryLabel,
      ingredients: product.ingredients || "",
      size: product.quantity || "",
      source: "Open Beauty Facts",
    }));
    const allowedIds = new Set(allowedProducts.map(product => product.id));
    const selectionPrompt = `Select up to three real products from the supplied Open Beauty Facts catalogue for SalesFinder AI. Never invent product IDs, products, prices, retailer links or availability. The current request is authoritative; conversation and recent history are secondary preferences only. Return only JSON: {"productIds":["id"]}. If none fit, return {"productIds":[]}.
${historyText ? `Conversation history:\n${historyText}\n` : ""}
Current request: ${message}
${preferenceContext.length ? `Recent activity (weak preference signals only):\n${JSON.stringify(preferenceContext)}\n` : ""}
Catalogue candidates:\n${JSON.stringify(allowedProducts)}`;

    const selection = await ai.models.generateContent({ model: "gemini-3.5-flash-lite", contents: selectionPrompt });
    const selectedIds = parseSelectedIds(selection.text || "", allowedIds);
    if (selectedIds === null) return "I couldn't safely match products to that request just now. Please try rephrasing it.";
    const productsById = new Map(allowedProducts.map(product => [product.id, product]));
    const selected = selectedIds.map(id => productsById.get(id)).filter(Boolean);
    if (!selected.length) return `Our current catalogue doesn't contain a suitable ${recommendationCatalogue.categoryLabel} product for that request yet. Would you like to explore another category?`;

    const priceContexts = await Promise.all(selected.map(getPriceContext));
    const productLines = selected.map((product, index) => {
      const brand = product.brand ? ` — ${product.brand}` : "";
      const ingredients = product.ingredients
        ? `Ingredients listed by the catalogue: ${product.ingredients.slice(0, 240)}${product.ingredients.length > 240 ? "…" : ""}`
        : "Ingredients not listed by the catalogue.";
      return `• ${product.name}${brand}\n  Size: ${product.size || "Not listed by Open Beauty Facts."}\n  Category: ${product.category || "not listed"}\n  ${ingredients}\n  ${priceContexts[index].manualText}\n  ${priceContexts[index].communityText}`;
    }).join("\n\n");
    return `Here are ${recommendationCatalogue.categoryLabel} products from Open Beauty Facts that match your request:\n\n${productLines}\n\nOpen Beauty Facts does not confirm retailer stock or availability.`;
  }

  const prompt = `You are SalesFinder AI, a friendly beauty assistant.
Help with skincare, makeup, perfume, haircare and general beauty questions. Never invent products, prices, retailer links, availability, ingredients or claims. Do not provide prices unless exact observations were supplied in the conversation. Do not claim retailer stock or live offers. Use recent searches and product views only as weak preference signals. Keep answers concise.

${historyText ? `Conversation history:\n${historyText}\n` : ""}${preferenceContext.length ? `Recent activity (weak preference signals only):\n${JSON.stringify(preferenceContext)}\n` : ""}User: ${message}
Assistant:`;
  const response = await ai.models.generateContent({ model: "gemini-3.5-flash-lite", contents: prompt });
  return response.text || "I couldn't prepare a response just now. Please try again.";
}

module.exports = { generateBeautyResponse, getPriceContext, parseSelectedIds };
