import { Tabs } from "expo-router";
import { Text } from "react-native";
import { useFavourites } from "../../../App";

export default function TabLayout() {
  const { favourites } = useFavourites();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#65483F",
        tabBarInactiveTintColor: "#837873",
        tabBarStyle: {
          backgroundColor: "white",
          borderTopColor: "#EEE5DE",
          height: 64,
          paddingTop: 6,
          paddingBottom: 8,
        },
        tabBarLabelStyle: { fontSize: 11 },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Home", tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>H</Text> }}
      />
      <Tabs.Screen
        name="favourites"
        options={{
          title: "Favourites",
          tabBarBadge: favourites.length > 0 ? favourites.length : undefined,
          tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>F</Text>,
        }}
      />
      <Tabs.Screen
        name="assistant"
        options={{ title: "AI Assistant", tabBarIcon: ({ color }) => <Text style={{ color, fontSize: 20 }}>AI</Text> }}
      />
    </Tabs>
  );
}
