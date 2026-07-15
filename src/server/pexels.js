const CACHE_TTL_MS = 60 * 60 * 1000; // 1h
const cache = {}; // packId -> { photos, fetchedAt }

async function fetchQuery(query, apiKey) {
  const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=15&orientation=landscape`;
  const res = await fetch(url, { headers: { Authorization: apiKey } });
  if (!res.ok) throw new Error(`Pexels ${res.status} para query "${query}"`);
  const data = await res.json();
  return (data.photos || []).map((p) => ({
    id: p.id,
    url: p.src.large2x || p.src.large,
    photographer: p.photographer,
  }));
}

async function getPhotos(packId, queries) {
  const now = Date.now();
  const cached = cache[packId];
  if (cached && cached.photos.length && now - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.photos;
  }

  const apiKey = process.env.PEXELS_API_KEY;
  if (!apiKey) {
    console.warn('[pexels] Falta PEXELS_API_KEY en .env');
    return [];
  }

  try {
    const results = await Promise.all((queries || []).map((q) => fetchQuery(q, apiKey)));
    const photos = results.flat();
    // Barajar para que no salgan agrupadas por query
    for (let i = photos.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [photos[i], photos[j]] = [photos[j], photos[i]];
    }
    cache[packId] = { photos, fetchedAt: now };
    return photos;
  } catch (err) {
    console.error(`[pexels] Error al obtener fotos para pack "${packId}":`, err.message);
    return cached ? cached.photos : []; // devuelve lo que haya en cache aunque esté vencido
  }
}

module.exports = { getPhotos };
