import { InfoTip } from "@/components/InfoTip";
import { PropertyNav } from "@/components/PropertyNav";
import { Shell } from "@/components/Shell";
import { getPricing, getProperty } from "@/lib/data";
import { evaluateCompSetIndex } from "@ahm/domain";

const ROLE_HELP: Record<string, string> = {
  self: "This property — your hotel’s own BAR used as the baseline.",
  peer: "A nearby competitor used for comparison, but not treated as a market rate leader.",
  pricing_power:
    "A head hotel that tends to set market rates. When present, these comps are preferred when calculating the reference BAR and price index.",
};

export default async function PricingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const property = await getProperty(id);
  const pricing = await getPricing(id);

  const { referenceBar, index } = evaluateCompSetIndex({
    ownBar: pricing.own.bar,
    preferPricingPower: true,
    comps: pricing.comps.map((c) => ({
      compId: c.id,
      bar: c.bar,
      role: c.role,
    })),
  });

  const rows = [
    {
      id: "own",
      name: pricing.own.name,
      role: "self",
      distanceKm: 0,
      bar: pricing.own.bar,
    },
    ...pricing.comps.map((c) => ({
      id: c.id,
      name: c.name,
      role: c.role,
      distanceKm: c.distanceKm,
      bar: c.bar,
    })),
  ];

  return (
    <Shell>
      <PropertyNav propertyId={property.id} propertyName={property.name} />
      <section className="reveal">
        <p className="page-intro">
          Comp set BAR from local JSON (<code>asOf {pricing.asOf}</code>). Index
          prefers pricing-power hotels when present. Tap the{" "}
          <strong>i</strong> icons for definitions.
        </p>

        <div className="metric-grid">
          <div className="metric">
            <div className="metric-label">
              <InfoTip label="Own BAR">
                Best Available Rate for this hotel — the lowest unrestricted
                publicly offered room rate used for comparison.
              </InfoTip>
            </div>
            <div className="metric-value">${pricing.own.bar}</div>
          </div>
          <div className="metric">
            <div className="metric-label">
              <InfoTip label="Reference">
                Benchmark BAR from the competitive set. If any comps are marked
                pricing_power, only those hotels are averaged; otherwise all peers
                are averaged.
              </InfoTip>
            </div>
            <div className="metric-value">${referenceBar.toFixed(0)}</div>
          </div>
          <div className="metric">
            <div className="metric-label">
              <InfoTip label="Price index">
                Own BAR ÷ reference BAR. Below 100% means you are priced lower
                than the reference set; above 100% means higher.
              </InfoTip>
            </div>
            <div className="metric-value">{(index * 100).toFixed(1)}%</div>
            <div className="metric-sub">own ÷ reference</div>
          </div>
        </div>

        <div className="panel">
          <table className="data-table">
            <thead>
              <tr>
                <th>
                  <InfoTip label="Hotel">
                    Your property and nearby competitors included in this price
                    comparison.
                  </InfoTip>
                </th>
                <th>
                  <InfoTip label="Role">
                    self = this hotel; peer = normal competitor; pricing_power =
                    market rate leader used preferentially for the reference BAR.
                  </InfoTip>
                </th>
                <th>
                  <InfoTip label="Distance">
                    Approximate distance from this property to the competitor.
                  </InfoTip>
                </th>
                <th>
                  <InfoTip label="BAR">
                    Best Available Rate (USD) for a comparable stay date / room
                    type from the local pricing feed.
                  </InfoTip>
                </th>
                <th>
                  <InfoTip label="vs own">
                    How much higher or lower the competitor’s BAR is versus your
                    own BAR (percent difference).
                  </InfoTip>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.name}</td>
                  <td>
                    <span
                      className={
                        r.role === "pricing_power" ? "chip chip-brass" : "chip"
                      }
                    >
                      <InfoTip label={r.role}>
                        {ROLE_HELP[r.role] ?? "Competitive-set role for this hotel."}
                      </InfoTip>
                    </span>
                  </td>
                  <td>{r.id === "own" ? "—" : `${r.distanceKm} km`}</td>
                  <td>${r.bar}</td>
                  <td>
                    {r.id === "own"
                      ? "—"
                      : `${(((r.bar - pricing.own.bar) / pricing.own.bar) * 100).toFixed(1)}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </Shell>
  );
}
