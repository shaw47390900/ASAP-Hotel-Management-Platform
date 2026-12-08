import type { LeadCategory, LeadSourceRef } from "./types";

/** What each source adapter returns before distance, dedupe and fit scoring. */
export interface RawEvent {
  id: string;
  name: string;
  startsAt: string | null;
  endsAt: string | null;
  venue: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  /** Venue capacity when the adapter or venue registry knows it. */
  capacity: number | null;
  category: LeadCategory;
  organizer: string | null;
  sourceUrl: string | null;
  infoUrl: string | null;
  publicEmail: string | null;
  /**
   * null = "not checked yet" (the contact finder may probe the event/organizer
   * page). Adapters whose events have no meaningful organizer page set a
   * "venue_event" status to skip probing.
   */
  emailStatus: string | null;
  /** Optional note for periodic company accounts. */
  why?: string | null;
  source: LeadSourceRef;
}

export interface SearchWindow {
  /** Inclusive YYYY-MM-DD bounds. */
  from: string;
  to: string;
}

export interface SearchContext {
  propertyId: string;
  lat: number;
  lng: number;
  radiusKm: number;
  country: string;
  /** IANA time zone of the hotel market, e.g. "America/New_York". */
  timeZone: string;
  window: SearchWindow;
}

export class SourceNotConfigured extends Error {}

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
};

/** Decodes the common HTML entities that CMS feeds put in event titles. */
export function decodeEntities(text: string): string {
  return text
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&([a-z]+);/gi, (m, name: string) => ENTITIES[name.toLowerCase()] ?? m)
    .trim();
}

export async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 8000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
      cache: "no-store",
      headers: {
        "User-Agent": "ASAP-Leads/0.2 (+local-demo; authorized-calendar-discovery)",
        ...(init.headers ?? {}),
      },
    });
  } finally {
    clearTimeout(timer);
  }
}
