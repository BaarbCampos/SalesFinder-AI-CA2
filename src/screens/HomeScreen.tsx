import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Modal
} from "react-native";

import { products } from "../data/products";
import { Product, ProductCategory } from "../types/Product";
import { searchBeautyProducts, getBeautyProductByBarcode, BeautyProduct, recordSearch, recordProductView, getHistory } from "../services/api";

interface HomeScreenProps {
  onOpenAssistant: () => void;
  favourites: Product[];
  onToggleFavourite: (product: Product) => void;
  onGoHome?: () => void;
}

function ProductPhoto({ uri, large = false, featured = false, loading = false }: { uri: string; large?: boolean; featured?: boolean; loading?: boolean }) {
  const [imageFailed, setImageFailed] = useState(false);

  if (!uri || imageFailed) {
    return (
      <View style={large ? styles.detailImagePlaceholder : featured ? styles.featuredImagePlaceholder : styles.imagePlaceholder}>
        {loading && !imageFailed
          ? <ActivityIndicator size="small" color="#8B5E83" />
          : <Text style={styles.placeholderText}>No image available</Text>}
      </View>
    );
  }

  return (
    <Image
      source={{ uri }}
      style={large ? styles.detailImage : featured ? styles.featuredImage : styles.productImage}
      resizeMode="contain"
      onError={() => setImageFailed(true)}
    />
  );
}

