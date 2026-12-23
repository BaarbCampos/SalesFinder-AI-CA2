import { useRouter } from "expo-router";
import HomeScreen from "../../screens/HomeScreen";
import { useFavourites } from "../../../App";

export default function HomeRoute() {
  const router = useRouter();
  const { favourites, toggleFavourite } = useFavourites();

  return (
    <HomeScreen
      onOpenAssistant={() => router.navigate("/assistant")}
      favourites={favourites}
      onToggleFavourite={toggleFavourite}
    />
  );
}
