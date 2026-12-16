import React, { useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { StatusBar } from "expo-status-bar";
import { View, TouchableOpacity, Text, StyleSheet, Platform } from "react-native";
import HomeScreen from "./src/screens/HomeScreen";
import AIAssistantScreen from "./src/screens/AIAssistantScreen";
import FavouritesScreen from "./src/screens/FavouritesScreen";
import { Product } from "./src/types/Product";
import BackHomeButton from "./src/components/BackHomeButton";
import { products } from "./src/data/products";

const FAVOURITES_STORAGE_KEY = "salesfinder.favouriteProductIds";

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<"home" | "assistant" | "favourites">("home");
  const [favourites, setFavourites] = useState<Product[]>([]);
  const [favouritesLoaded, setFavouritesLoaded] = useState(false);
  const [homeKey, setHomeKey] = useState(0);

  function toggleFavourite(product: Product) {
    setFavourites(prev => {
      const next = prev.some(p => p.id === product.id)
        ? prev.filter(p => p.id !== product.id)
        : [...prev, product];
      if (favouritesLoaded) {
        void AsyncStorage.setItem(FAVOURITES_STORAGE_KEY, JSON.stringify(next.map(item => item.id)))
          .catch(error => console.warn("Unable to save favourites.", error));
      }
      return next;
    });
  }

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(FAVOURITES_STORAGE_KEY)
      .then(saved => {
        if (!active) return;
        if (saved) {
          try {
            const ids: unknown = JSON.parse(saved);
            if (Array.isArray(ids) && ids.every(id => typeof id === "string")) {
              setFavourites(ids.map(id => products.find(product => product.id === id)).filter((product): product is Product => Boolean(product)));
            }
          } catch (error) {
            console.warn("Unable to parse saved favourites.", error);
          }
        }
      })
      .catch(error => console.warn("Unable to load favourites.", error))
      .finally(() => { if (active) setFavouritesLoaded(true); });
    return () => { active = false; };
  }, []);

  function navigateTo(screen: "home" | "assistant" | "favourites") {
    if (Platform.OS === "web" && screen !== "home") {
      window.history.pushState({ screen }, "");
    }
    if (screen === "home") setHomeKey(k => k + 1);
    setCurrentScreen(screen);
  }

  useEffect(() => {
    if (Platform.OS !== "web") return;
    window.history.replaceState({ screen: "home" }, "");
    const handlePop = () => {
      setCurrentScreen("home");
    };
    window.addEventListener("popstate", handlePop);
    return () => window.removeEventListener("popstate", handlePop);
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />

      {currentScreen === "home" && (
        <HomeScreen
          key={homeKey}
          onOpenAssistant={() => navigateTo("assistant")}
          favourites={favourites}
          onToggleFavourite={toggleFavourite}
        />
      )}

      {currentScreen === "assistant" && (
        <View style={{ flex: 1 }}>
          <View style={{ paddingHorizontal: 22, paddingTop: 22, paddingBottom: 14 }}>
            <BackHomeButton onPress={() => navigateTo("home")} />
          </View>
          <AIAssistantScreen />
        </View>
      )}

      {currentScreen === "favourites" && (
        <FavouritesScreen
          favourites={favourites}
          onToggleFavourite={toggleFavourite}
          onBackHome={() => navigateTo("home")}
        />
      )}

      <View style={styles.bottomNav}>
        <TouchableOpacity style={styles.navItem} onPress={() => navigateTo("home")}>
          <Text style={styles.navIcon}>🏠</Text>
          <Text style={[styles.navLabel, currentScreen === "home" && styles.navActive]}>Home</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navItem} onPress={() => navigateTo("favourites")}>
          <Text style={styles.navIcon}>{favourites.length > 0 ? "❤️" : "🤍"}</Text>
          <Text style={[styles.navLabel, currentScreen === "favourites" && styles.navActive]}>
            Favourites{favourites.length > 0 ? ` (${favourites.length})` : ""}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.navItem} onPress={() => navigateTo("assistant")}>
          <Text style={styles.navIcon}>✨</Text>
          <Text style={[styles.navLabel, currentScreen === "assistant" && styles.navActive]}>AI Assistant</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#FAF8F5" },
  bottomNav: {
    flexDirection: "row",
    backgroundColor: "white",
    borderTopWidth: 1,
    borderTopColor: "#EEE5DE",
    paddingBottom: 10
  },
  navItem: { flex: 1, alignItems: "center", paddingTop: 10 },
  navIcon: { fontSize: 22 },
  navLabel: { fontSize: 11, color: "#837873", marginTop: 3 },
  navActive: { color: "#65483F", fontWeight: "bold" },
});
