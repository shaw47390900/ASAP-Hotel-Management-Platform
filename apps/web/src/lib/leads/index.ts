import { readOptionalJson } from "@/lib/data";
import type { Property } from "@/lib/types";
import {
  SourceNotConfigured,
  type RawEvent,
  type SearchContext,
} from "./adapters";
import { dedupe } from "./dedupe";
import { canProbe, findPublicEmail } from "./emails";
import { scoreFit } from "./fit";
import { haversineKm } from "./geo";
import { datePart } from "./meta";
import { fetchCompanies, type CompanySourceConfig } from "./sources/company";
import { fetchEspn, type EspnSourceConfig } from "./sources/espn";
import { fetchHolidays } from "./sources/holidays";
import { fetchIcalSource, type IcalSourceConfig } from "./sources/ical";
import { fetchManual, type ManualSourceConfig } from "./sources/manual";
import { fetchMlb, type MlbSourceConfig } from "./sources/mlb";
import { fetchNhl, type NhlSourceConfig } from "./sources/nhl";
import { fetchSample } from "./sources/sample";
import { fetchTicketmaster, TICKETMASTER_SOURCE } from "./sources/ticketmaster";
import { fetchTribe, type TribeSourceConfig } from "./sources/tribe";
import type {
  EventLead,
  HolidayInfo,
  NearbyLeadsResult,
  SourceStatus,
  SourceType,
} from "./types";
import { findVenue } from "./venues";

/** Phase 1 default; override per hotel with sources.json "horizonDays". */
const DEFAULT_HORIZON_DAYS = 90;
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_EMAIL_LOOKUPS = 30;
const EMAIL_CONCURRENCY = 8;
/** Page render waits at most this long for contact lookups; the rest finish in the background. */
const EMAIL_DEADLINE_MS = 10_000;

export type SourceConfig =
  | IcalSourceConfig
  | MlbSourceConfig
  | NhlSourceConfig
  | EspnSourceConfig
  | TribeSourceConfig
  | ManualSourceConfig
  | CompanySourceConfig;

interface SourcesFile {
  /** IANA zone of the hotel market, used to show game times in local time. */
  timeZone?: string;
  /** How many days ahead to pull dated events (Phase 1: 90). */
  horizonDays?: number;
  sources?: SourceConfig[];
}

const globalCache = globalThis as unknown as {
  __leadsCache?: Map<string, { at: number; data: NearbyLeadsResult }>;
};
const cache = (globalCache.__leadsCache ??= new Map());

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * 86_400_000);
}

async function runPool<T>(items: T[], limit: number, fn: (item: T) => Promise<void>) {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const item = items[next++];
      await fn(item);
    }
  });
  await Promise.all(workers);
}

function errorMessage(err: unknown): string {
  if (err instanceof Error) {
    return err.name === "AbortError" ? "Request timed out" : err.message;
  }
  return String(err);
}

function statusType(cfg: SourceConfig): SourceType {
  switch (cfg.type) {
    case "ical":
      return cfg.sourceType ?? "calendar";
    case "tribe":
      return cfg.sourceType ?? "venue";
    case "manual":
      return "curated";
    case "company":
      return "company";
    default:
      return "league";
  }
}

function runSource(cfg: SourceConfig, ctx: SearchContext): Promise<RawEvent[]> {
  switch (cfg.type) {
    case "ical":
      return fetchIcalSource(cfg, ctx);
    case "mlb":
      return fetchMlb(cfg, ctx);
    case "nhl":
      return fetchNhl(cfg, ctx);
    case "espn":
      return fetchEspn(cfg, ctx);
    case "tribe":
      return fetchTribe(cfg, ctx);
    case "manual":
      return fetchManual(cfg, ctx);
    case "company":
      return fetchCompanies(cfg, ctx);
    default:
      return Promise.reject(new Error(`Unknown source type: ${(cfg as { type: string }).type}`));
  }
}

function isOutreach(e: RawEvent): boolean {
  if (e.category === "company") return Boolean(e.organizer);
  if (e.source.type === "league") return false;
  if (e.source.type === "sample") return Boolean(e.organizer);
  return Boolean(e.organizer && e.organizer.trim());
}

function demandKind(e: RawEvent): EventLead["demandKind"] {
  return e.category === "company" || e.source.type === "company" ? "periodic" : "dated";
}

