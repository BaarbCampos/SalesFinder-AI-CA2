import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { BeautyProduct, FavouriteProduct } from "../types/Product";
import {
  getPriceDiscoveryItems,
  PriceDiscoveryItem,
  recordProductView,
  recordSearch,
  searchBeautyProducts,
} from "../services/api";
import { createLatestRequestGuard } from "../services/catalogueSearchCoordinator";

type Category = "All" | "Skincare" | "Makeup" | "Perfume" | "Haircare";
const CATEGORIES: Category[] = ["All", "Skincare", "Makeup", "Perfume", "Haircare"];

function displayPrice(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-IE", { style: "currency", currency }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

function displayDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("en-IE");
}

function matchesCategory(product: BeautyProduct, category: Category): boolean {
  if (category === "All") return true;
  const text = `${product.name} ${product.categories} ${(product.categoriesTags || []).join(" ")}`.toLowerCase();
  const synonyms: Record<Exclude<Category, "All">, string[]> = {
    Skincare: ["skincare", "skin care", "huidverzorging", "gezichtsreiniging", "hautpflege", "gesichtspflege", "soin du visage", "soins du visage", "soin de la peau", "face", "facial", "cream", "lotion", "serum", "cleanser", "sunscreen", "spf", "toner"],
    Makeup: ["makeup", "make-up", "make up", "cosmetic", "maquillage", "lipmake-up", "lipstick", "mascara", "foundation", "blush", "eyeshadow", "concealer", "gloss"],
    Perfume: ["perfume", "perfumes", "fragrance", "fragrances", "cologne", "scent", "parfum", "parfums", "eau de toilette", "eau de parfum", "herenparfum"],
    Haircare: ["haircare", "hair care", "hair-care", "cheveux", "capillaire", "haarverzorging", "haarpflege", "soins capillaires", "shampoo", "conditioner", "hairspray", "mousse", "scalp", "curl"],
  };
  return synonyms[category].some(term => text.includes(term));
}

function ProductPhoto({ uri }: { uri: string }) {
  const [failed, setFailed] = useState(false);
  if (!uri || failed) {
    return <View style={styles.imagePlaceholder}><Text style={styles.muted}>No image</Text></View>;
  }
  return <Image source={{ uri }} style={styles.productImage} resizeMode="contain" onError={() => setFailed(true)} />;
}

