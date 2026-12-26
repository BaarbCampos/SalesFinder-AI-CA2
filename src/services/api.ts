import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { Platform } from "react-native";
import type { BeautyProduct } from "../types/Product";
import { createCatalogueSearchCache } from "./catalogueSearchCoordinator";

export type { BeautyProduct } from "../types/Product";

function resolveApiUrl(): string {
  const configuredUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
  if (configuredUrl) return configuredUrl.replace(/\/$/, "");

  if (Platform.OS === "web" && typeof window !== "undefined") {
    return `${window.location.protocol}//${window.location.hostname}:3000`;
  }

  const hostUri = Constants.expoConfig?.hostUri;
  if (hostUri) {
    try {
      return `http://${new URL(`http://${hostUri}`).hostname}:3000`;
    } catch {
      // Use the documented localhost fallback when Expo does not expose a valid development host.
    }
  }

  return "http://localhost:3000";
}

const API_URL = resolveApiUrl();

const INSTALLATION_ID_KEY = "salesfinder.installationId";
const beautySearchCache = createCatalogueSearchCache<BeautyProductSearchPage>(3 * 60 * 1000, 120);
const priceDiscoveryCache = createCatalogueSearchCache<PriceDiscoveryItem[]>(90 * 1000, 1);
let cachedInstallationId: string | null = null;
let installationIdRequest: Promise<string> | null = null;

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 15000): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch {
    if (controller.signal.aborted) throw new Error(`The request timed out after ${Math.round(timeoutMs / 1000)} seconds. Please try again.`);
    throw new Error("Could not reach the SalesFinder AI backend. Check that the backend is running and accessible from this device.");
  } finally {
    clearTimeout(timeout);
  }
}

async function readJson(response: Response): Promise<any> {
  try {
    return await response.json();
  } catch {
    throw new Error("The backend returned an unreadable response. Please try again.");
  }
}

export interface HistoryEntry {
  id: string;
  type: "search" | "view";
  timestamp: string;
  query?: string;
  product?: Pick<BeautyProduct, "id" | "name" | "brand" | "categories" | "ingredients" | "image" | "quantity" | "countries">;
}

export async function getInstallationId(): Promise<string> {
  if (cachedInstallationId) return cachedInstallationId;
  if (!installationIdRequest) {
    installationIdRequest = (async () => {
      const saved = await AsyncStorage.getItem(INSTALLATION_ID_KEY);
      if (saved) return saved;
      const id = `sf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
      await AsyncStorage.setItem(INSTALLATION_ID_KEY, id);
      return id;
    })();
  }
  try {
    cachedInstallationId = await installationIdRequest;
    return cachedInstallationId;
  } finally {
    installationIdRequest = null;
  }
}

async function userHeaders(): Promise<Record<string, string>> {
  return { "Content-Type": "application/json", "X-User-Id": await getInstallationId() };
}

export async function getHistory(): Promise<HistoryEntry[]> {
  const response = await fetchWithTimeout(`${API_URL}/api/history`, { headers: await userHeaders() });
  const data = await readJson(response);
  if (!response.ok) throw new Error(data.error || "Unable to load history.");
  return data.history ?? [];
}

export async function clearHistory(): Promise<void> {
  const response = await fetchWithTimeout(`${API_URL}/api/history`, { method: "DELETE", headers: await userHeaders() });
  const data = await readJson(response);
  if (!response.ok) throw new Error(data.error || "Unable to clear history.");
}

export async function recordSearch(query: string, resultCount: number): Promise<void> {
  const response = await fetchWithTimeout(`${API_URL}/api/history/search`, {
    method: "POST", headers: await userHeaders(), body: JSON.stringify({ query, resultCount })
  });
  const data = await readJson(response);
  if (!response.ok) throw new Error(data.error || "Unable to save search history.");
}

export async function recordProductView(product: BeautyProduct): Promise<void> {
  const response = await fetchWithTimeout(`${API_URL}/api/history/view`, {
    method: "POST", headers: await userHeaders(), body: JSON.stringify({ product })
  });
  const data = await readJson(response);
  if (!response.ok) throw new Error(data.error || "Unable to save product history.");
}

export interface RetailerOffer {
  retailerId: string;
  retailerName: string;
  retailerProductName: string;
  sizeLabel: string;
  price: number;
  currency: string;
  priceType: "regular" | "sale" | "member";
  availability: "in_stock" | "out_of_stock" | "unknown";
  productUrl: string;
  sourceType: "awin" | "rakuten" | "retailer_api" | "manual" | "sample";
  verificationStatus: "verified" | "manual" | "sample" | "unverified";
  verified: boolean;
  fresh: boolean;
  lowestObservedPrice: boolean;
  lowestVerifiedPrice: boolean;
  storeLocation: string | null;
  sourceLabel: string;
  evidenceReference: string | null;
  observedAt: string;
  updatedAt: string;
}

export interface ProductComparison {
  product: {
    id: string;
    barcode: string;
    brand: string;
    name: string;
    variant: string;
    sizeAmount: number | null;
    sizeUnit: string | null;
    sizeLabel: string;
  } | null;
  offers: RetailerOffer[];
}

export interface CommunityPriceObservation {
  id: string;
  productBarcode: string;
  price: number;
  currency: string;
  date: string;
  location: { id: string | null; name: string | null; city: string | null; countryCode: string };
  productSize: string;
  priceIsDiscounted: boolean;
  priceWithoutDiscount: number | null;
  savings: number | null;
  savingsPercent: number | null;
  proof: { id: string; type: string | null; date: string | null; filePath: string | null } | null;
}

export interface PriceDiscoveryItem {
  product: BeautyProduct;
  observation: CommunityPriceObservation;
}

export interface BeautyProductSearchPage {
  products: BeautyProduct[];
  page: number;
  hasMore: boolean;
}

const beautyProductCache = new Map<string, BeautyProduct | null>();

export async function getBeautyProductByBarcode(barcode: string): Promise<BeautyProduct | null> {
  if (beautyProductCache.has(barcode)) return beautyProductCache.get(barcode) ?? null;
  const response = await fetchWithTimeout(`${API_URL}/api/beauty-products/${encodeURIComponent(barcode)}`);
  const data = await readJson(response);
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
  const response = await fetchWithTimeout(`${API_URL}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(userId ? { "X-User-Id": userId } : {}) },
    body: JSON.stringify({ message, history }),
  }, 60000);

  const data = await readJson(response);

  if (!response.ok) {
    throw new Error(data.error || "Unable to contact SalesFinder AI.");
  }

  return data.reply;
}

