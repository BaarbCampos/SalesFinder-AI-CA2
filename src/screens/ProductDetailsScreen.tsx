import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useFavourites } from "../../App";
import BackHomeButton from "../components/BackHomeButton";
import {
  BeautyProduct,
  getBeautyProductByBarcode,
  getCommunityPriceObservations,
  CommunityPriceObservation,
  recordProductView,
} from "../services/api";

function displayPrice(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-IE", { style: "currency", currency }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

function displayDate(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IE");
}

export default function ProductDetailsScreen() {
  const params = useLocalSearchParams<{ barcode?: string }>();
  const barcode = typeof params.barcode === "string" ? params.barcode : "";
  const { favourites, toggleFavourite } = useFavourites();
  const [product, setProduct] = useState<BeautyProduct | null>(null);
  const [communityObservations, setCommunityObservations] = useState<CommunityPriceObservation[]>([]);
  const [productLoading, setProductLoading] = useState(true);
  const [communityLoading, setCommunityLoading] = useState(true);
  const [productError, setProductError] = useState("");
  const [communityError, setCommunityError] = useState("");
  const [communitySizeMissing, setCommunitySizeMissing] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadProduct() {
      if (!/^\d{8,14}$/.test(barcode)) {
        setProductError("This product does not have a valid barcode for lookup.");
        setProductLoading(false);
        setCommunityLoading(false);
        return;
      }

      const productResult = await Promise.allSettled([getBeautyProductByBarcode(barcode)]).then(results => results[0]);
      if (!active) return;

      if (productResult.status === "fulfilled" && productResult.value) {
        setProduct(productResult.value);
        void recordProductView(productResult.value).catch(error => console.warn("Could not save product view:", error));
      } else {
        setProductError(productResult.status === "rejected"
          ? productResult.reason instanceof Error ? productResult.reason.message : "Unable to load this product. Please try again."
          : "Product not found in Open Beauty Facts.");
      }
      setProductLoading(false);

      const size = productResult.status === "fulfilled" && productResult.value ? productResult.value.quantity : "";
      setCommunitySizeMissing(!size.trim());

      if (!size.trim()) {
        setCommunityLoading(false);
        return;
      }

      void getCommunityPriceObservations(barcode, size).then(observations => {
        if (active) setCommunityObservations(observations);
      }).catch(error => {
        if (active) setCommunityError(error instanceof Error ? error.message : "Community price observations are unavailable right now.");
      }).finally(() => {
        if (active) setCommunityLoading(false);
      });
    }

    void loadProduct();
    return () => { active = false; };
  }, [barcode]);

  function goBackToHome() {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }

  const isFavourite = favourites.some(item => !("price" in item) && item.id === barcode);

  const distinctLocationCount = new Set(communityObservations.map(item => {
    if (item.location.id) return `id:${item.location.id}`;
    const name = [item.location.name, item.location.city].filter(Boolean).join(" ").trim().toLowerCase();
    return name ? `name:${name}` : null;
  }).filter(Boolean)).size;
  const canComparePrices = communityObservations.length >= 2 && distinctLocationCount >= 2;
  const displayedObservations = [...communityObservations].sort(canComparePrices
    ? (a, b) => a.price - b.price || b.date.localeCompare(a.date)
    : (a, b) => b.date.localeCompare(a.date));

  if (productLoading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#65483F" />
        <Text style={styles.muted}>Loading product details...</Text>
      </View>
    );
  }

  if (!product) {
    return (
      <ScrollView style={styles.container}>
        <BackHomeButton onPress={goBackToHome} />
        <Text style={styles.title}>Product details</Text>
        <Text style={styles.error}>{productError}</Text>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <BackHomeButton onPress={goBackToHome} />
      {product.image ? (
        <Image source={{ uri: product.image }} style={styles.productImage} resizeMode="contain" />
      ) : (
        <View style={styles.imagePlaceholder}><Text style={styles.muted}>No image available</Text></View>
      )}
      <Text style={styles.brand}>{product.brand}</Text>
      <Text style={styles.title}>{product.name}</Text>
      {product.quantity
        ? <Text style={styles.meta}>Size: {product.quantity}</Text>
        : <Text style={styles.meta}>Size not listed by Open Beauty Facts.</Text>}
      {product.categories ? <Text style={styles.meta}>Category: {product.categories}</Text> : null}
      {product.countries ? <Text style={styles.meta}>Countries listed: {product.countries}</Text> : null}

      <TouchableOpacity
        style={styles.favouriteButton}
        onPress={() => toggleFavourite(product)}
        accessibilityRole="button"
      >
        <Text style={styles.favouriteButtonText}>{isFavourite ? "Remove from favourites" : "Add to favourites"}</Text>
      </TouchableOpacity>

      <Text style={styles.sectionTitle}>Price Comparison</Text>
      <Text style={styles.notice}>Historical community-reported prices from Open Prices. These are not live retailer offers and do not confirm current stock.</Text>
      {communityLoading ? (
        <ActivityIndicator size="small" color="#65483F" style={styles.loader} />
      ) : communityError ? (
        <Text style={styles.empty}>{communityError}</Text>
      ) : communitySizeMissing ? (
        <Text style={styles.empty}>Open Beauty Facts does not list a usable pack size, so observations cannot be matched safely.</Text>
      ) : communityObservations.length === 0 ? (
        <Text style={styles.empty}>No Irish price observations found for this exact barcode and size.</Text>
      ) : (
        <>
          {communityObservations.length === 1 ? (
            <Text style={styles.comparisonSummary}>1 recorded price — not enough data to compare.</Text>
          ) : canComparePrices ? (
            <Text style={styles.comparisonSummary}>Comparing {communityObservations.length} recorded prices across {distinctLocationCount} shops, lowest first.</Text>
          ) : (
            <Text style={styles.comparisonSummary}>{communityObservations.length} recorded prices from {distinctLocationCount || "unknown"} location{distinctLocationCount === 1 ? "" : "s"} — not enough data to compare across shops.</Text>
          )}
          {displayedObservations.map(observation => (
          <View key={observation.id} style={styles.offerCard}>
            <Text style={styles.offerPrice}>{displayPrice(observation.price, observation.currency)} ({observation.currency})</Text>
            <Text style={styles.meta}>Observed {displayDate(observation.date)}</Text>
            <Text style={styles.meta}>Location: {observation.location.name || observation.location.city || "Location not provided"}, Ireland</Text>
            <Text style={styles.offerStatus}>Community-reported historical price · not live; stock not confirmed</Text>
            {observation.priceIsDiscounted && observation.priceWithoutDiscount !== null && observation.savings !== null ? (
              <Text style={styles.meta}>Previous price {displayPrice(observation.priceWithoutDiscount, observation.currency)} · observed saving {displayPrice(observation.savings, observation.currency)}{observation.savingsPercent !== null ? ` (${observation.savingsPercent}%)` : ""}</Text>
            ) : null}
            {observation.proof ? <Text style={styles.meta}>Proof: {observation.proof.type || "Submitted proof"} · {observation.proof.id}{observation.proof.date ? ` · ${observation.proof.date}` : ""}</Text> : <Text style={styles.meta}>No proof information provided.</Text>}
          </View>
          ))}
        </>
      )}
      <Text style={styles.attribution}>Price observations from Open Prices and Open Food Facts contributors, licensed under ODbL 1.0.</Text>

      <Text style={styles.sectionTitle}>Product information</Text>
      <Text style={styles.meta}>{product.ingredients || "No ingredient information available."}</Text>
      <Text style={styles.attribution}>Product information provided by Open Beauty Facts. It does not provide these retailer prices.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FAF8F5" },
  content: { padding: 22, paddingBottom: 36 },
  centered: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, backgroundColor: "#FAF8F5" },
  productImage: { width: "100%", height: 230, backgroundColor: "white", borderRadius: 16 },
  imagePlaceholder: { width: "100%", height: 230, alignItems: "center", justifyContent: "center", backgroundColor: "#F1E9E4", borderRadius: 16 },
  brand: { color: "#A17C70", fontWeight: "bold", fontSize: 13, marginTop: 18 },
  title: { color: "#493B36", fontWeight: "bold", fontSize: 25, marginTop: 6 },
  meta: { color: "#837873", fontSize: 14, lineHeight: 21, marginTop: 7 },
  muted: { color: "#837873", fontSize: 14 },
  favouriteButton: { alignSelf: "flex-start", backgroundColor: "#F5E8F0", paddingHorizontal: 15, paddingVertical: 11, borderRadius: 12, marginTop: 16 },
  favouriteButtonText: { color: "#65483F", fontWeight: "bold" },
  sectionTitle: { color: "#493B36", fontSize: 20, fontWeight: "bold", marginTop: 27 },
  notice: { color: "#765D70", fontSize: 12, lineHeight: 18, marginTop: 6 },
  loader: { marginTop: 20 },
  empty: { color: "#837873", backgroundColor: "white", borderRadius: 12, padding: 15, marginTop: 12, lineHeight: 21 },
  offerCard: { backgroundColor: "white", borderRadius: 14, borderWidth: 1, borderColor: "#EEE5DE", padding: 15, marginTop: 12 },
  comparisonSummary: { color: "#65483F", fontSize: 13, fontWeight: "600", lineHeight: 19, marginTop: 10 },
  offerPrice: { color: "#65483F", fontWeight: "bold", fontSize: 22, marginTop: 10 },
  offerStatus: { color: "#765D70", fontSize: 12, fontWeight: "600", marginTop: 4 },
  error: { color: "#B00020", marginTop: 14, lineHeight: 20 },
  attribution: { color: "#837873", fontSize: 11, lineHeight: 17, textAlign: "center", marginTop: 22 },
});
