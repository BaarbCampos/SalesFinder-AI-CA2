import React, { useState } from "react";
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
import { searchBeautyProducts, BeautyProduct } from "../services/api";

interface HomeScreenProps {
  onOpenAssistant: () => void;
  favourites: Product[];
  onToggleFavourite: (product: Product) => void;
}

function ProductPhoto({ uri, large = false }: { uri: string; large?: boolean }) {
  const [imageFailed, setImageFailed] = useState(false);

  if (!uri || imageFailed) {
    return (
      <View style={large ? styles.detailImagePlaceholder : styles.imagePlaceholder}>
        <Text style={styles.placeholderText}>No image available</Text>
      </View>
    );
  }

  return (
    <Image
      source={{ uri }}
      style={large ? styles.detailImage : styles.productImage}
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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const activeFilterCount = [
    category !== "All",
    priceRange !== "all",
    sortBy !== "rating"
  ].filter(Boolean).length;

  async function handleSearch() {
    if (!search.trim()) {
      setApiProducts([]);
      setError("");
      return;
    }
    try {
      setLoading(true);
      setError("");
      setSelectedProduct(null);
      const results = await searchBeautyProducts(search.trim());
      setApiProducts(results);
    } catch (err) {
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

  if (selectedProduct) {
    return (
      <ScrollView style={styles.container}>
        <TouchableOpacity style={styles.backButton} onPress={() => setSelectedProduct(null)}>
          <Text style={styles.backText}>Back to results</Text>
        </TouchableOpacity>
        <ProductPhoto uri={selectedProduct.image} large />
        <Text style={styles.detailBrand}>{selectedProduct.brand}</Text>
        <Text style={styles.detailName}>{selectedProduct.name}</Text>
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
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.logo}>SalesFinder AI</Text>
      <Text style={styles.subtitle}>Your beauty shopping assistant</Text>
      <Text style={styles.heading}>Discover your beauty essentials</Text>
      <Text style={styles.description}>Find products that match your style, needs and budget.</Text>

      <View style={styles.searchRow}>
        <TextInput
          style={styles.search}
          placeholder="Search CeraVe, moisturiser, perfume..."
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={handleSearch}
          returnKeyType="search"
        />
        <TouchableOpacity style={styles.filterButton} onPress={() => setShowFilters(true)}>
          <Text style={styles.filterButtonText}>
            {activeFilterCount > 0 ? `Filters (${activeFilterCount})` : "Filters"}
          </Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.searchButton} onPress={handleSearch} disabled={loading}>
        <Text style={styles.searchButtonText}>{loading ? "Searching..." : "Search Products"}</Text>
      </TouchableOpacity>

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
        <Text style={styles.aiTitle}>Meet your AI Beauty Assistant</Text>
        <Text style={styles.description}>Get personalised beauty recommendations.</Text>
        <Text style={styles.aiLink}>Discover more</Text>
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
                onPress={() => setSelectedProduct(product)}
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
            <View style={styles.productHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.brand}>{product.brand}</Text>
                <Text style={styles.productName}>{product.name}</Text>
              </View>
              <TouchableOpacity onPress={() => onToggleFavourite(product)}>
                <Text style={styles.heart}>
                  {favourites.find(p => p.id === product.id) ? "❤️" : "🤍"}
                </Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.description}>{product.description}</Text>
            <Text style={styles.price}>€{product.price.toFixed(2)}</Text>
            <Text style={styles.rating}>★ {product.rating}</Text>
          </View>
        ))
      )}

      <Text style={styles.attribution}>Online product data provided by Open Beauty Facts.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FAF8F5", padding: 22 },
  logo: { fontSize: 25, fontWeight: "bold", color: "#65483F", marginTop: 35 },
  subtitle: { color: "#8D817A", marginTop: 4 },
  heading: { fontSize: 27, fontWeight: "bold", color: "#493B36", marginTop: 35 },
  description: { color: "#837873", marginTop: 7 },
  searchRow: { flexDirection: "row", gap: 10, marginTop: 22 },
  search: { flex: 1, backgroundColor: "white", borderRadius: 14, padding: 16, borderWidth: 1, borderColor: "#EEE5DE" },
  filterButton: { backgroundColor: "#65483F", justifyContent: "center", paddingHorizontal: 16, borderRadius: 14 },
  filterButtonText: { color: "white", fontWeight: "bold" },
  searchButton: { backgroundColor: "#65483F", padding: 15, borderRadius: 12, marginTop: 10, alignItems: "center" },
  searchButtonText: { color: "white", fontWeight: "bold" },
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
  aiCard: { backgroundColor: "#E8D7D2", padding: 22, borderRadius: 18, marginTop: 28 },
  aiTitle: { fontSize: 19, fontWeight: "bold", color: "#65483F" },
  aiLink: { color: "#65483F", fontWeight: "bold", marginTop: 15 },
  product: { backgroundColor: "white", padding: 18, borderRadius: 15, marginBottom: 14, borderWidth: 1, borderColor: "#EEE5DE" },
  productHeader: { flexDirection: "row", alignItems: "flex-start", marginBottom: 4 },
  heart: { fontSize: 22 },
  productCard: { backgroundColor: "white", padding: 12, borderRadius: 15, marginBottom: 14, borderWidth: 1, borderColor: "#EEE5DE", flexDirection: "row", alignItems: "center" },
  productImage: { width: 100, height: 110 },
  imagePlaceholder: { width: 100, height: 110, backgroundColor: "#F1E9E4", justifyContent: "center", alignItems: "center", borderRadius: 10 },
  placeholderText: { color: "#837873", fontSize: 11, textAlign: "center", padding: 5 },
  productInfo: { flex: 1, marginLeft: 14 },
  brand: { color: "#A17C70", fontWeight: "bold", fontSize: 12 },
  productName: { color: "#493B36", fontWeight: "bold", fontSize: 17, marginTop: 5 },
  price: { color: "#65483F", fontWeight: "bold", marginTop: 8 },
  rating: { color: "#B18155", marginTop: 5 },
  viewDetails: { color: "#65483F", fontWeight: "bold", marginTop: 10 },
  backButton: { paddingVertical: 15 },
  backText: { color: "#65483F", fontWeight: "bold", fontSize: 16 },
  detailImage: { width: "100%", height: 260 },
  detailImagePlaceholder: { width: "100%", height: 260, backgroundColor: "#F1E9E4", justifyContent: "center", alignItems: "center", borderRadius: 15 },
  detailBrand: { color: "#A17C70", fontWeight: "bold", marginTop: 25 },
  detailName: { color: "#493B36", fontWeight: "bold", fontSize: 25, marginTop: 8 },
  detailSection: { color: "#493B36", fontWeight: "bold", fontSize: 19, marginTop: 25 },
  detailText: { color: "#837873", fontSize: 15, lineHeight: 23, marginTop: 10 },
  empty: { color: "#837873", padding: 15 },
  loader: { marginTop: 20 },
  error: { color: "#B00020", marginTop: 15 },
  attribution: { color: "#837873", fontSize: 11, textAlign: "center", marginTop: 25, marginBottom: 25 }
});
