function createCatalogueSearchCache(ttlMs = 180000, maxEntries = 80) {
  const cache = new Map();
  const inFlight = new Map();

  async function get(key, loader) {
    const cached = cache.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached.value;
    if (cached) cache.delete(key);
    if (inFlight.has(key)) return inFlight.get(key);

    const request = Promise.resolve().then(loader);
    inFlight.set(key, request);
    try {
      const value = await request;
      cache.set(key, { value, expiresAt: Date.now() + ttlMs });
      while (cache.size > maxEntries) cache.delete(cache.keys().next().value);
      return value;
    } finally {
      if (inFlight.get(key) === request) inFlight.delete(key);
    }
  }

  function clear() {
    cache.clear();
    inFlight.clear();
  }

  return { get, clear };
}

function createLatestRequestGuard() {
  let latest = 0;
  return {
    next() {
      latest += 1;
      return latest;
    },
    isCurrent(requestId) {
      return requestId === latest;
    },
  };
}

module.exports = { createCatalogueSearchCache, createLatestRequestGuard };
