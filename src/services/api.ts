import AsyncStorage from "@react-native-async-storage/async-storage";

const API_URL = process.env.EXPO_PUBLIC_API_URL || "http://localhost:3000";

const INSTALLATION_ID_KEY = "salesfinder.installationId";

export interface HistoryEntry {
  id: string;
  type: "search" | "view";
  timestamp: string;
  query?: string;
  product?: Pick<BeautyProduct, "id" | "name" | "brand" | "categories" | "ingredients" | "image" | "quantity" | "countries">;
}

export async function getInstallationId(): Promise<string> {
  const saved = await AsyncStorage.getItem(INSTALLATION_ID_KEY);
  if (saved) return saved;
  const id = `sf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
  await AsyncStorage.setItem(INSTALLATION_ID_KEY, id);
  return id;
}

async function userHeaders(): Promise<Record<string, string>> {
  return { "Content-Type": "application/json", "X-User-Id": await getInstallationId() };
}

export async function getHistory(): Promise<HistoryEntry[]> {
  const response = await fetch(`${API_URL}/api/history`, { headers: await userHeaders() });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Unable to load history.");
  return data.history ?? [];
}

export async function clearHistory(): Promise<void> {
  const response = await fetch(`${API_URL}/api/history`, { method: "DELETE", headers: await userHeaders() });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Unable to clear history.");
}

export async function recordSearch(query: string, resultCount: number): Promise<void> {
  const response = await fetch(`${API_URL}/api/history/search`, {
    method: "POST", headers: await userHeaders(), body: JSON.stringify({ query, resultCount })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Unable to save search history.");
}

export async function recordProductView(product: BeautyProduct): Promise<void> {
  const response = await fetch(`${API_URL}/api/history/view`, {
    method: "POST", headers: await userHeaders(), body: JSON.stringify({ product })
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Unable to save product history.");
}

export interface BeautyProduct {
  id: string;
  name: string;
  brand: string;
  categories: string;
  ingredients: string;
  image: string;
  quantity: string;
  countries: string;
}

const beautyProductCache = new Map<string, BeautyProduct | null>();

export async function getBeautyProductByBarcode(barcode: string): Promise<BeautyProduct | null> {
  if (beautyProductCache.has(barcode)) return beautyProductCache.get(barcode) ?? null;
  const response = await fetch(`${API_URL}/api/beauty-products/${encodeURIComponent(barcode)}`);
  const data = await response.json();
  if (response.status === 404) {
    beautyProductCache.set(barcode, null);
    return null;
  }
  if (!response.ok) throw new Error(data.error || data.message || "Unable to load product image.");
  const product = data.product ?? null;
  beautyProductCache.set(barcode, product);
  return product;
}

export async function sendMessageToAI(
  message: string,
  history: { role: "user" | "ai"; text: string }[] = [],
  userId?: string
): Promise<string> {
  const response = await fetch(`${API_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(userId ? { "X-User-Id": userId } : {}) },
    body: JSON.stringify({ message, history }),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Unable to contact SalesFinder AI.");
  }

  return data.reply;
}

export async function searchBeautyProducts(query: string): Promise<BeautyProduct[]> {
  const response = await fetch(
    `${API_URL}/api/beauty-products/search?q=${encodeURIComponent(query)}`
  );

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || "Search failed.");
  }

  return data.products ?? [];
}
