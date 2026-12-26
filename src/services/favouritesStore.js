const FAVOURITES_STORAGE_KEY = "salesfinder.favouriteProducts.v2";
const LEGACY_FAVOURITES_STORAGE_KEY = "salesfinder.favouriteProductIds";

function normaliseFavourite(value) {
  if (typeof value !== "object" || value === null) return null;
  const item = value;
  if (typeof item.id !== "string" || typeof item.name !== "string" || typeof item.brand !== "string") return null;

  if (
    typeof item.price === "number" && typeof item.category === "string"
    && typeof item.description === "string" && typeof item.rating === "number"
  ) return item;

  return {
    id: item.id,
    name: item.name,
    brand: item.brand,
    categories: typeof item.categories === "string" ? item.categories : "",
    ingredients: typeof item.ingredients === "string" ? item.ingredients : "",
    image: typeof item.image === "string" ? item.image : "",
    quantity: typeof item.quantity === "string" ? item.quantity : "",
    countries: typeof item.countries === "string" ? item.countries : "",
  };
}

function favouriteKey(product) {
  return `${"price" in product ? "sample" : "beauty-facts"}:${product.id}`;
}

function toggleFavourite(favourites, product) {
  const key = favouriteKey(product);
  return favourites.some(item => favouriteKey(item) === key)
    ? favourites.filter(item => favouriteKey(item) !== key)
    : [...favourites, product];
}

async function loadFavourites(storage, legacyProducts) {
  const saved = await storage.getItem(FAVOURITES_STORAGE_KEY);
  if (saved !== null) {
    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed.map(normaliseFavourite).filter(Boolean) : [];
  }

  const legacySaved = await storage.getItem(LEGACY_FAVOURITES_STORAGE_KEY);
  if (!legacySaved) return [];
  const ids = JSON.parse(legacySaved);
  if (!Array.isArray(ids) || !ids.every(id => typeof id === "string")) return [];
  return ids.map(id => legacyProducts.find(product => product.id === id)).filter(Boolean);
}

async function saveFavourites(storage, favourites) {
  await storage.setItem(FAVOURITES_STORAGE_KEY, JSON.stringify(favourites));
}

module.exports = { loadFavourites, saveFavourites, toggleFavourite, normaliseFavourite, favouriteKey };
