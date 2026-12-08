import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import type { ReviewsData } from "./types";

const LGAAP_PLACE_ID = "ChIJS9vMHpBfwokRSvim4NiA9c8";

export function getPlacesApiKey(): string | undefined {
  return (
    process.env.GOOGLE_PLACES_API_KEY ||
    process.env.GOOGLE_MAPS_API_KEY ||
    undefined
  );
}

export async function fetchGooglePlaceReviews(
  placeId: string = LGAAP_PLACE_ID,
): Promise<ReviewsData> {
  const apiKey = getPlacesApiKey();
  if (!apiKey) {
    throw new Error(
      "GOOGLE_PLACES_API_KEY is not set. Add it to .env.local to load live Google Maps reviews.",
    );
  }

  const fieldMask = [
    "id",
    "displayName",
    "rating",
    "userRatingCount",
    "reviews",
    "googleMapsUri",
  ].join(",");

  const res = await fetch(`https://places.googleapis.com/v1/places/${placeId}`, {
    headers: {
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": fieldMask,
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Google Places API ${res.status}: ${body}`);
  }

  const place = (await res.json()) as {
    id?: string;
    displayName?: { text?: string };
    rating?: number;
    userRatingCount?: number;
    googleMapsUri?: string;
    reviews?: Array<{
      name?: string;
      rating?: number;
      text?: { text?: string };
      publishTime?: string;
      authorAttribution?: { displayName?: string; uri?: string };
      relativePublishTimeDescription?: string;
    }>;
  };

  const reviews = (place.reviews ?? []).map((r, i) => ({
    id: r.name ?? `google-${i}`,
    source: "google",
    rating: r.rating ?? 0,
    date: (r.publishTime ?? "").slice(0, 10),
    author: r.authorAttribution?.displayName ?? "Google user",
    title: null as string | null,
    content: r.text?.text ?? "",
    categories: [] as string[],
  }));

  const categoryCounts: Record<string, number> = {};
  for (const review of reviews) {
    const cats = inferCategories(review.content);
    review.categories = cats;
    for (const c of cats) {
      categoryCounts[c] = (categoryCounts[c] ?? 0) + 1;
    }
  }

  const data: ReviewsData = {
    propertyId: "lgaap",
    note: `Live Google Places reviews for ${place.displayName?.text ?? "property"}. Place ID ${placeId}.`,
    summary: {
      overallRating: place.rating ?? 0,
      totalReviews: place.userRatingCount ?? reviews.length,
      sourcesRepresented: ["google"],
      negativeThemes: extractNegativeThemes(reviews.map((r) => r.content)),
      categoryCounts,
      googleMapsUri: place.googleMapsUri,
      live: true,
      fetchedAt: new Date().toISOString(),
    },
    reviews,
  };

  return data;
}

export async function cacheReviewsJson(
  propertyId: string,
  data: ReviewsData,
): Promise<void> {
  const root = path.resolve(process.cwd(), "../../data/properties", propertyId);
  await mkdir(root, { recursive: true });
  await writeFile(
    path.join(root, "reviews.json"),
    `${JSON.stringify(data, null, 2)}\n`,
    "utf8",
  );
}

function inferCategories(text: string): string[] {
  const t = text.toLowerCase();
  const cats: string[] = [];
  if (/clean|dirty|housekeep|linen|towel/.test(t)) cats.push("clean");
  if (/staff|service|front desk|friendly|rude|check[- ]?in/.test(t)) {
    cats.push("service");
  }
  if (/ac|air condition|wifi|wi-fi|elevator|noise|maintenance|repair/.test(t)) {
    cats.push("facilities");
  }
  if (/food|restaurant|breakfast|bar|dinner|meal/.test(t)) cats.push("fb");
  if (/price|value|expensive|worth|parking fee/.test(t)) cats.push("value");
  if (cats.length === 0) cats.push("general");
  return cats;
}

function extractNegativeThemes(texts: string[]): string[] {
  const themes = new Set<string>();
  for (const text of texts) {
    const t = text.toLowerCase();
    if (/ac|air condition|warm|hot room/.test(t)) themes.add("Room temperature / AC");
    if (/wifi|wi-fi|internet/.test(t)) themes.add("Wi-Fi reliability");
    if (/noise|loud|hallway/.test(t)) themes.add("Noise");
    if (/parking/.test(t)) themes.add("Parking");
    if (/restaurant|food|breakfast|bar/.test(t) && /slow|expensive|bad|poor|disappoint/.test(t)) {
      themes.add("F&B experience");
    }
    if (/dirty|clean|housekeep/.test(t) && /not|dirty|poor|stain/.test(t)) {
      themes.add("Cleanliness");
    }
  }
  return [...themes].slice(0, 6);
}

export { LGAAP_PLACE_ID };
