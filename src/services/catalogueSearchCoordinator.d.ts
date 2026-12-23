export interface CatalogueSearchCache<T> {
  get(key: string, loader: () => Promise<T>): Promise<T>;
  clear(): void;
}

export interface LatestRequestGuard {
  next(): number;
  isCurrent(requestId: number): boolean;
}

export function createCatalogueSearchCache<T>(ttlMs?: number, maxEntries?: number): CatalogueSearchCache<T>;
export function createLatestRequestGuard(): LatestRequestGuard;
