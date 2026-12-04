import React from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from "react-native";
import { Product } from "../types/Product";
import BackHomeButton from "../components/BackHomeButton";

interface FavouritesScreenProps {
  favourites: Product[];
  onToggleFavourite: (product: Product) => void;
  onBackHome: () => void;
}

export default function FavouritesScreen({ favourites, onToggleFavourite, onBackHome }: FavouritesScreenProps) {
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
            <View style={styles.productHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.brand}>{product.brand}</Text>
                <Text style={styles.productName}>{product.name}</Text>
              </View>
              <TouchableOpacity onPress={() => onToggleFavourite(product)}>
                <Text style={styles.heart}>❤️</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.description}>{product.description}</Text>
            <Text style={styles.price}>€{product.price.toFixed(2)}</Text>
            <Text style={styles.rating}>★ {product.rating}</Text>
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
  product: { backgroundColor: "white", padding: 18, borderRadius: 15, marginBottom: 14, borderWidth: 1, borderColor: "#EEE5DE" },
  productHeader: { flexDirection: "row", alignItems: "flex-start", marginBottom: 4 },
  brand: { color: "#A17C70", fontWeight: "bold", fontSize: 12 },
  productName: { color: "#493B36", fontWeight: "bold", fontSize: 17, marginTop: 5 },
  description: { color: "#837873", marginTop: 7 },
  price: { color: "#65483F", fontWeight: "bold", marginTop: 8 },
  rating: { color: "#B18155", marginTop: 5 },
  heart: { fontSize: 22 }
});
