"use client";

import dynamic from "next/dynamic";
import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  CATEGORY_META,
  SALES_STATUS_META,
  TIER_META,
  datePart,
  formatDistance,
  formatWhen,
  groupKey,
} from "@/lib/leads/meta";
import { loadProgress } from "@/lib/leads/salesProgress";
import type {
  EventLead,
  FitTier,
  LeadCategory,
  NearbyLeadsResult,
  VenueGroup,
} from "@/lib/leads/types";
import { LeadSalesPanel } from "./LeadSalesPanel";

const PAGE_SIZE = 50;

function milesLabel(km: number): string {
  return `${Math.round(km * 0.621371)} mi`;
}

const LeadsMap = dynamic(() => import("./LeadsMap"), {
  ssr: false,
  loading: () => (
    <div className="leads-map leads-map--loading" role="status">
      Loading map…
    </div>
  ),
});

type View = "list" | "map";
type SortKey = "date" | "distance" | "fit";
type RangeKey = "all" | "30" | "60" | "90";
type DemandFilter = "all" | "outreach" | "demand";

function capacityLabel(capacity: number | null | undefined): string | null {
  if (capacity === null || capacity === undefined) return null;
  return `about ${capacity.toLocaleString("en-US")} seats`;
}

function whenLabel(lead: EventLead): string {
  if (lead.demandKind === "periodic") return "Periodic check";
  const start = formatWhen(lead.startsAt);
  if (!lead.endsAt) return start;
  const end = formatWhen(lead.endsAt);
  return end === start ? start : `${start} – ${end}`;
}

function contactLabel(lead: EventLead): string {
  switch (lead.emailStatus) {
    case "not_found":
      return "No public email found";
    case "no_public_page":
      return "No public contact page";
    case "not_checked":
      return "Not checked";
    default:
      return "No public email";
  }
}

function maxScore(lead: EventLead): number {
  return Math.max(lead.fit.rooms, lead.fit.meeting, lead.fit.banquet);
}

function TierChip({ tier }: { tier: FitTier }) {
  const cls = tier === "hot" ? "chip chip-hot" : tier === "warm" ? "chip chip-brass" : "chip";
  return <span className={cls}>{TIER_META[tier].label}</span>;
}

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

