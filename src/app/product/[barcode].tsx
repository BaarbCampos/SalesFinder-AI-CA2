import { useLocalSearchParams } from "expo-router";
import ProductDetailsScreen from "../../screens/ProductDetailsScreen";

export default function ProductDetailsRoute() {
  const { barcode } = useLocalSearchParams<{ barcode?: string }>();
  return <ProductDetailsScreen key={barcode || "missing-barcode"} />;
}
