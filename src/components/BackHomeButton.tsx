import React from "react";
import { Text, TouchableOpacity, StyleSheet } from "react-native";

interface BackHomeButtonProps {
  onPress: () => void;
}

export default function BackHomeButton({ onPress }: BackHomeButtonProps) {
  return (
    <TouchableOpacity style={styles.button} onPress={onPress} accessibilityRole="button">
      <Text style={styles.arrow}>←</Text>
      <Text style={styles.label}>Back to Home</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#F5E8F0", paddingHorizontal: 15, paddingVertical: 11, borderRadius: 12, marginTop: 14 },
  arrow: { color: "#65483F", fontSize: 20, fontWeight: "bold" },
  label: { color: "#65483F", fontWeight: "bold", fontSize: 14 },
});
