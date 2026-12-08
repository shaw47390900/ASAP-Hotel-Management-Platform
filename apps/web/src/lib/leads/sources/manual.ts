import type { RawEvent, SearchContext } from "../adapters";
import { categorize } from "../classify";
import { readOptionalJson } from "@/lib/data";
import type { LeadCategory } from "../types";
import { findVenue } from "../venues";

/**
 * Hand-maintained events for things no feed covers: trade shows, marquee
 * annual events, announced concerts. Each entry should carry an official source
 * URL and the date it was last checked, so Sales knows how fresh it is.
 */
export interface ManualSourceConfig {
  id: string;
  label: string;
  type: "manual";
  /** File under data/properties/<id>/, default "curated-events.json". */
  file?: string;
  enabled?: boolean;
}

export interface CuratedEvent {
  id: string;
  name: string;
  startsAt: string;
  endsAt?: string | null;
  venue?: string | null;
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
  category?: LeadCategory;
  organizer?: string | null;
  sourceUrl?: string | null;
  infoUrl?: string | null;
  publicEmail?: string | null;
  /** YYYY-MM-DD when someone last confirmed the dates. */
  lastVerified?: string;
}

interface CuratedFile {
  events?: CuratedEvent[];
}

export async function fetchManual(
  cfg: ManualSourceConfig,
  ctx: SearchContext,
): Promise<RawEvent[]> {
  const file = cfg.file ?? "curated-events.json";
  const data = await readOptionalJson<CuratedFile>(`properties/${ctx.propertyId}/${file}`);
  if (!data) throw new Error(`File not found: data/properties/${ctx.propertyId}/${file}`);

  const out: RawEvent[] = [];
  for (const e of data.events ?? []) {
    const start = e.startsAt.slice(0, 10);
    const end = (e.endsAt ?? e.startsAt).slice(0, 10);
    if (end < ctx.window.from || start > ctx.window.to) continue;

    const reg = findVenue(e.venue);
    const hasEmail = Boolean(e.publicEmail);
    out.push({
      id: `${cfg.id}-${e.id}`,
      name: e.name,
      startsAt: e.startsAt,
      endsAt: e.endsAt ?? null,
      venue: e.venue ?? reg?.name ?? null,
      address: e.address ?? reg?.address ?? null,
      lat: e.lat ?? reg?.lat ?? null,
      lng: e.lng ?? reg?.lng ?? null,
      capacity: reg?.capacity ?? null,
      category: e.category ?? categorize(e.name),
      organizer: e.organizer ?? null,
      sourceUrl: e.sourceUrl ?? null,
      infoUrl: e.infoUrl ?? null,
      publicEmail: e.publicEmail ?? null,
      // Only probe a curated event's own website; its sourceUrl is usually the venue calendar.
      emailStatus: hasEmail ? "curated_contact" : e.infoUrl ? null : "venue_event",
      source: {
        id: cfg.id,
        label: e.lastVerified ? `${cfg.label} (checked ${e.lastVerified})` : cfg.label,
        type: "curated",
        url: e.sourceUrl ?? null,
      },
    });
  }
  return out;
}
