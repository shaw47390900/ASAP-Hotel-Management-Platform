import type { RawEvent } from "../adapters";
import { categorize } from "../classify";
import { readOptionalJson } from "@/lib/data";

interface SampleLead {
  eventId: string;
  name: string;
  startsAt: string | null;
  endsAt: string | null;
  venue: string | null;
  organizer: string | null;
  sourceUrl: string | null;
  infoUrl: string | null;
  publicEmail: string | null;
  emailStatus: string;
  lat?: number | null;
  lng?: number | null;
  category?: RawEvent["category"];
}

/** Demo data from data/properties/<id>/sample-leads.json, used only when no live source answers. */
export async function fetchSample(propertyId: string): Promise<RawEvent[]> {
  const rows =
    (await readOptionalJson<SampleLead[]>(`properties/${propertyId}/sample-leads.json`)) ?? [];
  return rows.map((r) => ({
    id: `sample-${r.eventId}`,
    name: r.name,
    startsAt: r.startsAt,
    endsAt: r.endsAt,
    venue: r.venue,
    address: null,
    lat: r.lat ?? null,
    lng: r.lng ?? null,
    capacity: null,
    category: r.category ?? categorize(r.name),
    organizer: r.organizer,
    sourceUrl: r.sourceUrl,
    infoUrl: r.infoUrl,
    publicEmail: r.publicEmail,
    emailStatus: r.emailStatus,
    source: {
      id: "sample",
      label: "Sample data",
      type: "sample",
      url: r.sourceUrl,
    },
  }));
}
