import {
  fetchWithTimeout,
  SourceNotConfigured,
  type RawEvent,
  type SearchContext,
} from "../adapters";
import { categorize } from "../classify";
import type { LeadSourceRef } from "../types";
import { findVenue } from "../venues";

export const TICKETMASTER_SOURCE: Omit<LeadSourceRef, "url"> = {
  id: "ticketmaster",
  label: "Ticketmaster",
  type: "ticketmaster",
};

/**
 * Ticketmaster lists thousands of events a year around a big city, and the
 * Discovery API only pages to ~1,000 results per query. So we search each
 * 30-day window separately, one segment at a time, most relevant first. That
 * keeps stadium/arena shows from being crowded out by small club dates.
 */
const WINDOW_DAYS = 30;
const SEGMENTS = ["Sports", "Music", "Miscellaneous"] as const;
const PAGE_SIZE = 40;
const CONCURRENCY = 4;

export interface TmEvent {
  id: string;
  name?: string;
  url?: string;
  dates?: {
    start?: { localDate?: string; localTime?: string; dateTime?: string };
    end?: { localDate?: string; localTime?: string; dateTime?: string };
  };
  classifications?: Array<{ segment?: { name?: string } }>;
  promoter?: { name?: string };
  promoters?: Array<{ name?: string }>;
  _embedded?: {
    venues?: Array<{
      name?: string;
      address?: { line1?: string };
      city?: { name?: string };
      state?: { stateCode?: string };
      postalCode?: string;
      location?: { latitude?: string; longitude?: string };
    }>;
    attractions?: Array<{
      name?: string;
      externalLinks?: { homepage?: Array<{ url?: string }> };
    }>;
  };
}

function toLocalIso(p?: {
  localDate?: string;
  localTime?: string;
  dateTime?: string;
}): string | null {
  if (!p) return null;
  if (p.localDate) {
    return p.localTime ? `${p.localDate}T${p.localTime}` : p.localDate;
  }
  return p.dateTime ?? null;
}

function toNum(v?: string): number | null {
  if (v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function mapTmEvent(ev: TmEvent): RawEvent {
  const venue = ev._embedded?.venues?.[0];
  const attraction = ev._embedded?.attractions?.[0];
  const name = ev.name ?? "Untitled event";
  const reg = findVenue(venue?.name);
  const address = [
    venue?.address?.line1,
    venue?.city?.name,
    venue?.state?.stateCode,
    venue?.postalCode,
  ]
    .filter(Boolean)
    .join(", ");

  return {
    id: `tm-${ev.id}`,
    name,
    startsAt: toLocalIso(ev.dates?.start),
    endsAt: toLocalIso(ev.dates?.end),
    venue: venue?.name ?? null,
    address: address || reg?.address || null,
    lat: toNum(venue?.location?.latitude) ?? reg?.lat ?? null,
    lng: toNum(venue?.location?.longitude) ?? reg?.lng ?? null,
    capacity: reg?.capacity ?? null,
    category: categorize(name, ev.classifications?.[0]?.segment?.name),
    // The promoter is the organizer; the attraction is the performer/team.
    organizer: ev.promoter?.name ?? ev.promoters?.[0]?.name ?? attraction?.name ?? null,
    sourceUrl: ev.url ?? null,
    infoUrl: attraction?.externalLinks?.homepage?.[0]?.url ?? null,
    publicEmail: null,
    emailStatus: null,
    source: { ...TICKETMASTER_SOURCE, url: ev.url ?? null },
  };
}

function addDays(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Splits [from, to] into consecutive windows of at most WINDOW_DAYS days. */
export function windows(from: string, to: string): Array<{ from: string; to: string }> {
  const out: Array<{ from: string; to: string }> = [];
  let start = from;
  while (start <= to) {
    const end = addDays(start, WINDOW_DAYS - 1);
    out.push({ from: start, to: end > to ? to : end });
    start = addDays(end, 1);
  }
  return out;
}

export async function fetchTicketmaster(ctx: SearchContext): Promise<RawEvent[]> {
  const apiKey = process.env.TICKETMASTER_API_KEY?.trim();
  if (!apiKey) {
    throw new SourceNotConfigured(
      "Set TICKETMASTER_API_KEY in apps/web/.env.local to enable live Ticketmaster events.",
    );
  }

  const radiusMiles = Math.max(1, Math.ceil(ctx.radiusKm * 0.621371));
  const jobs = windows(ctx.window.from, ctx.window.to).flatMap((w) =>
    SEGMENTS.map((segment) => ({ w, segment })),
  );

  const found = new Map<string, RawEvent>();
  const errors: string[] = [];
  let next = 0;

  async function worker() {
    while (next < jobs.length) {
      const { w, segment } = jobs[next++];
      const params = new URLSearchParams({
        apikey: apiKey as string,
        latlong: `${ctx.lat},${ctx.lng}`,
        radius: String(radiusMiles),
        unit: "miles",
        size: String(PAGE_SIZE),
        sort: "relevance,desc",
        segmentName: segment,
        includeTBA: "no",
        includeTest: "no",
        startDateTime: `${w.from}T00:00:00Z`,
        endDateTime: `${w.to}T23:59:59Z`,
      });
      try {
        const res = await fetchWithTimeout(
          `https://app.ticketmaster.com/discovery/v2/events.json?${params}`,
          {},
          15000,
        );
        if (!res.ok) {
          const body = (await res.text()).slice(0, 160);
          throw new Error(`Ticketmaster ${res.status}: ${body}`);
        }
        const json = (await res.json()) as { _embedded?: { events?: TmEvent[] } };
        for (const ev of json._embedded?.events ?? []) {
          found.set(ev.id, mapTmEvent(ev));
        }
      } catch (err) {
        errors.push(err instanceof Error ? err.message : String(err));
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));

  // If every request failed (bad key, quota), surface it instead of returning "0 events".
  if (found.size === 0 && errors.length === jobs.length) throw new Error(errors[0]);
  return [...found.values()];
}
