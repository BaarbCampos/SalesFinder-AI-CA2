import React, { createContext, useContext, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { StatusBar } from "expo-status-bar";
import { Stack } from "expo-router";
import { FavouriteProduct, Product } from "./src/types/Product";
import { products } from "./src/data/products";

const FAVOURITES_STORAGE_KEY = "salesfinder.favouriteProducts.v2";
const LEGACY_FAVOURITES_STORAGE_KEY = "salesfinder.favouriteProductIds";

interface FavouritesContextValue {
  favourites: FavouriteProduct[];
  toggleFavourite: (product: FavouriteProduct) => void;
}

const FavouritesContext = createContext<FavouritesContextValue | null>(null);

function normaliseFavourite(value: unknown): FavouriteProduct | null {
  if (typeof value !== "object" || value === null) return null;
  const item = value as Record<string, unknown>;
  if (typeof item.id !== "string" || typeof item.name !== "string" || typeof item.brand !== "string") return null;

  if (
    typeof item.price === "number" && typeof item.category === "string"
    && typeof item.description === "string" && typeof item.rating === "number"
  ) {
    return item as unknown as Product;
  }

  return {
    id: item.id,
    name: item.name,
    brand: item.brand,
    categories: typeof item.categories === "string" ? item.categories : "",
    ingredients: typeof item.ingredients === "string" ? item.ingredients : "",
    image: typeof item.image === "string" ? item.image : "",
    quantity: typeof item.quantity === "string" ? item.quantity : "",
    countries: typeof item.countries === "string" ? item.countries : "",
  };
}

function favouriteKey(product: FavouriteProduct): string {
  return `${"price" in product ? "sample" : "beauty-facts"}:${product.id}`;
}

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
        const saved = await AsyncStorage.getItem(FAVOURITES_STORAGE_KEY);
        if (saved !== null) {
          const parsed: unknown = JSON.parse(saved);
          if (Array.isArray(parsed) && active) {
            setFavourites(parsed.map(normaliseFavourite).filter((product): product is FavouriteProduct => product !== null));
          }
          return;
        }

        const legacySaved = await AsyncStorage.getItem(LEGACY_FAVOURITES_STORAGE_KEY);
        if (!legacySaved || !active) return;
        const ids: unknown = JSON.parse(legacySaved);
        if (Array.isArray(ids) && ids.every(id => typeof id === "string")) {
          setFavourites(ids.map(id => products.find(product => product.id === id)).filter((product): product is Product => Boolean(product)));
        }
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
    void AsyncStorage.setItem(FAVOURITES_STORAGE_KEY, JSON.stringify(favourites))
      .catch(error => console.warn("Unable to save favourites.", error));
  }, [favourites, favouritesLoaded]);

  function toggleFavourite(product: FavouriteProduct) {
    const key = favouriteKey(product);
    setFavourites(previous => previous.some(item => favouriteKey(item) === key)
      ? previous.filter(item => favouriteKey(item) !== key)
      : [...previous, product]);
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
