import Link from "next/link";
import { Shell } from "@/components/Shell";
import { listProperties } from "@/lib/data";

export default async function HomePage() {
  const properties = await listProperties();

  return (
    <Shell>
      <section className="reveal">
        <p className="eyebrow">Property workspace</p>
        <h1 className="brand-mark">ASAP Asset Management Platform</h1>
      </section>

      <section className="reveal reveal-delay-1">
        <h2 className="section-title" style={{ marginTop: "2.4rem" }}>
          Properties
        </h2>
        <ul className="property-list">
          {properties.map((p) => (
            <li key={p.id}>
              <Link href={`/properties/${p.id}`} className="property-link">
                <div
                  className="property-thumb"
                  style={{
                    backgroundImage: p.heroImage
                      ? `url(${p.heroImage})`
                      : "linear-gradient(135deg,#1c3a52,#0b1520)",
                  }}
                />
                <div className="property-link-body">
                  <strong>{p.name}</strong>
                  <div className="property-meta">
                    {p.address}, {p.city}, {p.state} {p.zip}
                  </div>
                  <div className="property-meta">
                    <span className="chip chip-brass">{p.tier}</span>{" "}
                    Google {p.googleRating}/5 · {p.googleReviewCount.toLocaleString()}{" "}
                    reviews
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </Shell>
  );
}
