const QUEUE_KEY = "pena_pds_offline_queue_v1";
const CACHE_KEY = "pena_pds_offline_cache_v1";

export function saveOfflineCache(key, data) {
  try {
    const current = JSON.parse(localStorage.getItem(CACHE_KEY) || "{}");
    current[key] = data;
    localStorage.setItem(CACHE_KEY, JSON.stringify(current));
  } catch {
    // Abaikan jika penyimpanan penuh
  }
}

export function getOfflineCache(key, fallback = null) {
  try {
    const current = JSON.parse(localStorage.getItem(CACHE_KEY) || "{}");
    return current[key] ?? fallback;
  } catch {
    return fallback;
  }
}

export function getOfflineQueue() {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]");
  } catch {
    return [];
  }
}

export function addToOfflineQueue(entry) {
  const queue = getOfflineQueue();
  const next = [
    ...queue,
    {
      localId: `offline-${Date.now()}`,
      savedAt: new Date().toISOString(),
      ...entry,
    },
  ];
  localStorage.setItem(QUEUE_KEY, JSON.stringify(next));
  return next;
}

export function removeFromOfflineQueue(localId) {
  const next = getOfflineQueue().filter((item) => item.localId !== localId);
  localStorage.setItem(QUEUE_KEY, JSON.stringify(next));
  return next;
}