export async function getNearbyLeads(property: Property): Promise<NearbyLeadsResult> {
  // Bump version whenever NearbyLeadsResult shape or Phase defaults change.
  const cacheKey = `v4|${property.id}|${process.env.TICKETMASTER_API_KEY ? "tm" : "notm"}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.data;

  const config = await readOptionalJson<SourcesFile>(`properties/${property.id}/sources.json`);
  const horizonDays =
    typeof config?.horizonDays === "number" && config.horizonDays > 0
      ? Math.round(config.horizonDays)
      : DEFAULT_HORIZON_DAYS;

  const now = new Date();
  const today = isoDate(now);
  const ctx: SearchContext = {
    propertyId: property.id,
    lat: property.lat,
    lng: property.lng,
    radiusKm: property.searchRadiusKm,
    country: property.country || "US",
    timeZone: config?.timeZone ?? "America/New_York",
    window: { from: today, to: isoDate(addDays(now, horizonDays)) },
  };

  const configured = (config?.sources ?? []).filter((s) => s.enabled !== false);

  const statuses: SourceStatus[] = [];
  const raw: RawEvent[] = [];

  const jobs: Array<Promise<void>> = [
    (async () => {
      try {
        const events = await fetchTicketmaster(ctx);
        raw.push(...events);
        statuses.push({ ...TICKETMASTER_SOURCE, status: "ok", count: events.length });
      } catch (err) {
        statuses.push({
          ...TICKETMASTER_SOURCE,
          status: err instanceof SourceNotConfigured ? "not_configured" : "error",
          count: 0,
          message: errorMessage(err),
        });
      }
    })(),
    ...configured.map(async (cfg) => {
      const base = { id: cfg.id, label: cfg.label, type: statusType(cfg) };
      try {
        const events = await runSource(cfg, ctx);
        raw.push(...events);
        statuses.push({ ...base, status: "ok", count: events.length });
      } catch (err) {
        statuses.push({ ...base, status: "error", count: 0, message: errorMessage(err) });
      }
    }),
  ];

  let holidays: HolidayInfo[] = [];
  jobs.push(
    (async () => {
      try {
        holidays = await fetchHolidays(ctx);
      } catch {
        holidays = [];
      }
    })(),
  );

  await Promise.all(jobs);

  const liveOk = statuses.some((s) => s.status === "ok" && s.count >= 0 && s.type !== "sample");
  // "ok" with 0 still counts as live (e.g. Mets off-season) if any configured source ran.
  const anyLive = statuses.some((s) => s.status === "ok" && s.id !== "sample");
  let events = raw;
  if (!anyLive) {
    events = await fetchSample(property.id);
    statuses.push({
      id: "sample",
      label: "Sample data",
      type: "sample",
      status: "ok",
      count: events.length,
      message: "Demo data shown because no live source is configured or reachable.",
    });
  } else {
    events = events.filter((e) => {
      if (e.category === "company" || e.source.type === "company") return true;
      const last = datePart(e.endsAt) ?? datePart(e.startsAt);
      return last === null || last >= today;
    });
  }

  for (const e of events) {
    const reg = findVenue(e.venue);
    if (!reg) continue;
    e.lat ??= reg.lat;
    e.lng ??= reg.lng;
    e.capacity ??= reg.capacity;
    e.address ??= reg.address;
  }

  const merged = dedupe(events);

  const leads: EventLead[] = [];
  for (const e of merged) {
    const distanceKm =
      e.lat !== null && e.lng !== null
        ? haversineKm(property.lat, property.lng, e.lat, e.lng)
        : null;
    if (distanceKm !== null && distanceKm > ctx.radiusKm) continue;

    leads.push({
      id: e.id,
      name: e.name,
      startsAt: e.startsAt,
      endsAt: e.endsAt,
      venue: e.venue,
      address: e.address,
      lat: e.lat,
      lng: e.lng,
      distanceKm: distanceKm === null ? null : Math.round(distanceKm * 10) / 10,
      capacity: e.capacity,
      category: e.category,
      demandKind: demandKind(e),
      outreach: isOutreach(e),
      organizer: e.organizer,
      why: e.why ?? null,
      sourceUrl: e.sourceUrl,
      infoUrl: e.infoUrl,
      publicEmail: e.publicEmail,
      emailStatus: e.emailStatus ?? "not_checked",
      sources: e.sources,
      fit: scoreFit({
        name: e.name,
        category: e.category,
        startsAt: e.startsAt,
        endsAt: e.endsAt,
        distanceKm,
        searchRadiusKm: ctx.radiusKm,
        capacity: e.capacity,
      }),
    });
  }

  // Dated events by date; periodic companies after dated ones (stable by name).
  leads.sort((a, b) => {
    if (a.demandKind !== b.demandKind) return a.demandKind === "dated" ? -1 : 1;
    if (a.startsAt === b.startsAt) return a.name.localeCompare(b.name);
    if (a.startsAt === null) return 1;
    if (b.startsAt === null) return -1;
    return a.startsAt.localeCompare(b.startsAt);
  });

  statuses.sort((a, b) => a.label.localeCompare(b.label));

  const result: NearbyLeadsResult = {
    propertyId: property.id,
    propertyName: property.name,
    lat: property.lat,
    lng: property.lng,
    radiusKm: ctx.radiusKm,
    hotel: {
      address: property.address,
      city: property.city,
      state: property.state,
      zip: property.zip,
      phone: property.phone,
      website: property.website,
    },
    mode: anyLive ? "live" : "sample",
    generatedAt: now.toISOString(),
    sources: statuses,
    holidays,
    horizonDays,
    cutoffs: {
      d30: isoDate(addDays(now, 30)),
      d60: isoDate(addDays(now, 60)),
      d90: isoDate(addDays(now, Math.min(90, horizonDays))),
      d180: isoDate(addDays(now, 180)),
    },
    leads,
  };

  if (anyLive) {
    const tierRank = { hot: 0, warm: 1, nurture: 2 } as const;
    const contactUrls = (l: EventLead) =>
      l.sources.every((s) => s.type === "curated" || s.type === "company")
        ? [l.infoUrl]
        : [l.infoUrl, l.sourceUrl];
    const candidates = leads
      .filter(
        (l) =>
          l.outreach &&
          l.emailStatus === "not_checked" &&
          !l.publicEmail &&
          canProbe(contactUrls(l)),
      )
      .sort((a, b) => tierRank[a.fit.tier] - tierRank[b.fit.tier])
      .slice(0, MAX_EMAIL_LOOKUPS);
    const lookups = runPool(candidates, EMAIL_CONCURRENCY, async (lead) => {
      const found = await findPublicEmail(contactUrls(lead));
      lead.publicEmail = found.email;
      lead.emailStatus = found.status;
    });
    await Promise.race([lookups, new Promise((resolve) => setTimeout(resolve, EMAIL_DEADLINE_MS))]);
  }

  // liveOk kept for clarity in future metrics; anyLive drives mode.
  void liveOk;

  cache.set(cacheKey, { at: Date.now(), data: result });
  return result;
}
