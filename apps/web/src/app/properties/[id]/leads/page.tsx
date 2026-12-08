import { LeadsExplorer } from "@/components/LeadsExplorer";
import { PropertyNav } from "@/components/PropertyNav";
import { Shell } from "@/components/Shell";
import { getProperty } from "@/lib/data";
import { getNearbyLeads } from "@/lib/leads";
import { formatWhen } from "@/lib/leads/meta";
import type { NearbyLeadsResult, SourceStatus } from "@/lib/leads/types";

export const dynamic = "force-dynamic";

const STATUS_LABEL: Record<SourceStatus["status"], string> = {
  ok: "Connected",
  error: "Error",
  not_configured: "Not configured",
};

export default async function LeadsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const property = await getProperty(id);

  let data: NearbyLeadsResult | null = null;
  let error: string | null = null;
  try {
    data = await getNearbyLeads(property);
  } catch (err) {
    error = err instanceof Error ? err.message : String(err);
  }

  return (
    <Shell>
      <PropertyNav propertyId={property.id} propertyName={property.name} />
      <section className="reveal">
        <p className="page-intro">
          Demand near {property.address}, {property.city}, {property.state} {property.zip} within
          about {Math.round(property.searchRadiusKm * 0.621371)} miles ({property.searchRadiusKm}{" "}
          km). Phase 1 uses a 90-day window for dated events, plus nearby companies for periodic
          meeting checks. Prefer leads with a real organizer or company. Sales can generate an
          email draft, send from their own mailbox, then mark Sent / Log reply in the browser.
        </p>

        {error ? (
          <div className="alert" role="alert">
            <strong>Could not load leads.</strong>
            <div className="alert-detail">{error}</div>
          </div>
        ) : null}

        {data ? (
          <>
            {data.mode === "sample" ? (
              <div className="alert" role="status">
                <strong>Showing sample data.</strong>
                <div className="alert-detail">
                  No live source is connected yet. Add a free Ticketmaster key as{" "}
                  <code>TICKETMASTER_API_KEY</code> in <code>apps/web/.env.local</code> and/or
                  enable official calendar feeds in{" "}
                  <code>data/properties/{property.id}/sources.json</code>, then restart the web
                  server.
                </div>
              </div>
            ) : null}

            <div className="panel">
              <h2 className="section-title">Sources</h2>
              <ul className="source-list">
                {data.sources.map((s) => (
                  <li key={s.id}>
                    <span className={s.status === "ok" ? "chip chip-brass" : "chip chip-warn"}>
                      {STATUS_LABEL[s.status]}
                    </span>{" "}
                    <strong>{s.label}</strong> — {s.count}{" "}
                    {s.type === "company"
                      ? s.count === 1
                        ? "company"
                        : "companies"
                      : s.count === 1
                        ? "event"
                        : "events"}
                    {s.message ? <span className="muted"> · {s.message}</span> : null}
                  </li>
                ))}
              </ul>
              {data.holidays.length > 0 ? (
                <p className="muted holiday-line">
                  <strong>Upcoming holidays:</strong>{" "}
                  {data.holidays
                    .slice(0, 6)
                    .map((h) => `${formatWhen(h.date)} ${h.name}`)
                    .join(" · ")}
                </p>
              ) : null}
            </div>

            <LeadsExplorer data={data} />
          </>
        ) : null}
      </section>
    </Shell>
  );
}
