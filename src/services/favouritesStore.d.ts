import type { FavouriteProduct, Product } from "../types/Product";

interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export function loadFavourites(storage: KeyValueStorage, legacyProducts: Product[]): Promise<FavouriteProduct[]>;
export function saveFavourites(storage: KeyValueStorage, favourites: FavouriteProduct[]): Promise<void>;
export function toggleFavourite(favourites: FavouriteProduct[], product: FavouriteProduct): FavouriteProduct[];
