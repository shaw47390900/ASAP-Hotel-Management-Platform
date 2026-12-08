/**
 * Known high-impact venues around the pilot hotels. Used to give events from
 * schedule feeds (which only publish a venue name) map coordinates and a
 * capacity. Coordinates are approximate (good to a few hundred meters).
 */

export interface Venue {
  id: string;
  name: string;
  aliases: string[];
  lat: number;
  lng: number;
  address: string;
  /** Approximate seated capacity; null for exhibition halls. */
  capacity: number | null;
}

export const VENUES: Venue[] = [
  {
    id: "citi-field",
    name: "Citi Field",
    aliases: ["Citi Field"],
    lat: 40.7571,
    lng: -73.8458,
    address: "41 Seaver Way, Queens, NY 11368",
    capacity: 41800,
  },
  {
    id: "usta-bjk",
    name: "USTA Billie Jean King National Tennis Center",
    aliases: [
      "USTA Billie Jean King National Tennis Center",
      "Billie Jean King National Tennis Center",
      "Arthur Ashe Stadium",
      "Louis Armstrong Stadium",
    ],
    lat: 40.7499,
    lng: -73.8456,
    address: "Flushing Meadows-Corona Park, Queens, NY 11368",
    capacity: 23700,
  },
  {
    id: "etihad-park",
    name: "Etihad Park",
    aliases: ["Etihad Park"],
    lat: 40.7586,
    lng: -73.8436,
    address: "Willets Point, Queens, NY 11368",
    capacity: 25000,
  },
  {
    id: "ubs-arena",
    name: "UBS Arena",
    aliases: ["UBS Arena"],
    lat: 40.7119,
    lng: -73.7261,
    address: "2400 Hempstead Turnpike, Elmont, NY 11003",
    capacity: 17200,
  },
  {
    id: "msg",
    name: "Madison Square Garden",
    aliases: ["Madison Square Garden"],
    lat: 40.7505,
    lng: -73.9934,
    address: "4 Pennsylvania Plaza, New York, NY 10001",
    capacity: 19500,
  },
  {
    id: "barclays",
    name: "Barclays Center",
    aliases: ["Barclays Center"],
    lat: 40.6826,
    lng: -73.9754,
    address: "620 Atlantic Ave, Brooklyn, NY 11217",
    capacity: 17700,
  },
  {
    id: "yankee-stadium",
    name: "Yankee Stadium",
    aliases: ["Yankee Stadium"],
    lat: 40.8296,
    lng: -73.9262,
    address: "1 E 161st St, Bronx, NY 10451",
    capacity: 46500,
  },
  {
    id: "metlife",
    name: "MetLife Stadium",
    aliases: ["MetLife Stadium"],
    lat: 40.8135,
    lng: -74.0745,
    address: "1 MetLife Stadium Dr, East Rutherford, NJ 07073",
    capacity: 82500,
  },
  {
    id: "sports-illustrated-stadium",
    name: "Sports Illustrated Stadium",
    aliases: ["Sports Illustrated Stadium", "Red Bull Arena"],
    lat: 40.7369,
    lng: -74.1503,
    address: "600 Cape May St, Harrison, NJ 07029",
    capacity: 25000,
  },
  {
    id: "carnesecca",
    name: "Carnesecca Arena",
    aliases: ["Carnesecca Arena", "Lou Carnesecca Arena"],
    lat: 40.7222,
    lng: -73.7945,
    address: "8000 Utopia Pkwy, Queens, NY 11439",
    capacity: 5600,
  },
  {
    id: "javits",
    name: "Javits Center",
    aliases: ["Javits Center", "Jacob K. Javits Convention Center"],
    lat: 40.7576,
    lng: -74.0021,
    address: "429 11th Ave, New York, NY 10001",
    capacity: null,
  },
  {
    id: "prudential-center",
    name: "Prudential Center",
    aliases: ["Prudential Center"],
    lat: 40.7334,
    lng: -74.1711,
    address: "25 Lafayette St, Newark, NJ 07102",
    capacity: 16500,
  },
];

function norm(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

const INDEX = VENUES.flatMap((v) => v.aliases.map((a) => ({ key: norm(a), venue: v })));

/** Finds a known venue whose alias appears in the given venue name. */
export function findVenue(name: string | null | undefined): Venue | null {
  if (!name) return null;
  const n = norm(name);
  if (n.length < 4) return null;
  for (const { key, venue } of INDEX) {
    if (n === key || n.includes(key)) return venue;
  }
  return null;
}
