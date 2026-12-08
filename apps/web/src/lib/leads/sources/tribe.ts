import {
  decodeEntities,
  fetchWithTimeout,
  type RawEvent,
  type SearchContext,
} from "../adapters";
import { categorize } from "../classify";
import { findVenue } from "../venues";

/**
 * Venue/organization websites built on WordPress "The Events Calendar" expose a
 * public REST API at /wp-json/tribe/events/v1/events (UBS Arena does). This
 * adapter reads it directly, so events, dates and venues stay in sync with the
 * venue's own calendar.
 */
export interface TribeSourceConfig {
  id: string;
  label: string;
  type: "tribe";
  /** Site root, e.g. "https://ubsarena.com". */
  url: string;
  /** Used when the feed does not name a venue. */
  venue?: { name: string; address?: string; lat: number; lng: number };
  sourceType?: "venue" | "cvb" | "university" | "calendar";
  enabled?: boolean;
}

interface TribeEvent {
  title?: string;
  url?: string;
  website?: string;
  start_date?: string;
  end_date?: string;
  all_day?: boolean;
  categories?: Array<{ name?: string }>;
  venue?: {
    venue?: string;
    address?: string;
    city?: string;
    geo_lat?: number | string;
    geo_lng?: number | string;
  };
  organizer?: Array<{ organizer?: string; email?: string; website?: string }>;
}

const MAX_PAGES = 8;
const PER_PAGE = 50;

function segmentFor(categories: string[]): string | null {
  const c = categories.join(" ").toLowerCase();
  if (/hockey|sport|basketball|wrestling|monster|nhl|nba|boxing|mma|ufc|tournament/.test(c)) return "Sports";
  if (/music|concert/.test(c)) return "Music";
  if (/comedy|family|theat|arts|ballet|opera/.test(c)) return "Arts & Theatre";
  return null;
}

function toIso(value: string | undefined, allDay: boolean | undefined): string | null {
  if (!value) return null;
  const iso = value.replace(" ", "T");
  return allDay ? iso.slice(0, 10) : iso;
}

function num(v: number | string | undefined): number | null {
  if (v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export async function fetchTribe(cfg: TribeSourceConfig, ctx: SearchContext): Promise<RawEvent[]> {
  const base = cfg.url.replace(/\/$/, "");
  const sourceType = cfg.sourceType ?? "venue";
  const events: RawEvent[] = [];

  for (let page = 1; page <= MAX_PAGES; page++) {
    const params = new URLSearchParams({
      per_page: String(PER_PAGE),
      page: String(page),
      start_date: ctx.window.from,
      end_date: ctx.window.to,
    });
    const res = await fetchWithTimeout(`${base}/wp-json/tribe/events/v1/events?${params}`, {}, 15000);
    // Past the last page the plugin answers 404.
    if (res.status === 404 && page > 1) break;
    if (!res.ok) throw new Error(`${cfg.label}: HTTP ${res.status}`);
    const json = (await res.json()) as { events?: TribeEvent[]; total_pages?: number };

    for (const e of json.events ?? []) {
      const name = decodeEntities(e.title ?? "");
      const startsAt = toIso(e.start_date, e.all_day);
      if (!name || !startsAt) continue;

      const venueName = e.venue?.venue ? decodeEntities(e.venue.venue) : cfg.venue?.name ?? null;
      const reg = findVenue(venueName);
      const lat = num(e.venue?.geo_lat) ?? reg?.lat ?? cfg.venue?.lat ?? null;
      const lng = num(e.venue?.geo_lng) ?? reg?.lng ?? cfg.venue?.lng ?? null;
      const categories = (e.categories ?? []).map((c) => decodeEntities(c.name ?? ""));
      const organizer = e.organizer?.[0];
      const email = organizer?.email?.trim() || null;

      events.push({
        id: `${cfg.id}-${e.url ?? name}-${e.start_date}`,
        name,
        startsAt,
        endsAt: toIso(e.end_date, e.all_day),
        venue: venueName,
        address:
          [e.venue?.address, e.venue?.city].filter(Boolean).join(", ") ||
          reg?.address ||
          cfg.venue?.address ||
          null,
        lat,
        lng,
        capacity: reg?.capacity ?? null,
        category: categorize(name, segmentFor(categories)),
        organizer: organizer?.organizer ? decodeEntities(organizer.organizer) : cfg.label,
        sourceUrl: e.url ?? null,
        infoUrl: e.website || organizer?.website || null,
        publicEmail: email,
        emailStatus: email ? "published_in_feed" : "venue_event",
        source: { id: cfg.id, label: cfg.label, type: sourceType, url: e.url ?? null },
      });
    }

    if (page >= (json.total_pages ?? 1)) break;
  }
  return events;
}
