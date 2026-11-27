import AsyncStorage from "@react-native-async-storage/async-storage";

const PREFIX = "smartfarm_cache_v1:";

export async function saveToCache(key, data) {
  try {
    const payload = {
      data,
      updatedAt: new Date().toISOString(),
    };
    await AsyncStorage.setItem(`${PREFIX}${key}`, JSON.stringify(payload));
  } catch (_) {}
}

export async function readFromCache(key) {
  try {
    const raw = await AsyncStorage.getItem(`${PREFIX}${key}`);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (_) {
    return null;
  }
}

/**
 * Network-first fetch with automatic AsyncStorage fallback when offline.
 * Returns { data, fromCache, updatedAt }.
 */
export async function fetchWithCache(key, fetcher) {
  try {
    const freshData = await fetcher();
    await saveToCache(key, freshData);
    return {
      data: freshData,
      fromCache: false,
      updatedAt: new Date().toISOString(),
    };
  } catch (err) {
    const cached = await readFromCache(key);
    if (cached) {
      return {
        data: cached.data,
        fromCache: true,
        updatedAt: cached.updatedAt,
      };
    }
    throw err;
  }
}

export function formatCacheTime(isoString) {
  if (!isoString) return "";
  try {
    return new Date(isoString).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch (_) {
    return "";
  }
}
