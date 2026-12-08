import {
  fetchWithTimeout,
  type RawEvent,
  type SearchContext,
} from "../adapters";
import { categorize } from "../classify";
import { geocodeUsAddress } from "../geocode";
import type { LeadCategory, SourceType } from "../types";
import { findVenue } from "../venues";

/** One entry in data/properties/<id>/sources.json. */
export interface IcalSourceConfig {
  id: string;
  label: string;
  type: "ical";
  sourceType?: Exclude<SourceType, "ticketmaster" | "sample">;
  url: string;
  enabled?: boolean;
  /** Default venue for feeds that publish one venue's calendar (stadium, convention center...). */
  venue?: { name: string; address?: string; lat: number; lng: number };
  /** Force a category for every event in this feed. */
  category?: LeadCategory;
}

interface Prop {
  name: string;
  params: Record<string, string>;
  value: string;
}

const MAX_GEOCODES_PER_FEED = 25;

function unfold(text: string): string[] {
  return text.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "").split("\n");
}

function parseLine(line: string): Prop | null {
  const colon = line.indexOf(":");
  if (colon < 0) return null;
  const head = line.slice(0, colon);
  const value = line.slice(colon + 1);
  const [name, ...paramParts] = head.split(";");
  const params: Record<string, string> = {};
  for (const p of paramParts) {
    const eq = p.indexOf("=");
    if (eq > 0) params[p.slice(0, eq).toUpperCase()] = p.slice(eq + 1).replace(/^"|"$/g, "");
  }
  return { name: name.toUpperCase(), params, value };
}

function unescapeText(v: string): string {
  return v
    .replace(/\\n/gi, " ")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\")
    .trim();
}

/** Converts an iCal DATE / DATE-TIME to a local ISO string (no tz conversion). */
function parseIcalDate(value: string): string | null {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?)?(Z)?$/.exec(value.trim());
  if (!m) return null;
  const [, y, mo, d, hh, mm, ss, z] = m;
  if (hh === undefined) return `${y}-${mo}-${d}`;
  return `${y}-${mo}-${d}T${hh}:${mm}:${ss ?? "00"}${z ? "Z" : ""}`;
}

export interface ParsedVEvent {
  uid: string | null;
  summary: string;
  start: string | null;
  end: string | null;
  location: string | null;
  url: string | null;
  description: string | null;
  lat: number | null;
  lng: number | null;
  organizerName: string | null;
  organizerEmail: string | null;
}

export function parseIcal(text: string): ParsedVEvent[] {
  const events: ParsedVEvent[] = [];
  let current: Partial<ParsedVEvent> | null = null;

  for (const line of unfold(text)) {
    if (line === "BEGIN:VEVENT") {
      current = {};
      continue;
    }
    if (line === "END:VEVENT") {
      if (current?.summary) {
        events.push({
          uid: current.uid ?? null,
          summary: current.summary,
          start: current.start ?? null,
          end: current.end ?? null,
          location: current.location ?? null,
          url: current.url ?? null,
          description: current.description ?? null,
          lat: current.lat ?? null,
          lng: current.lng ?? null,
          organizerName: current.organizerName ?? null,
          organizerEmail: current.organizerEmail ?? null,
        });
      }
      current = null;
      continue;
    }
    if (!current) continue;

    const prop = parseLine(line);
    if (!prop) continue;
    switch (prop.name) {
      case "UID":
        current.uid = prop.value.trim();
        break;
      case "SUMMARY":
        current.summary = unescapeText(prop.value);
        break;
      case "DTSTART":
        current.start = parseIcalDate(prop.value);
        break;
      case "DTEND":
        current.end = parseIcalDate(prop.value);
        break;
      case "LOCATION":
        current.location = unescapeText(prop.value) || null;
        break;
      case "URL":
        current.url = prop.value.trim() || null;
        break;
      case "DESCRIPTION":
        current.description = unescapeText(prop.value).slice(0, 400) || null;
        break;
      case "GEO": {
        const [la, ln] = prop.value.split(";").map(Number);
        if (Number.isFinite(la) && Number.isFinite(ln)) {
          current.lat = la;
          current.lng = ln;
        }
        break;
      }
      case "ORGANIZER": {
        current.organizerName = prop.params.CN ? unescapeText(prop.params.CN) : null;
        const mail = /^mailto:(.+)$/i.exec(prop.value.trim());
        if (mail) current.organizerEmail = mail[1];
        break;
      }
      default:
        break;
    }
  }
  return events;
}

function overlapsWindow(start: string | null, end: string | null, ctx: SearchContext): boolean {
  const s = start?.slice(0, 10);
  if (!s) return false;
  const e = end?.slice(0, 10) ?? s;
  return e >= ctx.window.from && s <= ctx.window.to;
}

export async function fetchIcalSource(
  cfg: IcalSourceConfig,
  ctx: SearchContext,
): Promise<RawEvent[]> {
  const res = await fetchWithTimeout(cfg.url, {}, 12000);
  if (!res.ok) throw new Error(`${cfg.label}: HTTP ${res.status}`);
  const text = await res.text();
  if (!text.includes("BEGIN:VCALENDAR")) {
    throw new Error(`${cfg.label}: response is not an iCal feed`);
  }

  const sourceType = cfg.sourceType ?? "calendar";
  const out: RawEvent[] = [];
  let geocodes = 0;

  for (const ev of parseIcal(text)) {
    // Note: recurring events (RRULE) are not expanded; only the first instance appears.
    if (!overlapsWindow(ev.start, ev.end, ctx)) continue;

    const reg = findVenue(cfg.venue?.name ?? ev.location);
    let lat = ev.lat ?? cfg.venue?.lat ?? reg?.lat ?? null;
    let lng = ev.lng ?? cfg.venue?.lng ?? reg?.lng ?? null;
    if ((lat === null || lng === null) && ev.location && geocodes < MAX_GEOCODES_PER_FEED) {
      geocodes += 1;
      const g = await geocodeUsAddress(ev.location);
      if (g) {
        lat = g.lat;
        lng = g.lng;
      }
    }

    const venue =
      cfg.venue?.name ?? (ev.location ? ev.location.split(",")[0].trim() : null);
    const address = cfg.venue?.address ?? ev.location;

    out.push({
      id: `${cfg.id}-${ev.uid ?? `${ev.summary}-${ev.start}`}`,
      name: ev.summary,
      startsAt: ev.start,
      endsAt: ev.end,
      venue,
      address,
      lat,
      lng,
      capacity: reg?.capacity ?? null,
      category: cfg.category ?? categorize(ev.summary),
      organizer: ev.organizerName ?? cfg.label,
      sourceUrl: ev.url,
      infoUrl: ev.url,
      publicEmail: ev.organizerEmail,
      emailStatus: ev.organizerEmail ? "published_in_feed" : null,
      source: { id: cfg.id, label: cfg.label, type: sourceType, url: ev.url },
    });
  }
  return out;
}
