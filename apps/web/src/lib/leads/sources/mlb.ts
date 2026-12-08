import { fetchWithTimeout, type RawEvent, type SearchContext } from "../adapters";
import { datePart } from "../meta";
import { utcToLocalIso } from "../time";
import { findVenue } from "../venues";

/** Home games from the public MLB Stats API (no key). */
export interface MlbSourceConfig {
  id: string;
  label: string;
  type: "mlb";
  teamId: number;
  enabled?: boolean;
}

interface MlbGame {
  gamePk: number;
  gameDate: string;
  gameType: string;
  status?: { codedGameState?: string };
  teams: {
    home: { team: { id: number; name: string } };
    away: { team: { id: number; name: string } };
  };
  venue?: {
    name?: string;
    location?: { defaultCoordinates?: { latitude?: number; longitude?: number } };
  };
}

const COUNTED_TYPES = new Set(["R", "F", "D", "L", "W"]); // regular season + postseason
const POSTSEASON = new Set(["F", "D", "L", "W"]);

export async function fetchMlb(cfg: MlbSourceConfig, ctx: SearchContext): Promise<RawEvent[]> {
  const params = new URLSearchParams({
    sportId: "1",
    teamId: String(cfg.teamId),
    startDate: ctx.window.from,
    endDate: ctx.window.to,
    hydrate: "venue(location)",
  });
  const res = await fetchWithTimeout(
    `https://statsapi.mlb.com/api/v1/schedule?${params}`,
    {},
    20000,
  );
  if (!res.ok) throw new Error(`MLB Stats API ${res.status}`);
  const json = (await res.json()) as { dates?: Array<{ games: MlbGame[] }> };

  const games = (json.dates ?? [])
    .flatMap((d) => d.games)
    .filter(
      (g) =>
        g.teams.home.team.id === cfg.teamId &&
        COUNTED_TYPES.has(g.gameType) &&
        g.status?.codedGameState !== "C", // cancelled
    );

  const events: RawEvent[] = [];
  let openerMarked = false;
  for (const g of games) {
    const reg = findVenue(g.venue?.name);
    const coords = g.venue?.location?.defaultCoordinates;
    const lat = coords?.latitude ?? reg?.lat ?? null;
    const lng = coords?.longitude ?? reg?.lng ?? null;
    const startsAt = utcToLocalIso(g.gameDate, ctx.timeZone);
    if (!startsAt) continue;

    let name = `${g.teams.away.team.name} at ${g.teams.home.team.name}`;
    if (POSTSEASON.has(g.gameType)) name = `Postseason: ${name}`;
    if (g.gameType === "R" && !openerMarked) {
      name += " (Home Opener)";
      openerMarked = true;
    }
    if (datePart(startsAt) === null) continue;

    events.push({
      id: `mlb-${g.gamePk}`,
      name,
      startsAt,
      endsAt: null,
      venue: g.venue?.name ?? reg?.name ?? null,
      address: reg?.address ?? null,
      lat,
      lng,
      capacity: reg?.capacity ?? null,
      category: "sports",
      organizer: g.teams.home.team.name,
      sourceUrl: `https://www.mlb.com/gameday/${g.gamePk}`,
      infoUrl: null,
      publicEmail: null,
      emailStatus: "venue_event",
      source: {
        id: cfg.id,
        label: cfg.label,
        type: "league",
        url: `https://www.mlb.com/gameday/${g.gamePk}`,
      },
    });
  }
  return events;
}
