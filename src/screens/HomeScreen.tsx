import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "expo-router";
import {
  ActivityIndicator,
  FlatList,
  Image,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { BeautyProduct, FavouriteProduct } from "../types/Product";
import { recordSearch, searchBeautyProductPage } from "../services/api";
import { createLatestRequestGuard } from "../services/catalogueSearchCoordinator";

type Category = "All" | "Skincare" | "Makeup" | "Perfume" | "Haircare";
const CATEGORIES: Category[] = ["All", "Skincare", "Makeup", "Perfume", "Haircare"];

const FEATURED_BARCODE = "3337875917872";
// Exact 150 ml product photo supplied by Open Beauty Facts contributors.
const FEATURED_IMAGE_URL = "https://images.openbeautyfacts.org/images/products/333/787/591/7872/front_en.8.400.jpg";

function ProductPhoto({ uri, featured = false }: { uri: string; featured?: boolean }) {
  const [failed, setFailed] = useState(false);
  const [usingFeaturedFallback, setUsingFeaturedFallback] = useState(featured && !uri);

  useEffect(() => {
    setFailed(false);
    setUsingFeaturedFallback(featured && !uri);
  }, [uri, featured]);

  const imageUri = usingFeaturedFallback ? FEATURED_IMAGE_URL : uri;
  if (!imageUri || failed) {
    return (
      <View style={[styles.imagePlaceholder, featured && styles.featuredImagePlaceholder]}>
        <Text style={styles.muted}>No image</Text>
      </View>
    );
  }
  return (
    <Image
      source={{ uri: imageUri }}
      style={[styles.productImage, featured && styles.featuredProductImage]}
      resizeMode="contain"
      onError={() => {
        if (featured && !usingFeaturedFallback) {
          setUsingFeaturedFallback(true);
        } else {
          setFailed(true);
        }
      }}
    />
  );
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
  const [featuredProduct, setFeaturedProduct] = useState<BeautyProduct | null>(null);
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<Category>("All");
  const [activeSearch, setActiveSearch] = useState({ query: "", category: "All" as Category });
  const [products, setProducts] = useState<BeautyProduct[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const requestGuard = useMemo(() => createLatestRequestGuard(), []);
  const activeRequestId = useRef(0);
  const loadingMoreRef = useRef(false);

  const loadFirstPage = useCallback(async (searchTerm: string, category: Category) => {
    const requestId = requestGuard.next();
    activeRequestId.current = requestId;
    setActiveSearch({ query: searchTerm, category });
    setProducts([]);
    setPage(0);
    setHasMore(false);
    setError("");
    setLoading(true);
    setLoadingMore(false);
    loadingMoreRef.current = false;
    try {
      const result = await searchBeautyProductPage(searchTerm, category === "All" ? undefined : category.toLowerCase(), 1);
      if (!requestGuard.isCurrent(requestId)) return;
      const unique = [...new Map(result.products.filter(product => product.id && product.name.trim()).map(product => [product.id, product])).values()];
      setProducts(unique);
      setPage(result.page);
      setHasMore(result.hasMore);
      if (searchTerm) void recordSearch(searchTerm, unique.length).catch(() => undefined);
    } catch (loadError) {
      if (!requestGuard.isCurrent(requestId)) return;
      setError(loadError instanceof Error ? loadError.message : "Open Beauty Facts search is unavailable right now.");
    } finally {
      if (requestGuard.isCurrent(requestId)) setLoading(false);
    }
  }, [requestGuard]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) return loadFirstPage("", "All");
      return undefined;
    });
    return () => { active = false; };
  }, [loadFirstPage]);

  useEffect(() => {
    let active = true;

    void searchBeautyProductPage(FEATURED_BARCODE, undefined, 1)
      .then(result => {
        if (!active) return;
        const exactMatch = result.products.find(product => product.id === FEATURED_BARCODE);
        setFeaturedProduct(exactMatch ?? null);
      })
      .catch(() => {
        // Keep the featured card usable even when the catalogue image lookup fails.
      });

    return () => {
      active = false;
    };
  }, []);

  async function loadMore() {
    if (loading || loadingMoreRef.current || !hasMore || !page) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    const requestId = activeRequestId.current;
    const nextPage = page + 1;
    try {
      const result = await searchBeautyProductPage(
        activeSearch.query,
        activeSearch.category === "All" ? undefined : activeSearch.category.toLowerCase(),
        nextPage
      );
      if (!requestGuard.isCurrent(requestId)) return;
      setProducts(previous => [...new Map([...previous, ...result.products].filter(product => product.id && product.name.trim()).map(product => [product.id, product])).values()]);
      setPage(result.page);
      setHasMore(result.hasMore);
    } catch (loadError) {
      if (requestGuard.isCurrent(requestId)) setError(loadError instanceof Error ? loadError.message : "Could not load more products.");
    } finally {
      loadingMoreRef.current = false;
      if (requestGuard.isCurrent(requestId)) setLoadingMore(false);
    }
  }

  function runSearch() {
    void loadFirstPage(query.trim(), selectedCategory);
  }

  function chooseCategory(category: Category) {
    setSelectedCategory(category);
    void loadFirstPage(query.trim(), category);
  }

  function openProduct(product: BeautyProduct) {
    router.push({ pathname: "/product/[barcode]", params: { barcode: product.id } });
  }

  function openFeaturedProduct() {
    router.push({ pathname: "/product/[barcode]", params: { barcode: FEATURED_BARCODE } });
  }

  const header = (
    <View>
      <View style={styles.brandRow}>
        <View style={styles.logoMark}><Text style={styles.logoMarkText}>SF</Text></View>
        <View style={styles.brandText}><Text style={styles.logo}>SalesFinder AI</Text><Text style={styles.subtitle}>Beauty products and Irish retailer prices</Text></View>
        <TouchableOpacity style={styles.favouritesButton} onPress={() => router.navigate("/favourites")} accessibilityRole="button" accessibilityLabel={`Open favourites, ${favourites.length} saved`}>
          <Text style={styles.favouritesIcon}>♥</Text>
          <Text style={styles.favouritesLabel}>Favourites{favourites.length ? ` (${favourites.length})` : ""}</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={styles.featuredCard}
        onPress={openFeaturedProduct}
        accessibilityRole="button"
        accessibilityLabel="Open La Roche-Posay Anthelios UVMUNE 400 product details and retailer price comparison"
      >
        <View style={styles.featuredTopLine}>
          <Text style={styles.featuredLabel}>FEATURED PRICE COMPARISON</Text>
          <Text style={styles.featuredBadge}>2 retailers</Text>
        </View>

        <View style={styles.featuredProductRow}>
          <ProductPhoto uri={featuredProduct?.image ?? ""} featured />
          <View style={styles.featuredInfo}>
            <Text style={styles.featuredBrandName}>LA ROCHE-POSAY</Text>
            <Text style={styles.featuredName}>Anthelios UVMUNE 400</Text>
            <Text style={styles.featuredMeta}>Face & Body Hydrating Milk</Text>
            <Text style={styles.featuredMeta}>150 ml · Barcode {FEATURED_BARCODE}</Text>
          </View>
        </View>

        <View style={styles.featuredPriceRow}>
          <View style={styles.featuredPriceItem}>
            <Text style={styles.featuredRetailer}>Roches Pharmacy</Text>
            <Text style={styles.featuredPrice}>€24.99</Text>
            <Text style={styles.featuredLowest}>Lowest recorded</Text>
          </View>
          <View style={styles.featuredPriceItem}>
            <Text style={styles.featuredRetailer}>CH Tralee</Text>
            <Text style={styles.featuredPrice}>€25.00</Text>
            <Text style={styles.featuredDifference}>€0.01 more</Text>
          </View>
        </View>

        <Text style={styles.featuredPriceNote}>
          Manually checked on 26 Dec 2026. These are recorded observations, not live prices; retailers may have changed them.
        </Text>
        <Text style={styles.featuredPhotoCredit}>Product photo: Open Beauty Facts contributors (CC BY-SA).</Text>
        <Text style={styles.featuredLink}>View full product details and comparison ›</Text>
      </TouchableOpacity>

      <Text style={styles.heading}>Find your beauty product</Text>
      <Text style={styles.intro}>Search the Open Beauty Facts catalogue. Product details stay available even when no price observations exist.</Text>

      <View style={styles.searchRow}>
        <TextInput
          style={styles.search}
          placeholder="Search products, brands or ingredients"
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={runSearch}
          returnKeyType="search"
          accessibilityLabel="Search beauty products"
        />
        <TouchableOpacity style={styles.searchButton} onPress={runSearch} disabled={loading} accessibilityRole="button">
          <Text style={styles.searchButtonText}>Search</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.categoryRow}>
        {CATEGORIES.map(category => (
          <TouchableOpacity key={category} onPress={() => chooseCategory(category)} style={[styles.categoryChip, selectedCategory === category && styles.categoryChipSelected]} accessibilityRole="button" accessibilityState={{ selected: selectedCategory === category }}>
            <Text style={[styles.categoryText, selectedCategory === category && styles.categoryTextSelected]}>{category}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity style={styles.assistantCard} onPress={onOpenAssistant} accessibilityRole="button">
        <View style={styles.assistantMark}><Text style={styles.assistantMarkText}>AI</Text></View>
        <View style={styles.assistantCopy}>
          <Text style={styles.assistantTitle}>Ask the AI Beauty Assistant</Text>
          <Text style={styles.assistantHint}>Skincare, makeup, perfume and haircare</Text>
        </View>
        <Text style={styles.assistantArrow}>›</Text>
      </TouchableOpacity>

      <View style={styles.resultsHeading}>
        <Text style={styles.section}>{activeSearch.query ? "Search results" : `${activeSearch.category} products`}</Text>
        {!loading && !error ? <Text style={styles.resultCount}>{products.length} products</Text> : null}
      </View>
    </View>
  );

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={styles.content}
      data={products}
      keyExtractor={product => product.id}
      ListHeaderComponent={header}
      renderItem={({ item: product }) => {
        const isFavourite = favourites.some(item => !("price" in item) && item.id === product.id);
        return (
          <View style={styles.card}>
            <TouchableOpacity style={styles.cardMain} onPress={() => openProduct(product)} accessibilityRole="button" accessibilityLabel={`Open ${product.brand} ${product.name} details`}>
              <ProductPhoto uri={product.image} />
              <View style={styles.productInfo}>
                <Text style={styles.brandName} numberOfLines={1}>{product.brand || "Brand not listed"}</Text>
                <Text style={styles.productName} numberOfLines={3}>{product.name}</Text>
                <Text style={styles.meta}>{product.quantity ? `Size: ${product.quantity}` : "Size not listed"}</Text>
                <Text style={styles.detailsLink}>Compare retailer prices ›</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity style={styles.favouriteToggle} onPress={() => onToggleFavourite(product)} accessibilityRole="button" accessibilityLabel={isFavourite ? `Remove ${product.name} from favourites` : `Add ${product.name} to favourites`}>
              <Text style={styles.favouriteHeart}>{isFavourite ? "♥" : "♡"}</Text>
            </TouchableOpacity>
          </View>
        );
      }}
      ListEmptyComponent={loading ? (
        <View style={styles.emptyState}><ActivityIndicator size="large" color="#65483F" /><Text style={styles.emptyText}>Finding beauty products…</Text></View>
      ) : error ? (
        <View style={styles.emptyState}><Text style={styles.emptyText}>{error}</Text><TouchableOpacity onPress={runSearch} style={styles.retryButton}><Text style={styles.retryText}>Try again</Text></TouchableOpacity></View>
      ) : (
        <View style={styles.emptyState}><Text style={styles.emptyText}>No products found. Try another search or category.</Text></View>
      )}
      ListFooterComponent={<View>
        {error && products.length > 0 ? (
          <><Text style={styles.loadMoreError}>{error}</Text><TouchableOpacity onPress={loadMore} style={styles.retryButton}><Text style={styles.retryText}>Retry</Text></TouchableOpacity></>
        ) : loadingMore ? (
          <ActivityIndicator size="small" color="#65483F" style={styles.footerLoader} />
        ) : hasMore ? (
          <TouchableOpacity onPress={loadMore} style={styles.loadMoreButton}><Text style={styles.loadMoreText}>Load more products</Text></TouchableOpacity>
        ) : products.length > 0 ? (
          <Text style={styles.catalogueAttribution}>Product information from Open Beauty Facts.</Text>
        ) : null}
      </View>}
      initialNumToRender={8}
      maxToRenderPerBatch={8}
      windowSize={7}
      keyboardShouldPersistTaps="handled"
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FAF8F5" },
  content: { paddingHorizontal: 18, paddingTop: 16, paddingBottom: 34 },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  logoMark: { width: 43, height: 43, borderRadius: 14, backgroundColor: "#65483F", alignItems: "center", justifyContent: "center" },
  logoMarkText: { color: "white", fontWeight: "800", fontSize: 13, letterSpacing: 0.4 },
  brandText: { flex: 1, minWidth: 0 },
  featuredCard: { backgroundColor: "white", marginTop: 17, padding: 14, borderRadius: 18, borderWidth: 1, borderColor: "#E6D8D0" },
  featuredTopLine: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  featuredLabel: { color: "#8B5E83", fontSize: 10, fontWeight: "800", letterSpacing: 0.7 },
  featuredBadge: { color: "#65483F", backgroundColor: "#F5E8F0", borderRadius: 12, paddingHorizontal: 9, paddingVertical: 5, fontSize: 10, fontWeight: "700" },
  featuredProductRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  featuredProductImage: { width: 88, height: 104, borderRadius: 12, backgroundColor: "#F7F1ED" },
  featuredImagePlaceholder: { width: 88, height: 104 },
  featuredInfo: { flex: 1, minWidth: 0 },
  featuredBrandName: { color: "#A17C70", fontWeight: "800", fontSize: 10, letterSpacing: 0.4 },
  featuredName: { color: "#493B36", fontWeight: "800", fontSize: 17, lineHeight: 22, marginTop: 4 },
  featuredMeta: { color: "#837873", fontSize: 11, lineHeight: 16, marginTop: 4 },
  featuredPriceRow: { flexDirection: "row", gap: 9, marginTop: 14 },
  featuredPriceItem: { flex: 1, minWidth: 0, backgroundColor: "#FAF8F5", borderRadius: 12, borderWidth: 1, borderColor: "#EEE5DE", padding: 10 },
  featuredRetailer: { color: "#65483F", fontSize: 10, fontWeight: "700" },
  featuredPrice: { color: "#493B36", fontSize: 21, fontWeight: "800", marginTop: 5 },
  featuredLowest: { color: "#4D765E", fontSize: 9, fontWeight: "700", marginTop: 4 },
  featuredDifference: { color: "#837873", fontSize: 9, marginTop: 4 },
  featuredPriceNote: { color: "#837873", fontSize: 10, lineHeight: 15, marginTop: 10 },
  featuredPhotoCredit: { color: "#A19791", fontSize: 9, lineHeight: 13, marginTop: 4 },
  featuredLink: { color: "#65483F", fontSize: 12, fontWeight: "800", marginTop: 11 },
  logo: { fontSize: 21, fontWeight: "800", color: "#65483F" },
  subtitle: { color: "#8D817A", marginTop: 2, fontSize: 11 },
  favouritesButton: { alignItems: "center", paddingHorizontal: 3, minWidth: 65 },
  favouritesIcon: { color: "#8B5E83", fontSize: 19, lineHeight: 21 },
  favouritesLabel: { color: "#65483F", fontSize: 10, fontWeight: "700", marginTop: 2 },
  heading: { fontSize: 27, fontWeight: "800", color: "#493B36", marginTop: 24 },
  intro: { color: "#837873", marginTop: 6, lineHeight: 19, fontSize: 13 },
  searchRow: { flexDirection: "row", gap: 8, marginTop: 15 },
  search: { flex: 1, minWidth: 0, backgroundColor: "white", borderRadius: 14, paddingHorizontal: 13, paddingVertical: 12, borderWidth: 1, borderColor: "#E8DED7", fontSize: 14, color: "#493B36" },
  searchButton: { backgroundColor: "#65483F", justifyContent: "center", paddingHorizontal: 14, borderRadius: 14 },
  searchButtonText: { color: "white", fontWeight: "bold", fontSize: 13 },
  categoryRow: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginTop: 12 },
  categoryChip: { backgroundColor: "#F1E7E1", borderRadius: 18, paddingHorizontal: 11, paddingVertical: 8, borderWidth: 1, borderColor: "#E5D6CE" },
  categoryChipSelected: { backgroundColor: "#65483F", borderColor: "#65483F" },
  categoryText: { color: "#65483F", fontSize: 12, fontWeight: "600" },
  categoryTextSelected: { color: "white", fontWeight: "700" },
  assistantCard: { flexDirection: "row", alignItems: "center", gap: 10, padding: 11, borderRadius: 14, backgroundColor: "#F5E8F0", marginTop: 13 },
  assistantMark: { width: 32, height: 32, borderRadius: 10, backgroundColor: "#8B5E83", alignItems: "center", justifyContent: "center" },
  assistantMarkText: { color: "white", fontSize: 11, fontWeight: "800" },
  assistantCopy: { flex: 1 },
  assistantTitle: { color: "#56384E", fontSize: 13, fontWeight: "700" },
  assistantHint: { color: "#765D70", fontSize: 11, marginTop: 2 },
  assistantArrow: { color: "#65483F", fontSize: 22, paddingHorizontal: 4 },
  resultsHeading: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginTop: 20 },
  section: { fontSize: 19, fontWeight: "800", color: "#493B36" },
  resultCount: { color: "#837873", fontSize: 11 },
  card: { backgroundColor: "white", padding: 11, borderRadius: 15, marginTop: 10, borderWidth: 1, borderColor: "#EEE5DE", flexDirection: "row", alignItems: "flex-start", gap: 9 },
  cardMain: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "flex-start", gap: 11 },
  productImage: { width: 76, height: 88, borderRadius: 10, backgroundColor: "#F7F1ED" },
  imagePlaceholder: { width: 76, height: 88, borderRadius: 10, backgroundColor: "#F1E9E4", justifyContent: "center", alignItems: "center" },
  productInfo: { flex: 1, minWidth: 0 },
  brandName: { color: "#A17C70", fontWeight: "700", fontSize: 11 },
  productName: { color: "#493B36", fontWeight: "700", fontSize: 15, marginTop: 3 },
  meta: { color: "#837873", fontSize: 11, lineHeight: 16, marginTop: 5 },
  muted: { color: "#837873", fontSize: 10, textAlign: "center" },
  detailsLink: { color: "#65483F", fontSize: 11, fontWeight: "700", marginTop: 7 },
  favouriteToggle: { paddingHorizontal: 4, paddingVertical: 0 },
  favouriteHeart: { color: "#8B5E83", fontSize: 22, lineHeight: 25 },
  emptyState: { alignItems: "center", gap: 9, paddingHorizontal: 16, paddingVertical: 26, backgroundColor: "white", borderRadius: 14, marginTop: 10 },
  emptyText: { color: "#837873", textAlign: "center", lineHeight: 20 },
  retryButton: { alignSelf: "center", paddingHorizontal: 12, paddingVertical: 8 },
  retryText: { color: "#65483F", fontWeight: "700" },
  loadMoreButton: { alignSelf: "center", marginTop: 15, borderColor: "#DCCBC2", borderWidth: 1, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10 },
  loadMoreText: { color: "#65483F", fontWeight: "700", fontSize: 13 },
  footerLoader: { marginVertical: 18 },
  loadMoreError: { color: "#A03737", fontSize: 12, textAlign: "center", marginTop: 12 },
  catalogueAttribution: { color: "#837873", fontSize: 10, textAlign: "center", marginTop: 18 },
});