export default function HomeScreen({ onOpenAssistant, favourites, onToggleFavourite }: HomeScreenProps) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<ProductCategory | "All">("All");
  const [priceRange, setPriceRange] = useState<"all" | "under15" | "15to50" | "over50">("all");
  const [sortBy, setSortBy] = useState<"rating" | "priceLow" | "priceHigh">("rating");
  const [showFilters, setShowFilters] = useState(false);
  const [apiProducts, setApiProducts] = useState<BeautyProduct[]>([]);
  const [selectedProduct, setSelectedProduct] = useState<BeautyProduct | null>(null);
  const [selectedFeaturedProduct, setSelectedFeaturedProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [recentSearches, setRecentSearches] = useState<BeautyProduct[]>([]);
  const [featuredImages, setFeaturedImages] = useState<Record<string, string | null>>({});

  useEffect(() => {
    let active = true;
    Promise.all(products.map(async product => {
      if (product.image) return [product.id, product.image] as const;
      if (!product.barcode) return [product.id, null] as const;
      try {
        const record = await getBeautyProductByBarcode(product.barcode);
        return [product.id, record?.image || null] as const;
      } catch {
        return [product.id, null] as const;
      }
    })).then(entries => {
      if (active) setFeaturedImages(Object.fromEntries(entries));
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    getHistory()
      .then(entries => {
        const searches = entries
          .filter(e => e.type === "view" && e.product)
          .map(e => e.product!)
          .filter((p, i, arr) => arr.findIndex(x => x.id === p.id) === i)
          .slice(0, 5);
        setRecentSearches(searches as any);
      })
      .catch(() => {});
  }, []);

  const activeFilterCount = [
    category !== "All",
    priceRange !== "all",
    sortBy !== "rating"
  ].filter(Boolean).length;

  async function handleSearch(queryOverride?: string) {
    const query = (queryOverride ?? search).trim();
    if (!query) {
      setApiProducts([]);
      setError("");
      return;
    }
    try {
      setLoading(true);
      setError("");
      setSelectedProduct(null);
      setSelectedFeaturedProduct(null);
      if (queryOverride) setSearch(queryOverride);
      const results = await searchBeautyProducts(query);

    console.log(
      "ONLINE PRODUCT IMAGES:",
      results.map(p => ({
      name: p.name,
      image: p.image
    }))
);

  setApiProducts(results);
      void recordSearch(query, results.length).catch((historyError) =>
        console.warn("Could not save search history:", historyError)
      );
    } catch {
      setError("Unable to search products. Please try again.");
      setApiProducts([]);
    } finally {
      setLoading(false);
    }
  }

  const filteredProducts = products
    .filter((product) => {
      const matchesSearch = `${product.name} ${product.brand}`
        .toLowerCase()
        .includes(search.toLowerCase());
      const matchesCategory = category === "All" || product.category === category;
      const matchesPrice =
        priceRange === "all" ||
        (priceRange === "under15" && product.price < 15) ||
        (priceRange === "15to50" && product.price >= 15 && product.price <= 50) ||
        (priceRange === "over50" && product.price > 50);
      return matchesSearch && matchesCategory && matchesPrice;
    })
    .sort((a, b) =>
      sortBy === "priceLow" ? a.price - b.price :
      sortBy === "priceHigh" ? b.price - a.price :
      b.rating - a.rating
    );

  function openFeaturedProduct(product: Product) {
    setSelectedFeaturedProduct(product);
    void recordProductView({
      id: product.id,
      name: product.name,
      brand: product.brand,
      categories: product.category,
      ingredients: "",
      image: product.image || featuredImages[product.id] || "",
      quantity: "",
      countries: "",
    }).catch(historyError => console.warn("Could not save product view:", historyError));
  }

  function toggleFeaturedFavourite(product: Product) {
    onToggleFavourite({
      ...product,
      image: product.image || featuredImages[product.id] || undefined,
    });
  }

  const recentlyViewedSection = recentSearches.length > 0 ? (
    <View style={styles.recentSearches}>
      <Text style={styles.section}>Recently Viewed</Text>
      {recentSearches.map((p) => (
        <TouchableOpacity key={p.id} style={styles.productCard} onPress={() => {
          setSelectedFeaturedProduct(null);
          setSelectedProduct(p);
        }}>
          <ProductPhoto uri={p.image} />
          <View style={styles.productInfo}>
            <Text style={styles.brand}>{p.brand}</Text>
            <Text style={styles.productName}>{p.name}</Text>
            {p.categories !== "" && <Text style={styles.description}>{p.categories}</Text>}
            <Text style={styles.viewDetails}>View details</Text>
          </View>
        </TouchableOpacity>
      ))}
    </View>
  ) : null;

  if (selectedFeaturedProduct) {
    const product = selectedFeaturedProduct;
    return (
      <ScrollView key={`featured-${product.id}`} style={styles.container}>
        <TouchableOpacity style={styles.backButton} onPress={() => setSelectedFeaturedProduct(null)} accessibilityRole="button">
          <Text style={styles.backArrow}>←</Text>
          <Text style={styles.backText}>Back to Featured Products</Text>
        </TouchableOpacity>
        <ProductPhoto uri={product.image || featuredImages[product.id] || ""} large loading={!product.image && featuredImages[product.id] === undefined} />
        <Text style={styles.detailBrand}>{product.brand}</Text>
        <Text style={styles.detailName}>{product.name}</Text>
        <Text style={styles.detailText}>Category: {product.category}</Text>
        <Text style={styles.detailSection}>Description</Text>
        <Text style={styles.detailText}>{product.description}</Text>
        <View style={styles.featuredDetailMeta}>
          <Text style={styles.price}>€{product.price.toFixed(2)}</Text>
          <Text style={styles.rating}>★ {product.rating}</Text>
        </View>
        <TouchableOpacity style={styles.detailFavourite} onPress={() => toggleFeaturedFavourite(product)} accessibilityRole="button">
          <Text style={styles.detailFavouriteText}>
            {favourites.some(item => item.id === product.id) ? "♥ Remove from favourites" : "♡ Add to favourites"}
          </Text>
        </TouchableOpacity>
        <Text style={styles.attribution}>Demo catalogue information; product image from Open Beauty Facts.</Text>
        {recentlyViewedSection}
      </ScrollView>
    );
  }

  if (selectedProduct) {
    return (
      <ScrollView key={`product-${selectedProduct.id}`} style={styles.container}>
        <TouchableOpacity style={styles.backButton} onPress={() => setSelectedProduct(null)} accessibilityRole="button">
          <Text style={styles.backArrow}>←</Text>
          <Text style={styles.backText}>Back to Search Results</Text>
        </TouchableOpacity>
        <ProductPhoto uri={selectedProduct.image} large />
        <Text style={styles.detailBrand}>{selectedProduct.brand}</Text>
        <Text style={styles.detailName}>{selectedProduct.name}</Text>
        <Text style={styles.detailText}>Price: Not listed by Open Beauty Facts.</Text>
        <Text style={styles.detailText}>Rating: Not available in this product record.</Text>
        {selectedProduct.categories !== "" && (
          <Text style={styles.detailText}>Category: {selectedProduct.categories}</Text>
        )}
        {selectedProduct.quantity !== "" && (
          <Text style={styles.detailText}>Quantity: {selectedProduct.quantity}</Text>
        )}
        {selectedProduct.countries !== "" && (
          <Text style={styles.detailText}>Countries: {selectedProduct.countries}</Text>
        )}
        <Text style={styles.detailSection}>Ingredients</Text>
        <Text style={styles.detailText}>
          {selectedProduct.ingredients || "No ingredient information available."}
        </Text>
        <Text style={styles.attribution}>
          Product information provided by Open Beauty Facts.
        </Text>
        {recentlyViewedSection}
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.brandRow}>
        <View style={styles.logoMark} accessibilityLabel="SalesFinder AI logo">
          <Text style={styles.logoSymbol}>✦</Text>
          <Text style={styles.logoAi}>AI</Text>
        </View>
        <View>
          <Text style={styles.logo}>SalesFinder AI</Text>
          <Text style={styles.subtitle}>Beauty discovery, made personal</Text>
        </View>
      </View>
      <Text style={styles.heading}>Discover your beauty essentials</Text>
      <Text style={styles.description}>Find products that match your style, needs and budget.</Text>

      <View style={styles.searchRow}>
        <TextInput
          style={styles.search}
          placeholder="Search CeraVe, moisturiser, perfume..."
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={() => { void handleSearch(); }}
          returnKeyType="search"
        />
        <TouchableOpacity style={styles.filterButton} onPress={() => setShowFilters(true)}>
          <Text style={styles.filterButtonText}>
            {activeFilterCount > 0 ? `Filters (${activeFilterCount})` : "Filters"}
          </Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.searchButton} onPress={() => { void handleSearch(); }} disabled={loading}>
        <Text style={styles.searchButtonText}>{loading ? "Searching..." : "Search Products"}</Text>
      </TouchableOpacity>

      <View style={styles.categoryShortcuts}>
        <Text style={styles.shortcutLabel}>Explore a category</Text>
        <View style={styles.shortcutRow}>
          {(["Skincare", "Makeup", "Perfume", "Haircare"] as const).map(item => (
            <TouchableOpacity
              key={item}
              style={[styles.shortcutChip, item === "Haircare" && styles.haircareChip]}
              onPress={() => {
                if (item === "Haircare") {
                  setCategory("All");
                  void handleSearch("haircare");
                  return;
                }
                setCategory(item);
                setSearch("");
                setApiProducts([]);
                setError("");
              }}
              accessibilityRole="button"
              accessibilityLabel={item === "Haircare" ? "Search Open Beauty Facts for haircare" : `Show ${item} sample products`}
            >
              <Text style={styles.shortcutText}>{item === "Haircare" ? "Haircare · search online" : item}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={styles.shortcutHint}>Catalogue coverage varies by category; online results are shown only when found.</Text>
      </View>

      <Modal visible={showFilters} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Filters & Sort</Text>
              <TouchableOpacity onPress={() => {
                setCategory("All");
                setPriceRange("all");
                setSortBy("rating");
                setShowFilters(false);
              }}>
                <Text style={styles.closeButton}>X</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.filterLabel}>Category</Text>
            <View style={styles.filterRow}>
              {(["All", "Skincare", "Makeup", "Perfume"] as const).map((item) => (
                <TouchableOpacity
                  key={item}
                  style={[styles.chip, category === item && styles.chipSelected]}
                  onPress={() => setCategory(item)}
                >
                  <Text style={category === item ? styles.chipTextSelected : styles.chipText}>
                    {item === "Skincare" ? "Skincare" : item === "Makeup" ? "Makeup" : item === "Perfume" ? "Perfume" : "All"}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.filterLabel}>Price Range</Text>
            <View style={styles.filterRow}>
              {(["all", "under15", "15to50", "over50"] as const).map((range) => (
                <TouchableOpacity
                  key={range}
                  style={[styles.chip, priceRange === range && styles.chipSelected]}
                  onPress={() => setPriceRange(range)}
                >
                  <Text style={priceRange === range ? styles.chipTextSelected : styles.chipText}>
                    {range === "all" ? "All" : range === "under15" ? "Under 15" : range === "15to50" ? "15 to 50" : "Over 50"}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.filterLabel}>Sort By</Text>
            <View style={styles.filterRow}>
              {(["rating", "priceLow", "priceHigh"] as const).map((sort) => (
                <TouchableOpacity
                  key={sort}
                  style={[styles.chip, sortBy === sort && styles.chipSelected]}
                  onPress={() => setSortBy(sort)}
                >
                  <Text style={sortBy === sort ? styles.chipTextSelected : styles.chipText}>
                    {sort === "rating" ? "Top Rated" : sort === "priceLow" ? "Price: Low to High" : "Price: High to Low"}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity style={styles.applyButton} onPress={() => setShowFilters(false)}>
              <Text style={styles.applyButtonText}>Apply Filters</Text>
            </TouchableOpacity>

            <TouchableOpacity style={styles.resetButton} onPress={() => {
              setCategory("All");
              setPriceRange("all");
              setSortBy("rating");
            }}>
              <Text style={styles.resetButtonText}>Reset</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <TouchableOpacity style={styles.aiCard} onPress={onOpenAssistant}>
        <View style={styles.aiCardIcon}><Text style={styles.aiCardIconText}>✦</Text></View>
        <View style={styles.aiCardContent}>
          <Text style={styles.aiTitle}>Meet your AI Beauty Assistant</Text>
          <Text style={styles.aiCardDescription}>Get thoughtful suggestions shaped around what you are looking for.</Text>
          <Text style={styles.aiLink}>Start a conversation  ›</Text>
        </View>
      </TouchableOpacity>

      {loading && <ActivityIndicator size="large" color="#65483F" style={styles.loader} />}
      {error !== "" && <Text style={styles.error}>{error}</Text>}

      {search.trim() !== "" && !loading && (
        <>
          <Text style={styles.section}>Online Search Results</Text>
          {apiProducts.length === 0 && !error ? (
            <Text style={styles.empty}>No products found in Open Beauty Facts.</Text>
          ) : (
            apiProducts.map((product) => (
              <TouchableOpacity
                key={product.id}
                style={styles.productCard}
                onPress={() => {
                  setSelectedProduct(product);
                  void recordProductView(product).catch((historyError) =>
                    console.warn("Could not save product view:", historyError)
                  );
                }}
              >
                <ProductPhoto uri={product.image} />
                <View style={styles.productInfo}>
                  <Text style={styles.brand}>{product.brand}</Text>
                  <Text style={styles.productName}>{product.name}</Text>
                  <Text style={styles.description}>{product.categories}</Text>
                  {product.quantity !== "" && (
                    <Text style={styles.description}>{product.quantity}</Text>
                  )}
                  <Text style={styles.viewDetails}>View details</Text>
                </View>
              </TouchableOpacity>
            ))
          )}
        </>
      )}

      <Text style={styles.section}>Featured Products</Text>

      {filteredProducts.length === 0 ? (
        <Text style={styles.empty}>No products found.</Text>
      ) : (
        filteredProducts.map((product) => (
          <View key={product.id} style={styles.product}>
            <TouchableOpacity
              style={styles.productCardHitArea}
              activeOpacity={0.88}
              onPress={() => openFeaturedProduct(product)}
              accessibilityRole="button"
              accessibilityLabel={`View ${product.name} details`}
            />
            <View style={styles.featuredContent} pointerEvents="none">
              <ProductPhoto uri={product.image || featuredImages[product.id] || ""} featured loading={!product.image && featuredImages[product.id] === undefined} />
              <View style={styles.featuredInfo}>
                <Text style={styles.brand} numberOfLines={1}>{product.brand}</Text>
                <Text style={styles.productName} numberOfLines={2}>{product.name}</Text>
                <Text style={styles.description} numberOfLines={3}>{product.description}</Text>
                <View style={styles.featuredMeta}>
                  <Text style={styles.price}>€{product.price.toFixed(2)}</Text>
                  <Text style={styles.rating}>★ {product.rating}</Text>
                </View>
              </View>
            </View>
            <TouchableOpacity
              style={styles.featuredHeart}
              onPress={() => toggleFeaturedFavourite(product)}
              accessibilityRole="button"
              accessibilityLabel={favourites.find(p => p.id === product.id) ? `Remove ${product.name} from favourites` : `Add ${product.name} to favourites`}
            >
              <Text style={styles.heart}>
                {favourites.find(p => p.id === product.id) ? "❤️" : "🤍"}
              </Text>
            </TouchableOpacity>
          </View>
        ))
      )}

      {recentlyViewedSection}

      <Text style={styles.attribution}>Online product data provided by Open Beauty Facts.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FAF8F5", padding: 22 },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 18 },
  logoMark: { width: 44, height: 44, borderRadius: 14, backgroundColor: "#E8D7D2", alignItems: "center", justifyContent: "center", position: "relative" },
  logoSymbol: { color: "#65483F", fontSize: 27, lineHeight: 31 },
  logoAi: { position: "absolute", right: 3, bottom: 3, color: "#8B5E83", fontSize: 9, fontWeight: "bold", backgroundColor: "#FFF9FC", borderRadius: 5, paddingHorizontal: 3 },
  logo: { fontSize: 24, fontWeight: "bold", color: "#65483F" },
  subtitle: { color: "#8D817A", marginTop: 2, fontSize: 12 },
  heading: { fontSize: 27, fontWeight: "bold", color: "#493B36", marginTop: 30 },
  description: { color: "#837873", marginTop: 7 },
  searchRow: { flexDirection: "row", gap: 10, marginTop: 22 },
  search: { flex: 1, backgroundColor: "white", borderRadius: 16, paddingHorizontal: 16, paddingVertical: 15, borderWidth: 1, borderColor: "#E8DED7", fontSize: 15, color: "#493B36" },
  filterButton: { backgroundColor: "#65483F", justifyContent: "center", paddingHorizontal: 16, borderRadius: 14 },
  filterButtonText: { color: "white", fontWeight: "bold" },
  searchButton: { backgroundColor: "#65483F", padding: 15, borderRadius: 14, marginTop: 10, alignItems: "center", shadowColor: "#65483F", shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  searchButtonText: { color: "white", fontWeight: "bold", fontSize: 15 },
  recentSearches: { marginTop: 14 },
  recentLabel: { fontSize: 13, fontWeight: "bold", color: "#65483F", marginBottom: 8 },
  recentRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  recentChip: { backgroundColor: "#F1E7E1", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: "#E5D6CE" },
  recentChipText: { color: "#65483F", fontSize: 13 },
  categoryShortcuts: { marginTop: 20, gap: 9 },
  shortcutLabel: { color: "#65483F", fontWeight: "bold", fontSize: 14 },
  shortcutRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  shortcutChip: { backgroundColor: "#F1E7E1", borderRadius: 20, paddingHorizontal: 13, paddingVertical: 9, borderWidth: 1, borderColor: "#E5D6CE" },
  haircareChip: { backgroundColor: "#FFF9FC", borderColor: "#E6D6E2", borderStyle: "dashed" },
  shortcutText: { color: "#65483F", fontSize: 12, fontWeight: "600" },
  shortcutHint: { color: "#837873", fontSize: 11, lineHeight: 16 },
  modalOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.4)" },
  modalSheet: { backgroundColor: "white", borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, gap: 8 },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  modalTitle: { fontSize: 20, fontWeight: "bold", color: "#493B36" },
  closeButton: { fontSize: 20, color: "#837873", padding: 4 },
  filterLabel: { fontSize: 14, fontWeight: "bold", color: "#65483F", marginTop: 12 },
  filterRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { backgroundColor: "#EDE2DC", paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20 },
  chipSelected: { backgroundColor: "#65483F" },
  chipText: { color: "#65483F" },
  chipTextSelected: { color: "white", fontWeight: "bold" },
  applyButton: { backgroundColor: "#65483F", padding: 16, borderRadius: 14, alignItems: "center", marginTop: 16 },
  applyButtonText: { color: "white", fontWeight: "bold", fontSize: 16 },
  resetButton: { alignItems: "center", padding: 10 },
  resetButtonText: { color: "#837873" },
  section: { fontSize: 20, fontWeight: "bold", color: "#493B36", marginTop: 28, marginBottom: 15 },
  aiCard: { backgroundColor: "#F2E6ED", padding: 20, borderRadius: 18, marginTop: 26, borderWidth: 1, borderColor: "#E9D8E3", flexDirection: "row", alignItems: "center", gap: 14 },
  aiCardIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: "white", alignItems: "center", justifyContent: "center" },
  aiCardIconText: { color: "#8B5E83", fontSize: 21, fontWeight: "bold" },
  aiCardContent: { flex: 1 },
  aiTitle: { fontSize: 17, fontWeight: "bold", color: "#65483F" },
  aiCardDescription: { color: "#765D70", fontSize: 13, lineHeight: 18, marginTop: 4 },
  aiLink: { color: "#65483F", fontWeight: "bold", marginTop: 9, fontSize: 13 },
  product: { backgroundColor: "white", padding: 12, borderRadius: 16, marginBottom: 14, borderWidth: 1, borderColor: "#EEE5DE", flexDirection: "row", alignItems: "center", gap: 12, minHeight: 116 },
  productCardHitArea: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, borderRadius: 16 },
  featuredContent: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12 },
  featuredInfo: { flex: 1, minWidth: 0 },
  featuredMeta: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" },
  featuredHeart: { alignSelf: "flex-start", padding: 4, zIndex: 1 },
  heart: { fontSize: 22 },
  productCard: { backgroundColor: "white", padding: 12, borderRadius: 15, marginBottom: 14, borderWidth: 1, borderColor: "#EEE5DE", flexDirection: "row", alignItems: "center" },
  productImage: { width: 100, height: 110 },
  imagePlaceholder: { width: 100, height: 110, backgroundColor: "#F1E9E4", justifyContent: "center", alignItems: "center", borderRadius: 10 },
  featuredImage: { width: 76, height: 92, borderRadius: 10, backgroundColor: "#F7F1ED" },
  featuredImagePlaceholder: { width: 76, height: 92, backgroundColor: "#F1E9E4", justifyContent: "center", alignItems: "center", borderRadius: 10 },
  placeholderText: { color: "#837873", fontSize: 11, textAlign: "center", padding: 5 },
  productInfo: { flex: 1, marginLeft: 14 },
  brand: { color: "#A17C70", fontWeight: "bold", fontSize: 12 },
  productName: { color: "#493B36", fontWeight: "bold", fontSize: 17, marginTop: 5 },
  price: { color: "#65483F", fontWeight: "bold", marginTop: 8 },
  rating: { color: "#B18155", marginTop: 5 },
  viewDetails: { color: "#65483F", fontWeight: "bold", marginTop: 10 },
  backButton: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#F5E8F0", paddingHorizontal: 15, paddingVertical: 11, borderRadius: 12, marginBottom: 14 },
  backArrow: { color: "#65483F", fontSize: 20, fontWeight: "bold" },
  backText: { color: "#65483F", fontWeight: "bold", fontSize: 14 },
  detailImage: { width: "100%", height: 260 },
  detailImagePlaceholder: { width: "100%", height: 260, backgroundColor: "#F1E9E4", justifyContent: "center", alignItems: "center", borderRadius: 15 },
  detailBrand: { color: "#A17C70", fontWeight: "bold", marginTop: 25 },
  detailName: { color: "#493B36", fontWeight: "bold", fontSize: 25, marginTop: 8 },
  detailSection: { color: "#493B36", fontWeight: "bold", fontSize: 19, marginTop: 25 },
  detailText: { color: "#837873", fontSize: 15, lineHeight: 23, marginTop: 10 },
  featuredDetailMeta: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12, paddingVertical: 12, paddingHorizontal: 15, backgroundColor: "#F5EDE8", borderRadius: 12 },
  detailFavourite: { alignSelf: "flex-start", backgroundColor: "#F5E8F0", paddingHorizontal: 15, paddingVertical: 11, borderRadius: 12, marginTop: 12 },
  detailFavouriteText: { color: "#65483F", fontWeight: "bold" },
  empty: { color: "#837873", padding: 15 },
  loader: { marginTop: 20 },
  error: { color: "#B00020", marginTop: 15 },
  attribution: { color: "#837873", fontSize: 11, textAlign: "center", marginTop: 25, marginBottom: 25 }
});
