
const { GoogleGenAI } = require("@google/genai");
const products = require("../data/products");

const apiKey = process.env.GEMINI_API_KEY;

const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

const productCatalogue = products.map(p => ({
  name: p.name,
  brand: p.brand,
  category: p.category,
  price: `€${p.price.toFixed(2)}`,
  description: p.description,
  rating: p.rating,
  tags: p.tags  // ← add this
}));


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

async function generateBeautyResponse(message, history = [], userHistory = [], recommendationCatalogue = null) {
  if (recommendationCatalogue && recommendationCatalogue.products.length === 0) {
    if (recommendationCatalogue.catalogueSearchFailed) {
      return "I couldn't check the live product catalogue right now. Please try your search again in a moment.";
    }
    return `I checked the current catalogue and didn't find a suitable ${recommendationCatalogue.categoryLabel} product for that request. You can try another search or explore skincare, makeup, perfume, or haircare.`;
  }
  if (!ai) throw new Error("GEMINI_API_KEY is missing from .env");
  const historyText = history
    .map(m => `${m.role === "user" ? "User" : "Assistant"}: ${m.text}`)
    .join("\n");

  const relevantHistory = [...userHistory]
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, 30);
  const preferenceContext = relevantHistory
    .map(entry => {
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
    })
    .filter(entry => entry !== null)
    .slice(0, 20)

  if (recommendationCatalogue) {
    const allowedProducts = recommendationCatalogue.products.map(product => ({
      id: `${product.source === "demo" ? "demo" : "off"}-${product.id}`,
      name: product.name,
      brand: product.brand,
      catalogueCategory: product.category || product.categories || recommendationCatalogue.categoryLabel,
      description: product.description || "",
      ingredients: product.ingredients || "",
      price: product.source === "demo" && Number.isFinite(product.price) ? product.price : null,
      rating: product.source === "demo" && Number.isFinite(product.rating) ? product.rating : null,
      catalogueSource: product.source,
      tags: product.tags || [],
    }));
    const allowedIds = new Set(allowedProducts.map(product => product.id));
    const selectionPrompt = `You are selecting product recommendations for SalesFinder AI.
The requested category is ${recommendationCatalogue.categoryLabel}. Consider the current request first and previous searches/views only as weak preference signals.
The current request is authoritative: previous history must never change its category, requested product type, or attributes.
Choose up to 3 products that match the user's specific product type and attributes. You must select only IDs from the candidate catalogue below. If none fit, return an empty productIds array.
Return only valid JSON in this format: {"productIds":["id"]}. Do not write product names or any other text.

${historyText ? `Earlier messages in this conversation (use to resolve follow-up references, while the current request remains authoritative):\n${historyText}\n` : ""}
Current request: ${message}
${preferenceContext.length > 0 ? `Recent preference signals (secondary only):\n${JSON.stringify(preferenceContext, null, 2)}\n` : ""}Candidate catalogue:
${JSON.stringify(allowedProducts, null, 2)}`;

    const selection = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: selectionPrompt,
    });
    const selectedIds = parseSelectedIds(selection.text || "", allowedIds);
    if (selectedIds === null) {
      return "I couldn't safely match products to that request just now. Please try rephrasing it or ask about another product type.";
    }
    const productsById = new Map(allowedProducts.map(product => [product.id, product]));
    const idsToRender = selectedIds;
    const selected = idsToRender
      .map(id => productsById.get(id))
      .filter(Boolean);

    if (selected.length === 0) {
      return `Our current catalogue doesn't contain a suitable ${recommendationCatalogue.categoryLabel} product for that request yet. Would you like to explore another category?`;
    }

    const productLines = selected.map(product => {
      const brand = product.brand && product.brand !== "Unknown brand" ? ` — ${product.brand}` : "";
      const description = product.description || "Product description not listed.";
      const category = product.catalogueCategory ? `Category: ${product.catalogueCategory}.` : "Category not listed by the catalogue.";
      const ingredients = product.ingredients
        ? `Ingredients listed by the catalogue: ${product.ingredients.slice(0, 240)}${product.ingredients.length > 240 ? "…" : ""}`
        : "Ingredients not listed by the catalogue.";
      const price = product.price === null
        ? "Price not listed by the catalogue."
        : `Sample catalogue price: €${product.price.toFixed(2)}.`;
      const rating = product.rating === null
        ? "Rating not listed by the catalogue."
        : `Sample catalogue rating: ${product.rating}.`;
      return `• ${product.name}${brand}\n  ${description}\n  ${category}\n  ${price} ${rating}\n  ${ingredients}`;
    }).join("\n\n");
    return `Here are ${recommendationCatalogue.categoryLabel} products from the available catalogues that match your request:\n\n${productLines}\n\nStock status isn't provided by these catalogues, so availability isn't confirmed.`;
  }

  const prompt = `You are SalesFinder AI, a friendly beauty shopping assistant.

Available product catalogue:
${JSON.stringify(productCatalogue, null, 2)}

Rules:
- Help users discover skincare, makeup, perfume, and haircare.
- Recommend only products from the catalogue above.
- Never invent products, prices or availability.
- All prices are in euros.
- Explain why a product matches the user's preferences.
- Ask follow-up questions when more information is needed.
- Use the user's history as preference signals, but prioritise the current request. A previous search or product view does not prove a preference.
- The current message has highest priority. History is secondary, and must never change a requested category or product type.
- Products from Open Beauty Facts history are products the user viewed, not proof they are available for purchase. Do not invent prices, ingredients, claims or availability.
- Never claim stock availability unless a catalogue explicitly provides it.
- Keep responses concise and friendly.

${historyText ? `Conversation history:\n${historyText}\n` : ""}${preferenceContext.length > 0 ? `Recent searches and viewed products (secondary personalization context):\n${JSON.stringify(preferenceContext, null, 2)}\n` : ""}User: ${message}
Assistant:`;

  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash-lite",
    contents: prompt
  });

  return response.text;
}

module.exports = { generateBeautyResponse, parseSelectedIds };
