import React, { useState, useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { View, TouchableOpacity, Text, StyleSheet, Platform } from "react-native";
import HomeScreen from "./src/screens/HomeScreen";
import AIAssistantScreen from "./src/screens/AIAssistantScreen";
import FavouritesScreen from "./src/screens/FavouritesScreen";
import { Product } from "./src/types/Product";

export default function App() {
  const [currentScreen, setCurrentScreen] = useState<"home" | "assistant" | "favourites">("home");
  const [favourites, setFavourites] = useState<Product[]>([]);

  function toggleFavourite(product: Product) {
    setFavourites(prev =>
      prev.find(p => p.id === product.id)
        ? prev.filter(p => p.id !== product.id)
        : [...prev, product]
    );
  }

  function navigateTo(screen: "home" | "assistant" | "favourites") {
    if (Platform.OS === "web" && screen !== "home") {
      window.history.pushState({ screen }, "");
    }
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
          onOpenAssistant={() => navigateTo("assistant")}
          favourites={favourites}
          onToggleFavourite={toggleFavourite}
        />
      )}

      {currentScreen === "assistant" && (
        <View style={{ flex: 1 }}>
          <TouchableOpacity style={styles.backButton} onPress={() => navigateTo("home")}>
            <Text style={styles.backText}>← Back to Home</Text>
          </TouchableOpacity>
          <AIAssistantScreen />
        </View>
      )}

      {currentScreen === "favourites" && (
        <FavouritesScreen
          favourites={favourites}
          onToggleFavourite={toggleFavourite}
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
  backButton: { padding: 14, backgroundColor: "#F5E8F0" },
  backText: { color: "#65483F", fontWeight: "bold", fontSize: 15 },
});
