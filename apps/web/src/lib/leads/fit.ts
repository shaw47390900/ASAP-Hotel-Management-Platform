import { datePart, CATEGORY_META } from "./meta";
import type { FitTier, LeadCategory, LeadFit } from "./types";

/**
 * Rule-based, advisory demand-fit estimate (rooms / meeting space / banquet).
 * This is a transparent heuristic, not a prediction — Sales should review.
 */

const BASE: Record<LeadCategory, { rooms: number; meeting: number; banquet: number }> = {
  sports: { rooms: 60, meeting: 10, banquet: 20 },
  concert: { rooms: 50, meeting: 5, banquet: 10 },
  arts: { rooms: 30, meeting: 5, banquet: 15 },
  conference: { rooms: 65, meeting: 85, banquet: 55 },
  university: { rooms: 45, meeting: 25, banquet: 40 },
  community: { rooms: 25, meeting: 15, banquet: 25 },
  company: { rooms: 40, meeting: 75, banquet: 35 },
  other: { rooms: 20, meeting: 10, banquet: 10 },
};

const MEETING_KW =
  /\b(conference|summit|expo|convention|trade ?show|symposium|congress|forum|workshop|seminar|assembly)\b/i;
const BANQUET_KW =
  /\b(gala|banquet|awards?|wedding|reunion|dinner|ball|luncheon|breakfast|fundraiser|graduation|commencement|reception)\b/i;
const ROOMS_KW =
  /\b(tournament|championship|marathon|festival|invitational|finals?|playoffs?|postseason|open|cup|fleet week|fair|home opener|classic|bowl|all-star)\b/i;

function clamp(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

function dayNumber(iso: string | null): number | null {
  const d = datePart(iso);
  if (!d) return null;
  const [y, m, day] = d.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, day) / 86_400_000);
}

/** 0 = Sunday ... 6 = Saturday, from the YYYY-MM-DD prefix (no timezone shifts). */
function weekday(iso: string | null): number | null {
  const d = datePart(iso);
  if (!d) return null;
  const [y, m, day] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day)).getUTCDay();
}

export function scoreFit(input: {
  name: string;
  category: LeadCategory;
  startsAt: string | null;
  endsAt: string | null;
  distanceKm: number | null;
  searchRadiusKm: number;
  /** Venue capacity when known; big venues pull in out-of-town guests. */
  capacity?: number | null;
}): LeadFit {
  const base = BASE[input.category];
  let rooms = base.rooms;
  let meeting = base.meeting;
  let banquet = base.banquet;
  const notes: string[] = [];

  if (MEETING_KW.test(input.name)) {
    meeting += 15;
    rooms += 5;
    notes.push("business-event keywords");
  }
  if (BANQUET_KW.test(input.name)) {
    banquet += 30;
    notes.push("banquet/social keywords");
  }
  if (ROOMS_KW.test(input.name)) {
    rooms += 15;
  }

  const start = dayNumber(input.startsAt);
  const end = dayNumber(input.endsAt);
  const days = start !== null && end !== null ? end - start + 1 : 1;
  if (days >= 2) {
    rooms += 15;
    notes.push(`${days}-day event`);
  }

  const capacity = input.capacity ?? null;
  if (capacity !== null && capacity >= 40000) {
    rooms += 10;
    notes.push(`large venue (~${Math.round(capacity / 1000)}k seats)`);
  } else if (capacity !== null && capacity >= 15000) {
    rooms += 5;
    notes.push(`arena-size venue (~${Math.round(capacity / 1000)}k seats)`);
  }

  const dow = weekday(input.startsAt);
  if (dow === 5 || dow === 6 || dow === 0) {
    rooms += 5;
    notes.push("weekend");
  }

  // Closer events are more relevant; far ones lose up to 40%.
  const factor =
    input.distanceKm === null
      ? 0.85
      : 1 - 0.4 * Math.min(1, input.distanceKm / Math.max(1, input.searchRadiusKm));
  rooms = clamp(rooms * factor);
  meeting = clamp(meeting * factor);
  banquet = clamp(banquet * factor);

  const top = Math.max(rooms, meeting, banquet);
  const tier: FitTier = top >= 70 ? "hot" : top >= 45 ? "warm" : "nurture";

  let primary: string;
  if (meeting === top && meeting >= banquet && meeting >= rooms) {
    primary = "meeting-room demand";
  } else if (banquet === top && banquet > rooms) {
    primary = "banquet demand";
  } else {
    primary = "guest-room demand";
  }

  const where =
    input.distanceKm === null
      ? "location unknown"
      : `${input.distanceKm.toFixed(1)} km away`;
  const extra = notes.length ? `; ${notes.join(", ")}` : "";
  const kindLabel = input.category === "company" ? "account" : "event";
  const rationale = `${CATEGORY_META[input.category].label} ${kindLabel}, ${where}: likely ${primary}${extra}.`;

  return { rooms, meeting, banquet, tier, rationale };
}
