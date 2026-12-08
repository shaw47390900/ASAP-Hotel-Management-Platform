import { describe, expect, it } from "vitest";
import { StubEventAdapter } from "./events/stubEventAdapter.js";
import { StubRateAdapter } from "./rates/stubRateAdapter.js";
import { StubReviewAdapter } from "./reviews/stubReviewAdapter.js";

describe("stub adapters", () => {
  it("returns events for a geo search", async () => {
    const events = await new StubEventAdapter().fetch({
      lat: 40.7,
      lng: -74.0,
      radiusKm: 25,
      zip: "10001",
    });
    expect(events.length).toBeGreaterThan(0);
    expect(events[0]?.name).toBeTruthy();
  });

  it("returns rates for keys and dates", async () => {
    const rates = await new StubRateAdapter().fetch({
      externalHotelKeys: ["comp-a"],
      stayDates: ["2026-11-01"],
    });
    expect(rates).toHaveLength(1);
    expect(rates[0]?.bar).toBeGreaterThan(0);
  });

  it("returns reviews for a location", async () => {
    const reviews = await new StubReviewAdapter().fetch({
      externalLocationKey: "hotel-1",
    });
    expect(reviews).toHaveLength(2);
  });
});
