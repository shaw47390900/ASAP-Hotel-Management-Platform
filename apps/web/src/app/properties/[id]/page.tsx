import Image from "next/image";
import { PropertyNav } from "@/components/PropertyNav";
import { Shell } from "@/components/Shell";
import { getProperty } from "@/lib/data";

export default async function PropertyOverviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const property = await getProperty(id);
  const hero = property.heroImage ?? "/properties/lgaap/exterior.png";

  return (
    <Shell>
      <PropertyNav
        propertyId={property.id}
        propertyName={property.name}
        hideTitle
      />
      <section className="reveal">
        <div className="hero">
          <Image
            src={hero}
            alt={`${property.name} exterior`}
            width={1600}
            height={900}
            priority
          />
          <div className="hero-overlay">
            <p className="hero-kicker">{property.city}, {property.state}</p>
            <h2 className="hero-title">{property.name}</h2>
            <p className="hero-sub">
              {property.address} · {property.tier} · Google {property.googleRating}
              /5
            </p>
          </div>
        </div>

        <div className="metric-grid">
          <div className="metric">
            <div className="metric-label">Google</div>
            <div className="metric-value">{property.googleRating}</div>
            <div className="metric-sub">
              {property.googleReviewCount.toLocaleString()} reviews
            </div>
          </div>
          <div className="metric">
            <div className="metric-label">Brand</div>
            <div className="metric-value" style={{ fontSize: "1.25rem" }}>
              {property.marriottCode ?? property.brand}
            </div>
            <div className="metric-sub">{property.brand}</div>
          </div>
          <div className="metric">
            <div className="metric-label">Search radius</div>
            <div className="metric-value">{property.searchRadiusKm}</div>
            <div className="metric-sub">km</div>
          </div>
        </div>

        <dl className="facts">
          <dt>Phone</dt>
          <dd>{property.phone}</dd>
          <dt>Website</dt>
          <dd>
            <a href={property.website} target="_blank" rel="noreferrer">
              Marriott overview
            </a>
          </dd>
          <dt>Coordinates</dt>
          <dd>
            {property.lat}, {property.lng}
          </dd>
        </dl>
      </section>
    </Shell>
  );
}
