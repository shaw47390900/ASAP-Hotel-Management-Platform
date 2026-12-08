import { describe, expect, it } from "vitest";
import { categorize } from "./classify";
import { extractFirstPublicEmail } from "./emails";
import { scoreFit } from "./fit";
import { haversineKm } from "./geo";
import { datePart, formatWhen } from "./meta";
import { parseIcal } from "./sources/ical";

const ICS = [
  "BEGIN:VCALENDAR",
  "BEGIN:VEVENT",
  "UID:abc-1",
  "SUMMARY:Regional Healthcare Summit",
  "DTSTART;TZID=America/New_York:20261215T090000",
  "DTEND;TZID=America/New_York:20261216T170000",
  "LOCATION:Javits Center\\, 429 11th Ave\\, New York\\, NY",
  "DESCRIPTION:Two-day conference\\nwith keynote",
  "GEO:40.7576;-74.0021",
  "ORGANIZER;CN=Health Assoc:mailto:events@example.org",
  "URL:https://example.org/summit",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "UID:abc-2",
  "SUMMARY:All day festival with a very long summary that is",
  "  folded across lines",
  "DTSTART;VALUE=DATE:20261220",
  "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");

describe("parseIcal", () => {
  const events = parseIcal(ICS);

  it("parses events, dates, geo and organizer", () => {
    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({
      uid: "abc-1",
      summary: "Regional Healthcare Summit",
      start: "2026-12-15T09:00:00",
      end: "2026-12-16T17:00:00",
      lat: 40.7576,
      lng: -74.0021,
      organizerName: "Health Assoc",
      organizerEmail: "events@example.org",
      url: "https://example.org/summit",
    });
    expect(events[0].location).toBe("Javits Center, 429 11th Ave, New York, NY");
  });

  it("handles DATE values and folded lines", () => {
    expect(events[1].start).toBe("2026-12-20");
    expect(events[1].summary).toContain("folded across lines");
  });
});

describe("haversineKm", () => {
  it("is ~0 for the same point and sane for known distance", () => {
    expect(haversineKm(40.7714, -73.8726, 40.7714, -73.8726)).toBeCloseTo(0, 5);
    // LaGuardia Marriott -> Citi Field is a few km
    const d = haversineKm(40.7714, -73.8726, 40.7571, -73.8458);
    expect(d).toBeGreaterThan(2);
    expect(d).toBeLessThan(4);
  });
});

describe("categorize", () => {
  it("prefers business keywords, then provider segment", () => {
    expect(categorize("Tech Trade Show", "Sports")).toBe("conference");
    expect(categorize("Mets vs Braves", "Sports")).toBe("sports");
    expect(categorize("Band Live", "Music")).toBe("concert");
    expect(categorize("Holiday Fair")).toBe("community");
  });
});

describe("scoreFit", () => {
  const base = { startsAt: "2026-12-15", endsAt: "2026-12-16", searchRadiusKm: 25 };

  it("rates a nearby multi-day conference as hot with meeting demand", () => {
    const fit = scoreFit({
      ...base,
      name: "Regional Healthcare Summit",
      category: "conference",
      distanceKm: 3,
    });
    expect(fit.tier).toBe("hot");
    expect(fit.meeting).toBeGreaterThanOrEqual(fit.rooms);
    expect(fit.rationale).toContain("meeting-room demand");
  });

  it("lowers scores with distance", () => {
    const near = scoreFit({ ...base, name: "Big Game", category: "sports", distanceKm: 1 });
    const far = scoreFit({ ...base, name: "Big Game", category: "sports", distanceKm: 24 });
    expect(near.rooms).toBeGreaterThan(far.rooms);
  });

  it("keeps small community events at nurture", () => {
    const fit = scoreFit({
      startsAt: "2026-12-15",
      endsAt: null,
      searchRadiusKm: 25,
      name: "Pop-up market",
      category: "other",
      distanceKm: 10,
    });
    expect(fit.tier).toBe("nurture");
  });
});

describe("date helpers", () => {
  it("formats literal local dates without timezone shifts", () => {
    expect(formatWhen("2026-12-19T19:00:00-05:00")).toBe("Dec 19, 2026, 7:00 PM");
    expect(formatWhen("2026-12-20")).toBe("Dec 20, 2026");
    expect(formatWhen(null)).toBe("—");
    expect(datePart("2026-12-19T19:00:00")).toBe("2026-12-19");
  });
});

describe("extractFirstPublicEmail", () => {
  it("finds mailto and plain emails, skipping blocked domains and images", () => {
    expect(
      extractFirstPublicEmail('<a href="mailto:events@venue.org">Contact</a>'),
    ).toBe("events@venue.org");
    expect(
      extractFirstPublicEmail("noreply@sentry.io logo@2x.png info@chamber.org"),
    ).toBe("info@chamber.org");
    expect(extractFirstPublicEmail("nothing here")).toBeNull();
  });
});
