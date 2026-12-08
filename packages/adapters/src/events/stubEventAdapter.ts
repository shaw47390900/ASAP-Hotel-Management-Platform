import type { EventItem, EventSearchInput, SourceAdapter } from "../types.js";

/** Deterministic stub for local/CI until partner contracts are live. */
export class StubEventAdapter
  implements SourceAdapter<EventSearchInput, EventItem>
{
  readonly id = "stub-events";
  readonly sourceType = "stub" as const;

  async fetch(input: EventSearchInput): Promise<EventItem[]> {
    return [
      {
        name: "Regional Tech Summit",
        startsOn: "2026-11-12",
        endsOn: "2026-11-14",
        venue: `Convention Center near ${input.zip ?? "hotel"}`,
        organizer: "Regional Tech Association",
        sourceUrl: "https://example.com/events/tech-summit",
        lat: input.lat,
        lng: input.lng,
        attendance: 3500,
      },
      {
        name: "University Homecoming Weekend",
        startsOn: "2026-10-31",
        endsOn: "2026-11-01",
        venue: "State University Stadium",
        organizer: "State University Alumni Office",
        sourceUrl: "https://example.com/events/homecoming",
        lat: input.lat + 0.02,
        lng: input.lng + 0.01,
        attendance: 12000,
      },
    ];
  }
}
