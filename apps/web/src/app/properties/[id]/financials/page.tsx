import { PropertyNav } from "@/components/PropertyNav";
import { Shell } from "@/components/Shell";
import { getFinancials, getProperty } from "@/lib/data";
import { formatPct, formatUsd, pctChange } from "@/lib/finance";

export default async function FinancialsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const property = await getProperty(id);
  const financials = await getFinancials(id);
  const latest = financials.periods[financials.periods.length - 1];
  if (!latest) {
    throw new Error("No financial periods in mock data");
  }

  const series = financials.periods;
  const maxRevpar = Math.max(...series.map((p) => p.revpar));
  const maxOcc = Math.max(...series.map((p) => p.occupancyPct));
  const maxGoppar = Math.max(...series.map((p) => p.goppar));

  return (
    <Shell>
      <PropertyNav propertyId={property.id} propertyName={property.name} />
      <section className="reveal">
        <p className="page-intro">
          Hotel operating KPIs modeled on industry standards (Occupancy, ADR,
          RevPAR, TRevPAR, GOPPAR, flow-through, payroll %, F&amp;B margin).{" "}
          {financials.note}
        </p>

        <div className="metric-grid">
          {[
            {
              label: "Occupancy",
              value: `${latest.occupancyPct.toFixed(1)}%`,
              sub: "rooms sold ÷ available",
            },
            {
              label: "ADR",
              value: formatUsd(latest.adr),
              sub: "rooms revenue ÷ rooms sold",
            },
            {
              label: "RevPAR",
              value: formatUsd(latest.revpar),
              sub: "ADR × occupancy",
            },
            {
              label: "TRevPAR",
              value: formatUsd(latest.trevpar),
              sub: "total revenue ÷ available rooms",
            },
            {
              label: "GOPPAR",
              value: formatUsd(latest.goppar),
              sub: "GOP ÷ available rooms",
            },
            {
              label: "GOP margin",
              value: `${latest.gopMarginPct.toFixed(1)}%`,
              sub: formatUsd(latest.gop),
            },
            {
              label: "NOI margin",
              value: `${latest.noiMarginPct.toFixed(1)}%`,
              sub: formatUsd(latest.noi),
            },
            {
              label: "EBITDA margin",
              value: `${latest.ebitdaMarginPct.toFixed(1)}%`,
              sub: formatUsd(latest.ebitda),
            },
            {
              label: "Payroll %",
              value: `${latest.payrollPct.toFixed(1)}%`,
              sub: "of total revenue",
            },
            {
              label: "F&B profit %",
              value: `${latest.fbMarginPct.toFixed(1)}%`,
              sub: formatUsd(latest.fbProfit),
            },
            {
              label: "CPOR",
              value: `$${latest.costPerOccupiedRoom.toFixed(1)}`,
              sub: "cost per occupied room",
            },
            {
              label: "Flow-through",
              value:
                latest.flowThroughPct === null
                  ? "—"
                  : `${latest.flowThroughPct.toFixed(1)}%`,
              sub: "Δ GOP ÷ Δ revenue",
            },
          ].map((k) => (
            <div key={k.label} className="metric">
              <div className="metric-label">{k.label}</div>
              <div className="metric-value" style={{ fontSize: "1.35rem" }}>
                {k.value}
              </div>
              <div className="metric-sub">{k.sub}</div>
            </div>
          ))}
        </div>

        <div className="panel">
          <h2 className="section-title">Revenue mix — {latest.month}</h2>
          <div className="metric-grid">
            <div className="metric">
              <div className="metric-label">Rooms</div>
              <div className="metric-value" style={{ fontSize: "1.25rem" }}>
                {formatUsd(latest.roomsRevenue)}
              </div>
              <div className="metric-sub">
                {((latest.roomsRevenue / latest.revenue) * 100).toFixed(1)}% of
                total
              </div>
            </div>
            <div className="metric">
              <div className="metric-label">F&amp;B</div>
              <div className="metric-value" style={{ fontSize: "1.25rem" }}>
                {formatUsd(latest.fbRevenue)}
              </div>
              <div className="metric-sub">
                {((latest.fbRevenue / latest.revenue) * 100).toFixed(1)}% of total
              </div>
            </div>
            <div className="metric">
              <div className="metric-label">Other</div>
              <div className="metric-value" style={{ fontSize: "1.25rem" }}>
                {formatUsd(latest.otherRevenue)}
              </div>
              <div className="metric-sub">
                {((latest.otherRevenue / latest.revenue) * 100).toFixed(1)}% of
                total
              </div>
            </div>
            <div className="metric">
              <div className="metric-label">Total revenue</div>
              <div className="metric-value" style={{ fontSize: "1.25rem" }}>
                {formatUsd(latest.revenue)}
              </div>
              <div className="metric-sub">{latest.month}</div>
            </div>
          </div>
        </div>

        <div className="panel">
          <h2 className="section-title">6-month RevPAR</h2>
          <div className="chart">
            {series.map((p, i) => (
              <div key={p.month} className="chart-col">
                <div
                  className="chart-bar chart-bar-sky"
                  title={`$${p.revpar}`}
                  style={{
                    height: `${(p.revpar / maxRevpar) * 130}px`,
                    animationDelay: `${i * 70}ms`,
                  }}
                />
                <div className="chart-label">{p.month.slice(5)}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="panel">
          <h2 className="section-title">Occupancy vs GOPPAR</h2>
          <div className="chart">
            {series.map((p, i) => (
              <div key={`occ-${p.month}`} className="chart-col">
                <div className="chart-pair">
                  <div
                    className="chart-bar chart-bar-sky"
                    title={`Occupancy ${p.occupancyPct}%`}
                    style={{
                      height: `${(p.occupancyPct / maxOcc) * 130}px`,
                      animationDelay: `${i * 70}ms`,
                    }}
                  />
                  <div
                    className="chart-bar chart-bar-amber"
                    title={`GOPPAR $${p.goppar}`}
                    style={{
                      height: `${(p.goppar / maxGoppar) * 130}px`,
                      animationDelay: `${i * 70 + 40}ms`,
                    }}
                  />
                </div>
                <div className="chart-label">{p.month.slice(5)}</div>
              </div>
            ))}
          </div>
          <div className="chart-legend">
            <span className="chart-legend-item">
              <span
                className="chart-legend-swatch"
                style={{ background: "#5b8fad" }}
              />
              Occupancy
            </span>
            <span className="chart-legend-item">
              <span
                className="chart-legend-swatch"
                style={{ background: "#c9892f" }}
              />
              GOPPAR
            </span>
          </div>
        </div>

        {financials.kpiDefinitions?.length ? (
          <div className="panel">
            <h2 className="section-title">KPI definitions</h2>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Metric</th>
                  <th>Formula</th>
                </tr>
              </thead>
              <tbody>
                {financials.kpiDefinitions.map((k) => (
                  <tr key={k.key}>
                    <td>{k.label}</td>
                    <td className="muted">{k.formula}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        <div className="panel">
          <h2 className="section-title">Expense variance — {latest.month}</h2>
          <table className="data-table">
            <thead>
              <tr>
                <th>Category</th>
                <th>Actual</th>
                <th>vs PY</th>
                <th>vs Budget</th>
                <th>Flag</th>
              </tr>
            </thead>
            <tbody>
              {latest.expenses.map((e) => {
                const yoy = pctChange(e.actual, e.priorYear);
                const bud = pctChange(e.actual, e.budget);
                const over =
                  (yoy !== null && yoy >= 10) || (bud !== null && bud >= 10);
                return (
                  <tr key={e.glCode}>
                    <td>{e.category}</td>
                    <td>{formatUsd(e.actual)}</td>
                    <td>{formatPct(yoy)}</td>
                    <td>{formatPct(bud)}</td>
                    <td>
                      {over ? (
                        <span className="chip chip-warn">yellow</span>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </Shell>
  );
}
