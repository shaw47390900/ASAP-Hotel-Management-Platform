import type { FitTier, LeadCategory, SalesStatus } from "./types";

/** Labels + single-letter map glyphs. The letter keeps category readable without color. */
export const CATEGORY_META: Record<
  LeadCategory,
  { label: string; letter: string }
> = {
  sports: { label: "Sports", letter: "S" },
  concert: { label: "Concert / music", letter: "C" },
  arts: { label: "Arts & theatre", letter: "A" },
  conference: { label: "Conference / expo", letter: "M" },
  university: { label: "University", letter: "U" },
  community: { label: "Community / festival", letter: "F" },
  company: { label: "Company", letter: "B" },
  other: { label: "Other", letter: "O" },
};

export const SALES_STATUS_META: Record<SalesStatus, { label: string }> = {
  new: { label: "New" },
  draft_ready: { label: "Draft ready" },
  sent: { label: "Sent" },
  replied: { label: "Replied" },
  won: { label: "Won" },
  closed: { label: "Closed" },
  nurture: { label: "Nurture" },
};

export const TIER_META: Record<FitTier, { label: string; order: number }> = {
  hot: { label: "Hot", order: 0 },
  warm: { label: "Warm", order: 1 },
  nurture: { label: "Nurture", order: 2 },
};

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/;

/**
 * Formats the literal date/time in an ISO string without timezone
 * conversion, so server and browser always render the same text.
 */
export function formatWhen(iso: string | null): string {
  if (!iso) return "—";
  const m = ISO_RE.exec(iso);
  if (!m) return iso;
  const [, y, mo, d, hh, mm] = m;
  const date = `${MONTHS[Number(mo) - 1] ?? mo} ${Number(d)}, ${y}`;
  if (hh === undefined || (hh === "00" && mm === "00")) return date;
  const hour = Number(hh);
  const suffix = hour >= 12 ? "PM" : "AM";
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${date}, ${h12}:${mm} ${suffix}`;
}

export function formatDistance(km: number | null): string {
  if (km === null) return "—";
  return `${km.toFixed(1)} km`;
}

/** Leads within ~100 m of each other share a map marker. */
export function groupKey(lat: number, lng: number): string {
  return `${lat.toFixed(3)},${lng.toFixed(3)}`;
}

/** YYYY-MM-DD prefix used for date-only comparisons. */
export function datePart(iso: string | null): string | null {
  if (!iso) return null;
  const m = ISO_RE.exec(iso);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}