export async function searchBeautyProducts(query: string, category?: string): Promise<BeautyProduct[]> {
  return (await searchBeautyProductPage(query, category, 1)).products;
}

export async function searchBeautyProductPage(query: string, category?: string, page = 1): Promise<BeautyProductSearchPage> {
  const normalisedQuery = query.trim().replace(/\s+/g, " ").toLowerCase();
  const normalisedCategory = category?.trim().toLowerCase() || "";
  const key = `${normalisedQuery}|${normalisedCategory}|${page}`;
  return beautySearchCache.get(key, async () => {
    const params = new URLSearchParams({ query: query.trim(), page: String(page) });
    if (normalisedCategory) params.set("category", normalisedCategory);
    const response = await fetchWithTimeout(`${API_URL}/api/beauty-products/search?${params.toString()}`);
    const data = await readJson(response);
    if (!response.ok) throw new Error(data.error || "Search failed.");
    return {
      products: (data.products ?? []) as BeautyProduct[],
      page: Number.isInteger(data.page) ? data.page : page,
      hasMore: data.hasMore === true,
    };
  });
}

export async function getProductComparison(barcode: string): Promise<ProductComparison> {
  const response = await fetchWithTimeout(`${API_URL}/api/comparisons/${encodeURIComponent(barcode)}`);
  const data = await readJson(response);
  if (!response.ok) throw new Error(data.error || "Unable to load retailer prices.");
  return { product: data.product ?? null, offers: data.offers ?? [] };
}

export async function getCommunityPriceObservations(barcode: string, size: string): Promise<CommunityPriceObservation[]> {
  if (!size.trim()) return [];
  const params = new URLSearchParams({ size });
  const response = await fetchWithTimeout(`${API_URL}/api/community-prices/${encodeURIComponent(barcode)}?${params}`, {}, 30000);
  const data = await readJson(response);
  if (!response.ok) throw new Error(data.error || "Unable to load community price observations.");
  return data.observations ?? [];
}

export async function getPriceDiscoveryItems(): Promise<PriceDiscoveryItem[]> {
  return priceDiscoveryCache.get("irish", async () => {
    const response = await fetchWithTimeout(`${API_URL}/api/community-prices/discover`, {}, 60000);
    const data = await readJson(response);
    if (!response.ok) throw new Error(data.error || "Unable to load Irish price observations.");
    return data.items ?? [];
  });
}
