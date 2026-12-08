import { fetchWithTimeout } from "./adapters";

/**
 * Best-effort US address geocoding via the free US Census Geocoder.
 * Only street addresses resolve; venue names alone will not.
 */

const cache = new Map<string, { lat: number; lng: number } | null>();

export async function geocodeUsAddress(
  address: string,
): Promise<{ lat: number; lng: number } | null> {
  const key = address.trim().toLowerCase();
  if (!key || !/\d/.test(key)) return null;
  if (cache.has(key)) return cache.get(key) ?? null;

  let result: { lat: number; lng: number } | null = null;
  try {
    const url =
      "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress" +
      `?address=${encodeURIComponent(address)}&benchmark=Public_AR_Current&format=json`;
    const res = await fetchWithTimeout(url, {}, 5000);
    if (res.ok) {
      const json = (await res.json()) as {
        result?: { addressMatches?: Array<{ coordinates?: { x: number; y: number } }> };
      };
      const c = json.result?.addressMatches?.[0]?.coordinates;
      if (c) result = { lat: c.y, lng: c.x };
    }
  } catch {
    // Treat as unresolved.
  }
  cache.set(key, result);
  return result;
}
