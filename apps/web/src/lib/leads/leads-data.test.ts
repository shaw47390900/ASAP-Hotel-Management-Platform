import { describe, expect, it } from "vitest";
import type { RawEvent } from "./adapters";
import { dedupe, namesSimilar } from "./dedupe";
import { canProbe } from "./emails";
import { scoreFit } from "./fit";
import { groupKey } from "./meta";
import { mapTmEvent, windows } from "./sources/ticketmaster";
import { utcToLocalIso } from "./time";
import { findVenue } from "./venues";

function raw(over: Partial<RawEvent> & { sourceId?: string }): RawEvent {
  const sourceId = over.sourceId ?? "a";
  return {
    id: `${sourceId}-1`,
    name: "Event",
    startsAt: "2027-04-10T19:10:00",
    endsAt: null,
    venue: null,
    address: null,
    lat: null,
    lng: null,
    capacity: null,
    category: "sports",
    organizer: null,
    sourceUrl: null,
    infoUrl: null,
    publicEmail: null,
    emailStatus: null,
    source: { id: sourceId, label: sourceId, type: "league", url: null },
    ...over,
  };
}

describe("utcToLocalIso", () => {
  it("converts UTC to the hotel's local time, including daylight saving", () => {
    expect(utcToLocalIso("2027-04-10T23:10:00Z", "America/New_York")).toBe("2027-04-10T19:10:00");
    expect(utcToLocalIso("2027-01-10T01:00:00Z", "America/New_York")).toBe("2027-01-09T20:00:00");
  });

  it("returns null for invalid input", () => {
    expect(utcToLocalIso("not a date", "America/New_York")).toBeNull();
  });
});

describe("findVenue", () => {
  it("resolves stadium names and aliases to coordinates and capacity", () => {
    expect(findVenue("Citi Field")).toMatchObject({ capacity: 41800 });
    expect(findVenue("Arthur Ashe Stadium")?.name).toMatch(/Tennis Center/);
    expect(findVenue("UBS Arena")?.lat).toBeCloseTo(40.7119, 3);
  });

  it("returns null for unknown venues", () => {
    expect(findVenue("Joe's Bar")).toBeNull();
    expect(findVenue(null)).toBeNull();
  });
});

describe("dedupe", () => {
  it("treats the same game reported with different names as one event", () => {
    expect(
      namesSimilar("Colorado Avalanche at New York Islanders", "New York Islanders vs. Colorado Avalanche"),
    ).toBe(true);
    expect(namesSimilar("Foo Fighters", "Slipknot")).toBe(false);
  });

  it("merges sources for the same event and keeps both references", () => {
    const merged = dedupe([
      raw({ sourceId: "nhl", name: "Colorado Avalanche at New York Islanders", lat: 40.7119, lng: -73.7261 }),
      raw({ sourceId: "ubs", name: "New York Islanders vs. Colorado Avalanche", venue: "UBS Arena" }),
    ]);
    expect(merged).toHaveLength(1);
    expect(merged[0].sources.map((s) => s.id)).toEqual(["nhl", "ubs"]);
    expect(merged[0].venue).toBe("UBS Arena");
  });

  it("keeps events on different days apart", () => {
    const merged = dedupe([
      raw({ sourceId: "a", name: "Mets vs Braves" }),
      raw({ sourceId: "b", name: "Mets vs Braves", startsAt: "2027-04-11T19:10:00" }),
    ]);
    expect(merged).toHaveLength(2);
  });
});

describe("ticketmaster helpers", () => {
  it("splits a range into 30-day windows without gaps", () => {
    const w = windows("2026-12-05", "2027-02-10");
    expect(w[0]).toEqual({ from: "2026-12-05", to: "2027-01-03" });
    expect(w[1].from).toBe("2027-01-04");
    expect(w[w.length - 1].to).toBe("2027-02-10");
  });

  it("maps an event using the promoter as organizer and the venue registry", () => {
    const e = mapTmEvent({
      id: "X1",
      name: "Rock Band Live",
      url: "https://www.ticketmaster.com/e/x1",
      dates: { start: { localDate: "2027-07-16", localTime: "19:30:00" } },
      classifications: [{ segment: { name: "Music" } }],
      promoter: { name: "Live Nation" },
      _embedded: { venues: [{ name: "Citi Field" }] },
    });
    expect(e).toMatchObject({
      startsAt: "2027-07-16T19:30:00",
      organizer: "Live Nation",
      category: "concert",
      capacity: 41800,
    });
    expect(e.lat).toBeCloseTo(40.7571, 3);
  });
});

describe("scoreFit with venue size", () => {
  const base = {
    name: "Rock Band Live",
    category: "concert" as const,
    startsAt: "2027-07-16T19:30:00",
    endsAt: null,
    distanceKm: 2,
    searchRadiusKm: 25,
  };

  it("scores a stadium show above the same show at a small venue", () => {
    const big = scoreFit({ ...base, capacity: 41800 });
    const small = scoreFit({ ...base, capacity: 800 });
    expect(big.rooms).toBeGreaterThan(small.rooms);
  });
});

describe("misc helpers", () => {
  it("groups nearby coordinates under one key", () => {
    expect(groupKey(40.75712, -73.84581)).toBe(groupKey(40.75698, -73.84604));
  });

  it("only probes organizer pages, not ticketing sites", () => {
    expect(canProbe(["https://www.ticketmaster.com/e/x1"])).toBe(false);
    expect(canProbe([null, "https://example.org/event"])).toBe(true);
  });
});

describe("email draft", () => {
  it("writes a periodic company draft and a dated event draft", async () => {
    const { buildEmailDraft } = await import("./draft");
    const hotel = {
      name: "New York LaGuardia Airport Marriott",
      address: "102-05 Ditmars Blvd",
      city: "East Elmhurst",
      state: "NY",
      zip: "11369",
      phone: "+1-718-565-8900",
      website: "https://example.com",
    };
    const company = buildEmailDraft(hotel, {
      id: "c1",
      name: "Vaughn College",
      startsAt: null,
      endsAt: null,
      venue: "Vaughn College",
      address: null,
      lat: 40.76,
      lng: -73.88,
      distanceKm: 1,
      capacity: null,
      category: "company",
      demandKind: "periodic",
      outreach: true,
      organizer: "Vaughn College",
      why: "Aviation training visits.",
      sourceUrl: null,
      infoUrl: null,
      publicEmail: null,
      emailStatus: "not_checked",
      sources: [],
      fit: { rooms: 40, meeting: 75, banquet: 35, tier: "hot", rationale: "test" },
    });
    expect(company.subject.toLowerCase()).toContain("meeting");
    expect(company.body).toContain("Vaughn College");

    const event = buildEmailDraft(hotel, {
      id: "e1",
      name: "NRF 2027: Retail's Big Show",
      startsAt: "2027-01-10",
      endsAt: "2027-01-12",
      venue: "Javits Center",
      address: null,
      lat: 40.75,
      lng: -74.0,
      distanceKm: 12,
      capacity: null,
      category: "conference",
      demandKind: "dated",
      outreach: true,
      organizer: "National Retail Federation",
      why: null,
      sourceUrl: null,
      infoUrl: null,
      publicEmail: null,
      emailStatus: "not_checked",
      sources: [],
      fit: { rooms: 70, meeting: 85, banquet: 55, tier: "hot", rationale: "conference" },
    });
    expect(event.subject).toContain("NRF");
    expect(event.body).toContain("National Retail Federation");
  });
});
