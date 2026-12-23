import { useRouter } from "expo-router";
import FavouritesScreen from "../../screens/FavouritesScreen";
import { useFavourites } from "../../../App";

export default function FavouritesRoute() {
  const router = useRouter();
  const { favourites, toggleFavourite } = useFavourites();

  return (
    <FavouritesScreen
      favourites={favourites}
      onToggleFavourite={toggleFavourite}
      onBackHome={() => router.navigate("/")}
      onOpenProduct={barcode => router.push({ pathname: "/product/[barcode]", params: { barcode } })}
    />
  );
}
