import { fetchWithTimeout, type RawEvent, type SearchContext } from "../adapters";
import { utcToLocalIso } from "../time";
import { findVenue } from "../venues";

/**
 * Team schedules from ESPN's public site API (no key). Keeps only games played
 * at venues in the venue registry, i.e. the ones near the hotel.
 */
export interface EspnSourceConfig {
  id: string;
  label: string;
  type: "espn";
  /** e.g. "basketball/nba", "football/nfl", "soccer/usa.1", "basketball/wnba". */
  path: string;
  teamId: number;
  enabled?: boolean;
}

interface EspnEvent {
  date: string;
  name?: string;
  links?: Array<{ rel?: string[]; href?: string }>;
  competitions?: Array<{
    venue?: { fullName?: string };
    competitors?: Array<{ homeAway?: string; team?: { displayName?: string } }>;
  }>;
}

export async function fetchEspn(cfg: EspnSourceConfig, ctx: SearchContext): Promise<RawEvent[]> {
  const res = await fetchWithTimeout(
    `https://site.api.espn.com/apis/site/v2/sports/${cfg.path}/teams/${cfg.teamId}/schedule`,
    {},
    20000,
  );
  if (!res.ok) throw new Error(`ESPN API ${res.status}`);
  const json = (await res.json()) as { events?: EspnEvent[] };

  const events: RawEvent[] = [];
  for (const e of json.events ?? []) {
    const comp = e.competitions?.[0];
    const reg = findVenue(comp?.venue?.fullName);
    if (!reg) continue;
    const startsAt = utcToLocalIso(e.date, ctx.timeZone);
    if (!startsAt) continue;
    const date = startsAt.slice(0, 10);
    if (date < ctx.window.from || date > ctx.window.to) continue;

    const home = comp?.competitors?.find((c) => c.homeAway === "home")?.team?.displayName;
    const url = e.links?.find((l) => l.rel?.includes("summary"))?.href ?? null;
    events.push({
      id: `espn-${cfg.path}-${cfg.teamId}-${e.date}`,
      name: e.name ?? `Game at ${reg.name}`,
      startsAt,
      endsAt: null,
      venue: reg.name,
      address: reg.address,
      lat: reg.lat,
      lng: reg.lng,
      capacity: reg.capacity,
      category: "sports",
      organizer: home ?? cfg.label,
      sourceUrl: url,
      infoUrl: null,
      publicEmail: null,
      emailStatus: "venue_event",
      source: { id: cfg.id, label: cfg.label, type: "league", url },
    });
  }
  return events;
}
