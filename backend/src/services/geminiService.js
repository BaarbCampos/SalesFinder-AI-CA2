
const { GoogleGenAI } = require("@google/genai");
const products = require("../data/products");

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  throw new Error("GEMINI_API_KEY is missing from .env");
}

const ai = new GoogleGenAI({ apiKey });

const productCatalogue = products.map(p => ({
  name: p.name,
  brand: p.brand,
  category: p.category,
  price: `€${p.price.toFixed(2)}`,
  description: p.description,
  rating: p.rating,
  tags: p.tags  // ← add this
}));


async function generateBeautyResponse(message, history = []) {
  const historyText = history
    .map(m => `${m.role === "user" ? "User" : "Assistant"}: ${m.text}`)
    .join("\n");

  const prompt = `You are SalesFinder AI, a friendly beauty shopping assistant.

Available product catalogue:
${JSON.stringify(productCatalogue, null, 2)}

Rules:
- Help users discover skincare, makeup and perfumes.
- Recommend only products from the catalogue above.
- Never invent products, prices or availability.
- All prices are in euros.
- Explain why a product matches the user's preferences.
- Ask follow-up questions when more information is needed.
- Keep responses concise and friendly.

${historyText ? `Conversation history:\n${historyText}\n` : ""}User: ${message}
Assistant:`;

  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash-lite",
    contents: prompt
  });

  return response.text;
}

module.exports = { generateBeautyResponse };
