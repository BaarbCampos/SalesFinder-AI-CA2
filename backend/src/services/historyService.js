const fs = require("node:fs");
const path = require("node:path");

const HISTORY_FILE = process.env.SALESFINDER_HISTORY_FILE || path.join(__dirname, "../../data/user-history.json");
const MAX_ENTRIES_PER_USER = 100;

function readAll() {
  try {
    return JSON.parse(fs.readFileSync(HISTORY_FILE, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return {};
    throw new Error("Unable to read search history storage.");
  }
}

function writeAll(history) {
  fs.mkdirSync(path.dirname(HISTORY_FILE), { recursive: true });
  const temporary = `${HISTORY_FILE}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(history, null, 2), "utf8");
  fs.renameSync(temporary, HISTORY_FILE);
}

function validateUserId(userId) {
  if (typeof userId !== "string" || userId.length < 8 || userId.length > 128 || !/^[\w-]+$/.test(userId)) {
    throw new Error("A valid installation identifier is required.");
  }
}

function getHistory(userId) {
  validateUserId(userId);
  return readAll()[userId] || [];
}

function addEntry(userId, entry) {
  validateUserId(userId);
  const allHistory = readAll();
  const entries = allHistory[userId] || [];
  const next = [{ id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, timestamp: new Date().toISOString(), ...entry }, ...entries]
    .slice(0, MAX_ENTRIES_PER_USER);
  allHistory[userId] = next;
  writeAll(allHistory);
  return next;
}

function addSearch(userId, query, resultCount) {
  if (typeof query !== "string" || !query.trim() || query.trim().length > 200) throw new Error("Search query must be 1 to 200 characters.");
  const count = Number(resultCount);
  return addEntry(userId, { type: "search", query: query.trim(), resultCount: Number.isInteger(count) && count >= 0 ? count : 0 });
}

function addProductView(userId, product) {
  if (!product || typeof product !== "object" || !String(product.id || "").trim() || !String(product.name || "").trim()) {
    throw new Error("Product id and name are required.");
  }
  const text = (value, max = 500) => typeof value === "string" ? value.slice(0, max) : "";
  const safeProduct = {
    id: text(product.id, 100), name: text(product.name, 200), brand: text(product.brand, 200),
    categories: text(product.categories), ingredients: text(product.ingredients, 2000),
    image: text(product.image, 1000), quantity: text(product.quantity, 100), countries: text(product.countries, 300)
  };
  return addEntry(userId, { type: "view", product: safeProduct });
}

function clearHistory(userId) {
  validateUserId(userId);
  const allHistory = readAll();
  delete allHistory[userId];
  writeAll(allHistory);
}

module.exports = { getHistory, addSearch, addProductView, clearHistory, validateUserId };
