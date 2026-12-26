import React, { createContext, useContext, useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { StatusBar } from "expo-status-bar";
import { Stack } from "expo-router";
import { FavouriteProduct } from "./src/types/Product";
import { products } from "./src/data/products";
import { loadFavourites as loadStoredFavourites, saveFavourites, toggleFavourite as toggleStoredFavourite } from "./src/services/favouritesStore";

interface FavouritesContextValue {
  favourites: FavouriteProduct[];
  toggleFavourite: (product: FavouriteProduct) => void;
}

const FavouritesContext = createContext<FavouritesContextValue | null>(null);

export function useFavourites(): FavouritesContextValue {
  const context = useContext(FavouritesContext);
  if (!context) throw new Error("Favourites must be used inside the application provider.");
  return context;
}

export default function App() {
  const [favourites, setFavourites] = useState<FavouriteProduct[]>([]);
  const [favouritesLoaded, setFavouritesLoaded] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadFavourites() {
      try {
        const saved = await loadStoredFavourites(AsyncStorage, products);
        if (active) setFavourites(saved);
      } catch (error) {
        console.warn("Unable to load saved favourites.", error);
      } finally {
        if (active) setFavouritesLoaded(true);
      }
    }

    void loadFavourites();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!favouritesLoaded) return;
    void saveFavourites(AsyncStorage, favourites)
      .catch(error => console.warn("Unable to save favourites.", error));
  }, [favourites, favouritesLoaded]);

  function toggleFavourite(product: FavouriteProduct) {
    if (!favouritesLoaded) return;
    setFavourites(previous => toggleStoredFavourite(previous, product));
  }

  if (!favouritesLoaded) {
    return <View style={styles.loading}><ActivityIndicator size="large" color="#65483F" /></View>;
  }

  return (
    <FavouritesContext.Provider value={{ favourites, toggleFavourite }}>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="product/[barcode]" />
      </Stack>
    </FavouritesContext.Provider>
  );
}

const styles = StyleSheet.create({ loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#FAF8F5" } });
