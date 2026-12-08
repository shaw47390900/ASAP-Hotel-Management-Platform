import { NextResponse } from "next/server";
import { getProperty, getReviews } from "@/lib/data";
import {
  cacheReviewsJson,
  fetchGooglePlaceReviews,
  getPlacesApiKey,
  LGAAP_PLACE_ID,
} from "@/lib/googlePlaces";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;

  try {
    const property = await getProperty(id);
    const placeId = property.googlePlaceId || LGAAP_PLACE_ID;

    if (getPlacesApiKey()) {
      const live = await fetchGooglePlaceReviews(placeId);
      live.propertyId = id;
      try {
        await cacheReviewsJson(id, live);
      } catch {
        // Cache write is best-effort in read-only deploy contexts.
      }
      return NextResponse.json(live);
    }

    const cached = await getReviews(id);
    return NextResponse.json({
      ...cached,
      summary: {
        ...cached.summary,
        live: false,
        needsApiKey: true,
      },
      note:
        cached.note ??
        "Cached reviews. Set GOOGLE_PLACES_API_KEY in .env.local for live Google Maps reviews.",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
