import type { RawEvent } from "./adapters";
import { haversineKm } from "./geo";
import { datePart } from "./meta";
import type { LeadSourceRef } from "./types";

export type MergedEvent = RawEvent & { sources: LeadSourceRef[] };

const STOPWORDS = new Set([
  "the", "and", "vs", "at", "new", "york", "live", "tour", "presents", "with", "for", "from",
  "game", "show", "night", "tickets", "ticket",
]);

function normName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function tokens(name: string): Set<string> {
  return new Set(
    name
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 3 && !STOPWORDS.has(t)),
  );
}

/** True when two event names very likely describe the same event. */
export function namesSimilar(a: string, b: string): boolean {
  const na = normName(a);
  const nb = normName(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  const [short, long] = na.length <= nb.length ? [na, nb] : [nb, na];
  if (short.length >= 10 && long.includes(short)) return true;

  const ta = tokens(a);
  const tb = tokens(b);
  if (ta.size === 0 || tb.size === 0) return false;
  let shared = 0;
  for (const t of ta) if (tb.has(t)) shared += 1;
  const union = ta.size + tb.size - shared;
  return shared >= 2 && shared / union >= 0.6;
}

export function sameEvent(a: RawEvent, b: RawEvent): boolean {
  if (datePart(a.startsAt) !== datePart(b.startsAt)) return false;
  if (
    a.lat !== null && a.lng !== null && b.lat !== null && b.lng !== null &&
    haversineKm(a.lat, a.lng, b.lat, b.lng) > 1
  ) {
    return false;
  }
  return namesSimilar(a.name, b.name);
}

/** Merges duplicates reported by different sources, keeping every source reference. */
export function dedupe(events: RawEvent[]): MergedEvent[] {
  const out: MergedEvent[] = [];
  for (const ev of events) {
    const existing = out.find((o) => sameEvent(o, ev));
    if (!existing) {
      out.push({ ...ev, sources: [ev.source] });
      continue;
    }
    if (!existing.sources.some((s) => s.id === ev.source.id)) {
      existing.sources.push(ev.source);
    }
    existing.endsAt ??= ev.endsAt;
    existing.venue ??= ev.venue;
    existing.address ??= ev.address;
    existing.lat ??= ev.lat;
    existing.lng ??= ev.lng;
    existing.capacity ??= ev.capacity;
    existing.organizer ??= ev.organizer;
    existing.why ??= ev.why;
    existing.sourceUrl ??= ev.sourceUrl;
    existing.infoUrl ??= ev.infoUrl;
    if (!existing.publicEmail && ev.publicEmail) {
      existing.publicEmail = ev.publicEmail;
      existing.emailStatus = ev.emailStatus;
    }
    if (existing.category === "other" && ev.category !== "other") {
      existing.category = ev.category;
    }
  }
  return out;
}
