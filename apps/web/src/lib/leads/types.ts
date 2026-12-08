/**
 * Shared lead/event types. Pure TypeScript (no Node imports) so client
 * components can import them too.
 */

export type LeadCategory =
  | "sports"
  | "concert"
  | "arts"
  | "conference"
  | "university"
  | "community"
  | "company"
  | "other";

/** Dated = one-time event window. Periodic = ongoing account to check for needs. */
export type DemandKind = "dated" | "periodic";

export type FitTier = "hot" | "warm" | "nurture";

/** Phase-1 Sales pipeline (stored in the browser until mailbox sync exists). */
export type SalesStatus =
  | "new"
  | "draft_ready"
  | "sent"
  | "replied"
  | "won"
  | "closed"
  | "nurture";

export type SourceType =
  | "ticketmaster"
  | "cvb"
  | "venue"
  | "university"
  | "calendar"
  | "league"
  | "curated"
  | "company"
  | "sample";

export interface LeadSourceRef {
  /** Registry id of the adapter, e.g. "ticketmaster". */
  id: string;
  /** Human label, e.g. "Ticketmaster". */
  label: string;
  type: SourceType;
  /** Link to the event on that source, when known. */
  url: string | null;
}

export interface LeadFit {
  /** 0-100 advisory scores. */
  rooms: number;
  meeting: number;
  banquet: number;
  tier: FitTier;
  rationale: string;
}

export interface EventLead {
  id: string;
  name: string;
  /** Local ISO date/time string as published (no timezone conversion). */
  startsAt: string | null;
  endsAt: string | null;
  venue: string | null;
  address: string | null;
  lat: number | null;
  lng: number | null;
  distanceKm: number | null;
  /** Approximate seated capacity of the venue when known. */
  capacity: number | null;
  category: LeadCategory;
  /** dated event vs periodic company/account check. */
  demandKind: DemandKind;
  /**
   * True when there is a named organizer/company worth outreach.
   * League schedules without a buyer stay false (demand signal only).
   */
  outreach: boolean;
  organizer: string | null;
  /** Short reason a periodic company may need the hotel. */
  why: string | null;
  sourceUrl: string | null;
  infoUrl: string | null;
  publicEmail: string | null;
  emailStatus: string;
  sources: LeadSourceRef[];
  fit: LeadFit;
}

/** All leads that share one map location (e.g. 80+ games at one stadium). */
export interface VenueGroup {
  key: string;
  lat: number;
  lng: number;
  venue: string | null;
  leads: EventLead[];
}

export interface SourceStatus {
  id: string;
  label: string;
  type: SourceType;
  status: "ok" | "error" | "not_configured";
  count: number;
  message?: string;
}

export interface HolidayInfo {
  date: string;
  name: string;
}

export interface NearbyLeadsResult {
  propertyId: string;
  propertyName: string;
  lat: number;
  lng: number;
  /** Maximum search radius used to fetch (slider upper bound). */
  radiusKm: number;
  /** Hotel contact used in email drafts. */
  hotel: {
    address: string;
    city: string;
    state: string;
    zip: string;
    phone: string;
    website: string;
  };
  /** "live" when at least one real source answered, otherwise "sample". */
  mode: "live" | "sample";
  generatedAt: string;
  sources: SourceStatus[];
  holidays: HolidayInfo[];
  /** Search window in days (Phase 1 default 90). */
  horizonDays: number;
  /** Cutoff dates (YYYY-MM-DD) for the 30/60/90/180 day range filters. */
  cutoffs: { d30: string; d60: string; d90: string; d180: string };
  leads: EventLead[];
}
