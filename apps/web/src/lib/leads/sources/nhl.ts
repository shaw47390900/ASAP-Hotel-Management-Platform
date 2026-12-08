import { fetchWithTimeout, type RawEvent, type SearchContext } from "../adapters";
import { utcToLocalIso } from "../time";
import { findVenue } from "../venues";

/** Games at known nearby arenas from the public NHL schedule API (no key). */
export interface NhlSourceConfig {
  id: string;
  label: string;
  type: "nhl";
  /** Three-letter team code, e.g. "NYR". */
  teamCode: string;
  enabled?: boolean;
}

interface NhlGame {
  id: number;
  gameType: number;
  startTimeUTC: string;
  venueTimezone?: string;
  gameCenterLink?: string;
  venue?: { default?: string };
  awayTeam: { commonName?: { default?: string }; placeName?: { default?: string } };
  homeTeam: { commonName?: { default?: string }; placeName?: { default?: string } };
}

function teamName(t: NhlGame["homeTeam"]): string {
  return [t.placeName?.default, t.commonName?.default].filter(Boolean).join(" ");
}

/** NHL seasons start in the fall: 2026-12 -> "20262027". */
function seasonsFor(from: string, to: string): string[] {
  const seasonOf = (date: string) => {
    const y = Number(date.slice(0, 4));
    const m = Number(date.slice(5, 7));
    const start = m >= 8 ? y : y - 1;
    return `${start}${start + 1}`;
  };
  return [...new Set([seasonOf(from), seasonOf(to)])];
}

export async function fetchNhl(cfg: NhlSourceConfig, ctx: SearchContext): Promise<RawEvent[]> {
  const events: RawEvent[] = [];
  let lastError: Error | null = null;
  let succeeded = false;

  for (const season of seasonsFor(ctx.window.from, ctx.window.to)) {
    try {
      const res = await fetchWithTimeout(
        `https://api-web.nhle.com/v1/club-schedule-season/${cfg.teamCode}/${season}`,
        {},
        20000,
      );
      // A future season that is not published yet answers 404; that is fine.
      if (res.status === 404) continue;
      if (!res.ok) throw new Error(`NHL API ${res.status}`);
      succeeded = true;
      const json = (await res.json()) as { games?: NhlGame[] };

      for (const g of json.games ?? []) {
        if (g.gameType !== 2 && g.gameType !== 3) continue; // regular season + playoffs
        const reg = findVenue(g.venue?.default);
        if (!reg) continue; // only games at venues near the hotel
        const startsAt = utcToLocalIso(g.startTimeUTC, g.venueTimezone ?? ctx.timeZone);
        if (!startsAt) continue;
        const date = startsAt.slice(0, 10);
        if (date < ctx.window.from || date > ctx.window.to) continue;

        const away = teamName(g.awayTeam);
        const home = teamName(g.homeTeam);
        const url = g.gameCenterLink ? `https://www.nhl.com${g.gameCenterLink}` : null;
        events.push({
          id: `nhl-${g.id}`,
          name: `${g.gameType === 3 ? "Playoffs: " : ""}${away} at ${home}`,
          startsAt,
          endsAt: null,
          venue: reg.name,
          address: reg.address,
          lat: reg.lat,
          lng: reg.lng,
          capacity: reg.capacity,
          category: "sports",
          organizer: home,
          sourceUrl: url,
          infoUrl: null,
          publicEmail: null,
          emailStatus: "venue_event",
          source: { id: cfg.id, label: cfg.label, type: "league", url },
        });
      }
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
    }
  }

  if (!succeeded && lastError) throw lastError;
  return events;
}
