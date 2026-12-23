import React, { useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Image } from "react-native";
import { FavouriteProduct } from "../types/Product";
import BackHomeButton from "../components/BackHomeButton";

interface FavouritesScreenProps {
  favourites: FavouriteProduct[];
  onToggleFavourite: (product: FavouriteProduct) => void;
  onBackHome: () => void;
  onOpenProduct: (barcode: string) => void;
}

function FavouriteProductPhoto({ uri }: { uri?: string }) {
  const [imageFailed, setImageFailed] = useState(false);

  if (!uri || imageFailed) {
    return (
      <View style={styles.imagePlaceholder}>
        <Text style={styles.placeholderText}>No image available</Text>
      </View>
    );
  }

  return (
    <Image
      source={{ uri }}
      style={styles.productImage}
      resizeMode="contain"
      onError={() => setImageFailed(true)}
      accessibilityLabel="Product image"
    />
  );
}

export default function FavouritesScreen({ favourites, onToggleFavourite, onBackHome, onOpenProduct }: FavouritesScreenProps) {
  return (
    <ScrollView style={styles.container}>
      <BackHomeButton onPress={onBackHome} />
      <Text style={styles.logo}>SalesFinder AI ✦</Text>
      <Text style={styles.heading}>Your Favourites</Text>

      {favourites.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyIcon}>🤍</Text>
          <Text style={styles.emptyText}>No favourites yet.</Text>
          <Text style={styles.emptySubtext}>Tap the heart on any product to save it here.</Text>
        </View>
      ) : (
        favourites.map((product) => (
          <View key={product.id} style={styles.product}>
            <FavouriteProductPhoto uri={product.image} />
            <View style={styles.productInfo}>
              <View style={styles.productHeader}>
                <View style={styles.productTitle}>
                  <Text style={styles.brand} numberOfLines={1}>{product.brand}</Text>
                  <Text style={styles.productName} numberOfLines={2}>{product.name}</Text>
                </View>
                <TouchableOpacity
                  style={styles.removeButton}
                  onPress={() => onToggleFavourite(product)}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${product.name} from favourites`}
                >
                  <Text style={styles.heart}>❤️</Text>
                </TouchableOpacity>
              </View>
              <Text style={styles.description} numberOfLines={3}>
                {"price" in product ? product.description : product.categories || "Product information from Open Beauty Facts."}
              </Text>
              <View style={styles.productMeta}>
                {"price" in product && (
                  <Text style={styles.price}>Demo price · €{product.price.toFixed(2)} · not live</Text>
                )}
                {"rating" in product && <Text style={styles.rating}>Sample rating · {product.rating}</Text>}
              </View>
              {!("price" in product) && (
                <TouchableOpacity style={styles.compareButton} onPress={() => onOpenProduct(product.id)}>
                  <Text style={styles.compareButtonText}>View details and compare prices</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FAF8F5", padding: 22 },
  logo: { fontSize: 25, fontWeight: "bold", color: "#65483F", marginTop: 20 },
  heading: { fontSize: 27, fontWeight: "bold", color: "#493B36", marginTop: 20, marginBottom: 20 },
  empty: { alignItems: "center", marginTop: 80 },
  emptyIcon: { fontSize: 50 },
  emptyText: { fontSize: 18, fontWeight: "bold", color: "#493B36", marginTop: 16 },
  emptySubtext: { color: "#837873", marginTop: 8, textAlign: "center" },
  product: { backgroundColor: "white", padding: 12, borderRadius: 16, marginBottom: 14, borderWidth: 1, borderColor: "#EEE5DE", flexDirection: "row", alignItems: "center", gap: 12, minHeight: 116 },
  productImage: { width: 76, height: 92, borderRadius: 10, backgroundColor: "#F7F1ED" },
  imagePlaceholder: { width: 76, height: 92, borderRadius: 10, backgroundColor: "#F1E9E4", justifyContent: "center", alignItems: "center" },
  placeholderText: { color: "#837873", fontSize: 11, textAlign: "center", padding: 5 },
  productInfo: { flex: 1, minWidth: 0 },
  productHeader: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  productTitle: { flex: 1, minWidth: 0 },
  brand: { color: "#A17C70", fontWeight: "bold", fontSize: 12 },
  productName: { color: "#493B36", fontWeight: "bold", fontSize: 17, marginTop: 5 },
  description: { color: "#837873", marginTop: 7, lineHeight: 19 },
  productMeta: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" },
  price: { color: "#65483F", fontWeight: "bold", marginTop: 8 },
  rating: { color: "#B18155", marginTop: 8 },
  removeButton: { padding: 4, marginTop: -4, marginRight: -4 },
  heart: { fontSize: 22 },
  compareButton: { alignSelf: "flex-start", backgroundColor: "#F5E8F0", paddingHorizontal: 12, paddingVertical: 9, borderRadius: 10, marginTop: 10 },
  compareButtonText: { color: "#65483F", fontWeight: "bold", fontSize: 12 }
});