export function LeadsExplorer({ data }: { data: NearbyLeadsResult }) {
  const [view, setView] = useState<View>("list");
  const [radius, setRadius] = useState(data.radiusKm);
  const [category, setCategory] = useState<LeadCategory | "all">("all");
  const [source, setSource] = useState("all");
  const [tier, setTier] = useState<FitTier | "all">("all");
  const [range, setRange] = useState<RangeKey>("all");
  const [demand, setDemand] = useState<DemandFilter>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("date");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [salesLeadId, setSalesLeadId] = useState<string | null>(null);
  const [statusTick, setStatusTick] = useState(0);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [focusPanel, setFocusPanel] = useState(false);
  const panelHeadingRef = useRef<HTMLHeadingElement | null>(null);

  const categories = useMemo(
    () => [...new Set(data.leads.map((l) => l.category))],
    [data.leads],
  );
  const sourceOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const l of data.leads) for (const s of l.sources) map.set(s.id, s.label);
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [data.leads]);

  const filtered = useMemo(() => {
    const cutoff =
      range === "all" ? null : data.cutoffs[`d${range}` as "d30" | "d60" | "d90"];
    const q = query.trim().toLowerCase();
    const rows = data.leads.filter((l) => {
      if (l.distanceKm !== null && l.distanceKm > radius) return false;
      if (category !== "all" && l.category !== category) return false;
      if (tier !== "all" && l.fit.tier !== tier) return false;
      if (source !== "all" && !l.sources.some((s) => s.id === source)) return false;
      if (demand === "outreach" && !l.outreach) return false;
      if (demand === "demand" && l.outreach) return false;
      if (cutoff && l.demandKind === "dated") {
        const d = datePart(l.startsAt);
        if (d !== null && d > cutoff) return false;
      }
      if (q) {
        const hay = `${l.name} ${l.venue ?? ""} ${l.organizer ?? ""} ${l.why ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (sort === "distance") {
      rows.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
    } else if (sort === "fit") {
      rows.sort(
        (a, b) =>
          TIER_META[a.fit.tier].order - TIER_META[b.fit.tier].order ||
          maxScore(b) - maxScore(a),
      );
    }
    return rows;
  }, [data.leads, data.cutoffs, radius, category, tier, source, range, demand, query, sort]);

  const mappable = filtered.filter((l) => l.lat !== null && l.lng !== null);
  const unmapped = filtered.length - mappable.length;
  const hotCount = filtered.filter((l) => l.fit.tier === "hot").length;
  const outreachCount = filtered.filter((l) => l.outreach).length;
  const selected = filtered.find((l) => l.id === selectedId) ?? null;

  // One map marker per venue; leads are already sorted by the chosen order.
  const groups = useMemo<VenueGroup[]>(() => {
    const byKey = new Map<string, VenueGroup>();
    for (const l of filtered) {
      if (l.lat === null || l.lng === null) continue;
      const key = groupKey(l.lat, l.lng);
      const existing = byKey.get(key);
      if (existing) existing.leads.push(l);
      else byKey.set(key, { key, lat: l.lat, lng: l.lng, venue: l.venue, leads: [l] });
    }
    return [...byKey.values()];
  }, [filtered]);
  const selectedGroup = groups.find((g) => g.key === selectedKey) ?? null;
  const shown = filtered.slice(0, visible);

  // Start from the first page whenever the filters change the result set.
  useEffect(() => {
    setVisible(PAGE_SIZE);
  }, [filtered]);

  // After "Show on map" from the table, move focus to the details panel so the change is announced.
  useEffect(() => {
    if (focusPanel && view === "map" && selectedGroup) {
      panelHeadingRef.current?.focus();
      setFocusPanel(false);
    }
  }, [focusPanel, view, selectedGroup]);

  const filtersActive =
    radius !== data.radiusKm ||
    category !== "all" ||
    source !== "all" ||
    tier !== "all" ||
    range !== "all" ||
    demand !== "all" ||
    query !== "";

  function resetFilters() {
    setRadius(data.radiusKm);
    setCategory("all");
    setSource("all");
    setTier("all");
    setRange("all");
    setDemand("all");
    setQuery("");
  }

  function salesStatusLabel(leadId: string): string {
    // statusTick forces a re-read after the Sales panel writes to localStorage.
    void statusTick;
    if (typeof window === "undefined") return SALES_STATUS_META.new.label;
    return SALES_STATUS_META[loadProgress(data.propertyId, leadId).status].label;
  }

  function showOnMap(lead: EventLead) {
    if (lead.lat === null || lead.lng === null) return;
    setSelectedId(lead.id);
    setSelectedKey(groupKey(lead.lat, lead.lng));
    setView("map");
    setFocusPanel(true);
  }

  function selectGroup(key: string) {
    setSelectedKey(key);
    const group = groups.find((g) => g.key === key);
    setSelectedId(group && group.leads.length === 1 ? group.leads[0].id : null);
  }

  function clearSelection() {
    setSelectedKey(null);
    setSelectedId(null);
  }

  return (
    <div className="explorer">
      <div className="panel">
        <form className="controls" onSubmit={(e) => e.preventDefault()} aria-label="Lead filters">
          <div className="field field-wide">
            <label htmlFor="lead-radius">
              Search radius:{" "}
              <output htmlFor="lead-radius">
                {milesLabel(radius)} ({radius} km)
              </output>
            </label>
            <input
              id="lead-radius"
              type="range"
              min={1}
              max={data.radiusKm}
              step={1}
              value={radius}
              aria-valuetext={`${milesLabel(radius)}, ${radius} kilometers`}
              onChange={(e) => setRadius(Number(e.target.value))}
            />
          </div>

          <div className="field">
            <label htmlFor="lead-search">Search</label>
            <input
              id="lead-search"
              type="search"
              value={query}
              placeholder="Event, venue or organizer"
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="lead-category">Category</label>
            <select
              id="lead-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as LeadCategory | "all")}
            >
              <option value="all">All categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_META[c].label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="lead-tier">Fit</label>
            <select
              id="lead-tier"
              value={tier}
              onChange={(e) => setTier(e.target.value as FitTier | "all")}
            >
              <option value="all">All fit levels</option>
              <option value="hot">Hot</option>
              <option value="warm">Warm</option>
              <option value="nurture">Nurture</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="lead-source">Source</label>
            <select id="lead-source" value={source} onChange={(e) => setSource(e.target.value)}>
              <option value="all">All sources</option>
              {sourceOptions.map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="lead-range">Date range</label>
            <select
              id="lead-range"
              value={range}
              onChange={(e) => setRange(e.target.value as RangeKey)}
            >
              <option value="all">Full window ({data.horizonDays} days)</option>
              <option value="30">Next 30 days</option>
              <option value="60">Next 60 days</option>
              <option value="90">Next 90 days</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="lead-demand">Lead type</label>
            <select
              id="lead-demand"
              value={demand}
              onChange={(e) => setDemand(e.target.value as DemandFilter)}
            >
              <option value="all">Outreach + demand signals</option>
              <option value="outreach">Outreach (has organizer/company)</option>
              <option value="demand">Demand signals only</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="lead-sort">Sort by</label>
            <select id="lead-sort" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
              <option value="date">Date</option>
              <option value="distance">Distance</option>
              <option value="fit">Fit (hot first)</option>
            </select>
          </div>

          <div className="field field-actions">
            <button type="button" className="btn" onClick={resetFilters} disabled={!filtersActive}>
              Reset filters
            </button>
          </div>
        </form>

        <div className="explorer-bar">
          <p className="explorer-summary" role="status" aria-live="polite">
            <strong>{filtered.length}</strong> of {data.leads.length} leads within{" "}
            {milesLabel(radius)}
            {" · "}
            {outreachCount} outreach
            {" · "}
            {hotCount} hot fit
            {" · "}
            {data.horizonDays}-day window
          </p>
          <div className="segmented" role="group" aria-label="Leads view">
            <button
              type="button"
              className="segmented-btn"
              aria-pressed={view === "list"}
              onClick={() => setView("list")}
            >
              List
            </button>
            <button
              type="button"
              className="segmented-btn"
              aria-pressed={view === "map"}
              onClick={() => setView("map")}
            >
              Map
            </button>
          </div>
        </div>
      </div>

      {view === "map" ? (
        <section className="panel" aria-labelledby="map-heading">
          <h2 className="section-title" id="map-heading">
            Map of nearby events
          </h2>
          <p className="muted map-note">
            {mappable.length} events at {groups.length}{" "}
            {groups.length === 1 ? "location" : "locations"} within {radius} km of{" "}
            {data.propertyName}. A number on a marker is how many events happen at that location.
            {unmapped > 0
              ? ` ${unmapped} more ${unmapped === 1 ? "event has" : "events have"} no map location and appear only in the table below.`
              : ""}{" "}
            The table below lists the same events.
          </p>

          <div className="map-layout">
            <div className="map-col">
              <LeadsMap
                hotel={{ name: data.propertyName, lat: data.lat, lng: data.lng }}
                radiusKm={radius}
                groups={groups}
                selectedKey={selectedKey}
                onSelectGroup={selectGroup}
              />
              <ul className="legend" aria-label="Map legend">
                <li>
                  <span className="hotel-pin hotel-pin--legend" aria-hidden="true">H</span> Hotel
                  (dashed circle = search radius)
                </li>
                <li>
                  <span className="lead-pin lead-pin--hot lead-pin--legend" aria-hidden="true" /> Hot fit
                </li>
                <li>
                  <span className="lead-pin lead-pin--warm lead-pin--legend" aria-hidden="true" /> Warm fit
                </li>
                <li>
                  <span className="lead-pin lead-pin--nurture lead-pin--legend" aria-hidden="true" /> Nurture
                </li>
                <li>
                  Single event: letter = category:{" "}
                  {categories.map((c) => `${CATEGORY_META[c].letter} ${CATEGORY_META[c].label}`).join(", ")}
                </li>
              </ul>
            </div>

            <aside className="map-panel" aria-label="Selected location and event details">
              <h3 className="map-panel-title" tabIndex={-1} ref={panelHeadingRef}>
                {selected
                  ? selected.name
                  : selectedGroup
                    ? `${selectedGroup.venue ?? "Location"}: ${selectedGroup.leads.length} events`
                    : "No location selected"}
              </h3>
              {selectedGroup && selectedGroup.leads.length > 1 ? (
                <>
                  <p className="muted map-note" id="group-list-label">
                    Events at this location, in table order. Choose one to see details.
                  </p>
                  <ul className="group-list" aria-labelledby="group-list-label">
                    {selectedGroup.leads.map((l) => (
                      <li key={l.id}>
                        <button
                          type="button"
                          className="group-item"
                          aria-current={l.id === selected?.id ? "true" : undefined}
                          onClick={() => setSelectedId(l.id)}
                        >
                          <span className="group-item-when">{formatWhen(l.startsAt)}</span>
                          <span className="group-item-name">{l.name}</span>
                          <span className="group-item-tier">{TIER_META[l.fit.tier].label}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
              {selected ? (
                <>
                  <dl className="facts facts-compact">
                    <dt>When</dt>
                    <dd>{whenLabel(selected)}</dd>
                    <dt>Venue</dt>
                    <dd>
                      {selected.venue ?? "—"}
                      {capacityLabel(selected.capacity) ? `, ${capacityLabel(selected.capacity)}` : ""}
                    </dd>
                    <dt>Distance</dt>
                    <dd>{formatDistance(selected.distanceKm)}</dd>
                    <dt>Category</dt>
                    <dd>{CATEGORY_META[selected.category].label}</dd>
                    <dt>Fit</dt>
                    <dd>
                      <TierChip tier={selected.fit.tier} /> Rooms {selected.fit.rooms} · Meeting{" "}
                      {selected.fit.meeting} · Banquet {selected.fit.banquet}
                    </dd>
                    <dt>Why</dt>
                    <dd>{selected.fit.rationale}</dd>
                    <dt>Organizer</dt>
                    <dd>
                      {selected.organizer ?? "—"}
                      {!selected.outreach ? (
                        <div className="muted">Demand signal — no outreach buyer yet</div>
                      ) : null}
                    </dd>
                    {selected.why ? (
                      <>
                        <dt>Account note</dt>
                        <dd>{selected.why}</dd>
                      </>
                    ) : null}
                    <dt>Contact</dt>
                    <dd>
                      {selected.publicEmail ? (
                        <a href={`mailto:${selected.publicEmail}`}>{selected.publicEmail}</a>
                      ) : (
                        <span className="muted">{contactLabel(selected)}</span>
                      )}
                    </dd>
                    <dt>Sources</dt>
                    <dd>
                      {selected.sources.map((s, i) => (
                        <span key={s.id}>
                          {i > 0 ? ", " : ""}
                          {s.url ? <ExternalLink href={s.url}>{s.label}</ExternalLink> : s.label}
                        </span>
                      ))}
                    </dd>
                  </dl>
                  {selected.outreach ? <LeadSalesPanel lead={selected} data={data} /> : null}
                </>
              ) : selectedGroup ? null : (
                <p className="muted">
                  Select a marker (Enter or Space on a focused marker) or choose “Show on map” in
                  the table to see event details here.
                </p>
              )}
              {selectedGroup ? (
                <button type="button" className="btn" onClick={clearSelection}>
                  Clear selection
                </button>
              ) : null}
            </aside>
          </div>
        </section>
      ) : null}

      <div className="panel">
        <div
          className="table-scroll"
          role="region"
          aria-label="Nearby event leads, scrollable table"
          tabIndex={0}
        >
          <table className="data-table lead-table">
            <caption className="sr-only">
              Nearby events that may create room, meeting or banquet demand
            </caption>
            <thead>
              <tr>
                <th scope="col">Lead</th>
                <th scope="col">When</th>
                <th scope="col">Venue / address</th>
                <th scope="col">Distance</th>
                <th scope="col">Fit</th>
                <th scope="col">Organizer / company</th>
                <th scope="col">Sources</th>
                <th scope="col">Sales</th>
                <th scope="col">Map</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="muted">
                    No leads match the current filters.
                  </td>
                </tr>
              ) : null}
              {shown.map((lead) => {
                const hasCoords = lead.lat !== null && lead.lng !== null;
                const isSelected = lead.id === selected?.id;
                const salesOpen = salesLeadId === lead.id;
                return (
                  <Fragment key={lead.id}>
                    <tr className={isSelected ? "row-selected" : undefined}>
                      <td>
                        {isSelected ? <span className="sr-only">Selected on map: </span> : null}
                        {lead.sourceUrl ? (
                          <ExternalLink href={lead.sourceUrl}>{lead.name}</ExternalLink>
                        ) : (
                          lead.name
                        )}
                        <div className="chip-row">
                          <span className="chip">{CATEGORY_META[lead.category].label}</span>
                          <span className="chip">
                            {lead.outreach ? "Outreach" : "Demand signal"}
                          </span>
                        </div>
                        {lead.why ? <div className="metric-sub">{lead.why}</div> : null}
                      </td>
                      <td>{whenLabel(lead)}</td>
                      <td>
                        {lead.venue ?? "—"}
                        {lead.address ? <div className="metric-sub">{lead.address}</div> : null}
                        {capacityLabel(lead.capacity) ? (
                          <div className="metric-sub">{capacityLabel(lead.capacity)}</div>
                        ) : null}
                      </td>
                      <td>{formatDistance(lead.distanceKm)}</td>
                      <td>
                        <TierChip tier={lead.fit.tier} />
                        <div className="metric-sub">
                          Rooms {lead.fit.rooms} · Meeting {lead.fit.meeting} · Banquet{" "}
                          {lead.fit.banquet}
                        </div>
                        <div className="metric-sub">{lead.fit.rationale}</div>
                      </td>
                      <td>
                        <div>{lead.organizer ?? "—"}</div>
                        {lead.publicEmail ? (
                          <a href={`mailto:${lead.publicEmail}`}>{lead.publicEmail}</a>
                        ) : (
                          <span className="muted">{contactLabel(lead)}</span>
                        )}
                      </td>
                      <td>
                        <div className="chip-row">
                          {lead.sources.map((s) => (
                            <span className="chip" key={s.id}>
                              {s.label}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td>
                        {lead.outreach ? (
                          <button
                            type="button"
                            className="btn btn-small"
                            aria-expanded={salesOpen}
                            onClick={() => {
                              setSalesLeadId(salesOpen ? null : lead.id);
                              setStatusTick((n) => n + 1);
                            }}
                          >
                            {salesStatusLabel(lead.id)}
                            <span className="sr-only"> — open Sales panel for {lead.name}</span>
                          </button>
                        ) : (
                          <span className="muted">Signal only</span>
                        )}
                      </td>
                      <td>
                        {hasCoords ? (
                          <button
                            type="button"
                            className="btn btn-small"
                            onClick={() => showOnMap(lead)}
                          >
                            Show on map
                            <span className="sr-only"> for {lead.name}</span>
                          </button>
                        ) : (
                          <span className="muted">No map location</span>
                        )}
                      </td>
                    </tr>
                    {salesOpen ? (
                      <tr className="sales-row">
                        <td colSpan={9}>
                          <LeadSalesPanel
                            lead={lead}
                            data={data}
                            onChange={() => setStatusTick((n) => n + 1)}
                          />
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        {filtered.length > PAGE_SIZE ? (
          <div className="pager">
            <p className="muted" role="status" aria-live="polite">
              Showing {shown.length} of {filtered.length} leads.
            </p>
            {shown.length < filtered.length ? (
              <button type="button" className="btn" onClick={() => setVisible((v) => v + PAGE_SIZE)}>
                Show {Math.min(PAGE_SIZE, filtered.length - shown.length)} more
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
