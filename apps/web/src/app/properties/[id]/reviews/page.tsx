import { PropertyNav } from "@/components/PropertyNav";
import { Shell } from "@/components/Shell";
import { getProperty, getReviews } from "@/lib/data";
import {
  cacheReviewsJson,
  fetchGooglePlaceReviews,
  getPlacesApiKey,
  LGAAP_PLACE_ID,
} from "@/lib/googlePlaces";
import type { ReviewsData } from "@/lib/types";

async function loadReviews(propertyId: string, placeId?: string): Promise<ReviewsData> {
  if (getPlacesApiKey()) {
    const live = await fetchGooglePlaceReviews(placeId || LGAAP_PLACE_ID);
    live.propertyId = propertyId;
    try {
      await cacheReviewsJson(propertyId, live);
    } catch {
      // ignore cache failures
    }
    return live;
  }
  const cached = await getReviews(propertyId);
  return {
    ...cached,
    summary: {
      ...cached.summary,
      live: false,
      needsApiKey: true,
    },
  };
}

export default async function ReviewsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const property = await getProperty(id);

  let reviews: ReviewsData;
  let error: string | null = null;
  try {
    reviews = await loadReviews(id, property.googlePlaceId);
  } catch (err) {
    error = err instanceof Error ? err.message : String(err);
    reviews = await getReviews(id);
  }

  const categories = Object.entries(reviews.summary.categoryCounts ?? {});
  const maxCat = Math.max(1, ...categories.map(([, n]) => n));
  const isLive = Boolean(reviews.summary.live);

  return (
    <Shell>
      <PropertyNav propertyId={property.id} propertyName={property.name} />
      <section className="reveal">
        <p className="page-intro">
          Guest reviews from Google Maps via Places API
          {isLive ? " (live)" : " (cached until API key is configured)"}.
        </p>

        {reviews.summary.needsApiKey ? (
          <div className="alert">
            Set <code>GOOGLE_PLACES_API_KEY</code> in <code>.env.local</code> and
            restart the web app to pull live Google Maps reviews for this place
            ID. Until then, the page shows the last cached snapshot.
          </div>
        ) : null}

        {error ? <div className="alert">{error}</div> : null}

        <div className="metric-grid">
          <div className="metric">
            <div className="metric-label">Google rating</div>
            <div className="metric-value">{reviews.summary.overallRating}</div>
            <div className="metric-sub">out of 5</div>
          </div>
          <div className="metric">
            <div className="metric-label">Review count</div>
            <div className="metric-value">
              {reviews.summary.totalReviews.toLocaleString()}
            </div>
          </div>
          <div className="metric">
            <div className="metric-label">Shown here</div>
            <div className="metric-value">{reviews.reviews.length}</div>
            <div className="metric-sub">
              {isLive ? "from Places API" : "from cache"}
            </div>
          </div>
          <div className="metric">
            <div className="metric-label">Source</div>
            <div className="metric-value" style={{ fontSize: "1.15rem" }}>
              Google
            </div>
            {reviews.summary.googleMapsUri ? (
              <div className="metric-sub">
                <a href={reviews.summary.googleMapsUri} target="_blank" rel="noreferrer">
                  Open in Maps
                </a>
              </div>
            ) : null}
          </div>
        </div>

        {reviews.summary.negativeThemes?.length ? (
          <div className="panel">
            <h2 className="section-title">Themes in recent text</h2>
            <ul className="theme-list">
              {reviews.summary.negativeThemes.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {categories.length > 0 ? (
          <div className="panel">
            <h2 className="section-title">Category mentions</h2>
            <div style={{ display: "grid", gap: 10, maxWidth: 460 }}>
              {categories.map(([name, count]) => (
                <div key={name} className="bar-row">
                  <span>{name}</span>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{ width: `${(count / maxCat) * 100}%` }}
                    />
                  </div>
                  <span className="muted">{count}</span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div className="panel">
          <h2 className="section-title">Reviews</h2>
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {reviews.reviews.map((r) => (
              <li key={r.id} className="review-item">
                <div className="review-meta">
                  {r.source} · {r.rating}/5 · {r.date || "—"} · {r.author}
                </div>
                {r.title ? <strong>{r.title}</strong> : null}
                <p className="review-body">{r.content}</p>
                {r.categories.length ? (
                  <div className="review-meta" style={{ marginTop: 6 }}>
                    {r.categories.join(" · ")}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </Shell>
  );
}