export default function HomeScreen({
  onOpenAssistant,
  favourites,
  onToggleFavourite,
}: {
  onOpenAssistant: () => void;
  favourites: FavouriteProduct[];
  onToggleFavourite: (product: FavouriteProduct) => void;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"prices" | "catalogue">("prices");
  const [query, setQuery] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<Exclude<Category, "All">[]>([]);
  const [priceItems, setPriceItems] = useState<PriceDiscoveryItem[]>([]);
  const [catalogueProducts, setCatalogueProducts] = useState<BeautyProduct[]>([]);
  const [priceLoading, setPriceLoading] = useState(true);
  const [catalogueLoading, setCatalogueLoading] = useState(false);
  const [priceError, setPriceError] = useState("");
  const [catalogueError, setCatalogueError] = useState("");
  const catalogueRequestGuard = useMemo(() => createLatestRequestGuard(), []);

  const loadPriceDiscovery = useCallback(async () => {
    setPriceLoading(true);
    setPriceError("");
    try {
      const items = await getPriceDiscoveryItems();
      const latestByBarcode = new Map<string, PriceDiscoveryItem>();
      for (const item of items) {
        if (item.product.id && !latestByBarcode.has(item.product.id)) latestByBarcode.set(item.product.id, item);
      }
      setPriceItems([...latestByBarcode.values()]);
    } catch {
      setPriceError("Irish price observations are unavailable right now. Please try again.");
      setPriceItems([]);
    } finally {
      setPriceLoading(false);
    }
  }, []);

  useEffect(() => {
    const task = setTimeout(() => { void loadPriceDiscovery(); }, 0);
    return () => clearTimeout(task);
  }, [loadPriceDiscovery]);

  async function loadCatalogue(searchTerm: string, categories: Exclude<Category, "All">[]) {
    const requestId = catalogueRequestGuard.next();
    setCatalogueLoading(true);
    setCatalogueError("");
    try {
      const groups = categories.length
        ? await Promise.all(categories.map(value => searchBeautyProducts(searchTerm, value.toLowerCase())))
        : [await searchBeautyProducts(searchTerm)];
      if (!catalogueRequestGuard.isCurrent(requestId)) return;
      const unique = new Map<string, BeautyProduct>();
      groups.flat().forEach(product => {
        if (product.id && product.name.trim()) unique.set(product.id, product);
      });
      setCatalogueProducts([...unique.values()]);
      if (searchTerm) void recordSearch(searchTerm, unique.size).catch(() => {});
    } catch {
      if (!catalogueRequestGuard.isCurrent(requestId)) return;
      setCatalogueProducts([]);
      setCatalogueError("Open Beauty Facts search is unavailable right now.");
    } finally {
      if (catalogueRequestGuard.isCurrent(requestId)) setCatalogueLoading(false);
    }
  }

  function runCatalogueSearch() {
    setMode("catalogue");
    void loadCatalogue(query.trim(), selectedCategories);
  }

  const visiblePriceItems = useMemo(
    () => priceItems.filter(item => selectedCategories.length === 0 || selectedCategories.some(value => matchesCategory(item.product, value))),
    [priceItems, selectedCategories],
  );

  function openProduct(product: BeautyProduct) {
    void recordProductView(product).catch(() => {});
    router.push({ pathname: "/product/[barcode]", params: { barcode: product.id } });
  }

  function toggleCategory(value: Category) {
    const nextCategories = value === "All"
      ? []
      : selectedCategories.includes(value)
        ? selectedCategories.filter(item => item !== value)
        : [...selectedCategories, value];
    setSelectedCategories(nextCategories);
    if (mode === "catalogue") void loadCatalogue(query.trim(), nextCategories);
  }

  const discoveryMode = mode === "prices";
  const visibleCatalogueProducts = catalogueProducts;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.brandRow}>
        <View style={styles.logoMark}><Text style={styles.logoSymbol}>✦</Text><Text style={styles.logoAi}>AI</Text></View>
        <View><Text style={styles.logo}>SalesFinder AI</Text><Text style={styles.subtitle}>Real Irish beauty price discovery</Text></View>
      </View>

      <Text style={styles.heading}>Beauty prices in Ireland</Text>
      <Text style={styles.intro}>Browse historical community-reported prices matched to real products by barcode and size.</Text>

      <View style={styles.modeRow}>
        <TouchableOpacity style={[styles.modeButton, discoveryMode && styles.modeButtonSelected]} onPress={() => setMode("prices")}>
          <Text style={[styles.modeText, discoveryMode && styles.modeTextSelected]}>Price observations</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.modeButton, !discoveryMode && styles.modeButtonSelected]} onPress={() => {
          setMode("catalogue");
          void loadCatalogue(query.trim(), selectedCategories);
        }}>
          <Text style={[styles.modeText, !discoveryMode && styles.modeTextSelected]}>Search products</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.searchRow}>
        <TextInput
          style={styles.search}
          placeholder="Search Open Beauty Facts products..."
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => { void runCatalogueSearch(); }}
          returnKeyType="search"
          accessibilityLabel="Search Open Beauty Facts products"
        />
        <TouchableOpacity style={styles.searchButton} onPress={() => { void runCatalogueSearch(); }} disabled={catalogueLoading}>
          <Text style={styles.searchButtonText}>Search</Text>
        </TouchableOpacity>
      </View>
      <Text style={styles.hint}>Search results may have no Irish price observation. No price is inferred from product data.</Text>

      <View style={styles.categoryRow}>
        {CATEGORIES.map(value => (
          <TouchableOpacity key={value} onPress={() => toggleCategory(value)} style={[styles.categoryChip, (value === "All" ? selectedCategories.length === 0 : selectedCategories.includes(value)) && styles.categoryChipSelected]}>
            <Text style={[styles.categoryText, (value === "All" ? selectedCategories.length === 0 : selectedCategories.includes(value)) && styles.categoryTextSelected]}>{value}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity style={styles.assistantLink} onPress={onOpenAssistant}>
        <Text style={styles.assistantLinkText}>Ask the AI Beauty Assistant ›</Text>
      </TouchableOpacity>

      {discoveryMode ? (
        <>
          <Text style={styles.section}>Products with Irish price observations</Text>
          <Text style={styles.historicalNotice}>Historical community-reported prices. Not live retailer offers or stock confirmation.</Text>
          {priceLoading ? <ActivityIndicator size="large" color="#65483F" style={styles.loader} /> : null}
          {!priceLoading && priceError ? <Text style={styles.empty}>{priceError}</Text> : null}
          {!priceLoading && !priceError && visiblePriceItems.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.empty}>{selectedCategories.length
                ? "No products in this category have an Irish price observation yet."
                : "No products with Irish price observations were found."}</Text>
              <TouchableOpacity style={styles.browseButton} onPress={() => {
                setMode("catalogue");
                void loadCatalogue(query.trim(), selectedCategories);
              }}>
                <Text style={styles.browseButtonText}>Browse the full product catalogue</Text>
              </TouchableOpacity>
            </View>
          ) : null}
          {!priceLoading && !priceError && visiblePriceItems.map(({ product, observation }) => {
            const isFavourite = favourites.some(item => !("price" in item) && item.id === product.id);
            return (
              <View key={observation.id} style={styles.card}>
                <TouchableOpacity style={styles.cardMain} onPress={() => openProduct(product)} accessibilityRole="button" accessibilityLabel={`View ${product.name} price observations`}>
                  <ProductPhoto uri={product.image} />
                  <View style={styles.productInfo}>
                    <Text style={styles.brand}>{product.brand}</Text>
                    <Text style={styles.productName}>{product.name}</Text>
                    <Text style={styles.meta}>Size: {product.quantity}</Text>
                    <Text style={styles.price}>{displayPrice(observation.price, observation.currency)} ({observation.currency})</Text>
                    <Text style={styles.meta}>{observation.location.name || observation.location.city || "Location not provided"}, Ireland</Text>
                    <Text style={styles.meta}>Observed {displayDate(observation.date)}</Text>
                  </View>
                </TouchableOpacity>
                <TouchableOpacity style={styles.favouriteButton} onPress={() => onToggleFavourite(product)} accessibilityRole="button" accessibilityLabel={isFavourite ? `Remove ${product.name} from favourites` : `Add ${product.name} to favourites`}>
                  <Text style={styles.favouriteText}>{isFavourite ? "♥" : "♡"}</Text>
                </TouchableOpacity>
              </View>
            );
          })}
          <Text style={styles.attribution}>Price observations from Open Prices; product information from Open Beauty Facts. Open Prices data is licensed under ODbL 1.0.</Text>
        </>
      ) : (
        <>
          <Text style={styles.section}>Open Beauty Facts results</Text>
          <Text style={styles.historicalNotice}>Product information only. Prices appear only when matching Irish Open Prices observations exist.</Text>
          {catalogueLoading ? <ActivityIndicator size="large" color="#65483F" style={styles.loader} /> : null}
          {!catalogueLoading && catalogueError ? <Text style={styles.empty}>{catalogueError}</Text> : null}
          {!catalogueLoading && !catalogueError && visibleCatalogueProducts.length === 0 ? <Text style={styles.empty}>No products found for this search or category.</Text> : null}
          {!catalogueLoading && visibleCatalogueProducts.map(product => (
            <TouchableOpacity key={product.id} style={styles.card} onPress={() => openProduct(product)} accessibilityRole="button">
              <ProductPhoto uri={product.image} />
              <View style={styles.productInfo}>
                <Text style={styles.brand}>{product.brand || "Brand not listed"}</Text>
                <Text style={styles.productName}>{product.name}</Text>
                {product.quantity ? <Text style={styles.meta}>Size: {product.quantity}</Text> : null}
                <Text style={styles.detailsLink}>View product and price observations</Text>
              </View>
            </TouchableOpacity>
          ))}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FAF8F5" },
  content: { padding: 22, paddingBottom: 36 },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 16 },
  logoMark: { width: 44, height: 44, borderRadius: 14, backgroundColor: "#E8D7D2", alignItems: "center", justifyContent: "center", position: "relative" },
  logoSymbol: { color: "#65483F", fontSize: 27, lineHeight: 31 },
  logoAi: { position: "absolute", right: 3, bottom: 3, color: "#8B5E83", fontSize: 9, fontWeight: "bold", backgroundColor: "#FFF9FC", borderRadius: 5, paddingHorizontal: 3 },
  logo: { fontSize: 24, fontWeight: "bold", color: "#65483F" },
  subtitle: { color: "#8D817A", marginTop: 2, fontSize: 12 },
  heading: { fontSize: 27, fontWeight: "bold", color: "#493B36", marginTop: 26 },
  intro: { color: "#837873", marginTop: 7, lineHeight: 21 },
  modeRow: { flexDirection: "row", backgroundColor: "#F1E9E4", padding: 4, borderRadius: 14, marginTop: 18 },
  modeButton: { flex: 1, alignItems: "center", paddingVertical: 11, borderRadius: 11 },
  modeButtonSelected: { backgroundColor: "#65483F" },
  modeText: { color: "#65483F", fontWeight: "600", fontSize: 13 },
  modeTextSelected: { color: "white" },
  searchRow: { flexDirection: "row", gap: 9, marginTop: 16 },
  search: { flex: 1, minWidth: 0, backgroundColor: "white", borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13, borderWidth: 1, borderColor: "#E8DED7", fontSize: 14, color: "#493B36" },
  searchButton: { backgroundColor: "#65483F", justifyContent: "center", paddingHorizontal: 15, borderRadius: 14 },
  searchButtonText: { color: "white", fontWeight: "bold" },
  hint: { color: "#837873", fontSize: 11, lineHeight: 16, marginTop: 6 },
  categoryRow: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginTop: 14 },
  categoryChip: { backgroundColor: "#F1E7E1", borderRadius: 18, paddingHorizontal: 11, paddingVertical: 8, borderWidth: 1, borderColor: "#E5D6CE" },
  categoryChipSelected: { backgroundColor: "#E8D7D2", borderColor: "#65483F" },
  categoryText: { color: "#65483F", fontSize: 12, fontWeight: "600" },
  categoryTextSelected: { fontWeight: "bold" },
  assistantLink: { alignSelf: "flex-start", marginTop: 14, paddingVertical: 5 },
  assistantLinkText: { color: "#65483F", fontWeight: "bold", fontSize: 13 },
  section: { fontSize: 20, fontWeight: "bold", color: "#493B36", marginTop: 24 },
  historicalNotice: { color: "#765D70", fontSize: 12, lineHeight: 18, marginTop: 5, marginBottom: 10 },
  loader: { marginTop: 22 },
  empty: { color: "#837873", backgroundColor: "white", borderRadius: 12, padding: 15, marginTop: 10, lineHeight: 21 },
  emptyCard: { backgroundColor: "white", borderRadius: 12, marginTop: 10, paddingBottom: 13 },
  browseButton: { alignSelf: "flex-start", marginHorizontal: 15, marginTop: 4, paddingVertical: 8 },
  browseButtonText: { color: "#65483F", fontWeight: "bold", fontSize: 13 },
  card: { backgroundColor: "white", padding: 12, borderRadius: 15, marginTop: 11, borderWidth: 1, borderColor: "#EEE5DE", flexDirection: "row", alignItems: "flex-start", gap: 11 },
  cardMain: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "flex-start", gap: 11 },
  productImage: { width: 78, height: 92, borderRadius: 10, backgroundColor: "#F7F1ED" },
  imagePlaceholder: { width: 78, height: 92, borderRadius: 10, backgroundColor: "#F1E9E4", justifyContent: "center", alignItems: "center" },
  productInfo: { flex: 1, minWidth: 0 },
  brand: { color: "#A17C70", fontWeight: "bold", fontSize: 12 },
  productName: { color: "#493B36", fontWeight: "bold", fontSize: 16, marginTop: 4 },
  price: { color: "#65483F", fontWeight: "bold", fontSize: 18, marginTop: 7 },
  meta: { color: "#837873", fontSize: 12, lineHeight: 17, marginTop: 4 },
  muted: { color: "#837873", fontSize: 11 },
  favouriteButton: { paddingHorizontal: 5, paddingVertical: 1 },
  favouriteText: { color: "#8B5E83", fontSize: 23 },
  detailsLink: { color: "#65483F", fontSize: 12, fontWeight: "bold", marginTop: 8 },
  attribution: { color: "#837873", fontSize: 11, lineHeight: 17, textAlign: "center", marginTop: 20 },
});
