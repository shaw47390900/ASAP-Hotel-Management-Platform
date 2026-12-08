import type { LeadCategory } from "./types";

const CONFERENCE_RE =
  /\b(conference|summit|expo|convention|trade ?show|symposium|congress|forum|workshop|seminar|assembly|conclave|networking)\b/i;
const UNIVERSITY_RE =
  /\b(commencement|graduation|orientation|homecoming|university|college|campus)\b/i;
const COMMUNITY_RE =
  /\b(festival|fair|parade|farmers market|carnival|expo|celebration|fleet week|fest)\b/i;

/**
 * Maps a provider segment (e.g. Ticketmaster "Sports") and/or event name
 * keywords to one of our categories. Keyword matches for business events win,
 * because those matter most for meeting-room / banquet demand.
 */
export function categorize(name: string, segment?: string | null): LeadCategory {
  if (CONFERENCE_RE.test(name)) return "conference";
  if (UNIVERSITY_RE.test(name)) return "university";

  const seg = (segment ?? "").toLowerCase();
  if (seg === "sports") return "sports";
  if (seg === "music") return "concert";
  if (seg === "arts & theatre" || seg === "film") return "arts";

  if (COMMUNITY_RE.test(name)) return "community";
  return "other";
}
