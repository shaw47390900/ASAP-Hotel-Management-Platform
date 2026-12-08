import { describe, expect, it } from "vitest";
import {
  assertFlagDecision,
  hashReviewerKey,
  scoreMaliciousRisk,
} from "./reviews";

describe("reviews", () => {
  it("hashes reviewer keys stably and distinctly by platform", () => {
    const a = hashReviewerKey("google", "user-1");
    const b = hashReviewerKey("google", "user-1");
    const c = hashReviewerKey("ota", "user-1");
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });

  it("flags suspicious and malicious candidates", () => {
    expect(
      scoreMaliciousRisk({
        platform: "google",
        platformUserKey: "u1",
        recentLowScoreCount: 1,
        nearDuplicateCount: 0,
        competitorMention: false,
        crossHotelHitCount: 0,
      }).flagType,
    ).toBeNull();

    expect(
      scoreMaliciousRisk({
        platform: "google",
        platformUserKey: "u1",
        recentLowScoreCount: 3,
        nearDuplicateCount: 0,
        competitorMention: false,
        crossHotelHitCount: 0,
      }).flagType,
    ).toBe("suspicious");

    expect(
      scoreMaliciousRisk({
        platform: "google",
        platformUserKey: "u1",
        recentLowScoreCount: 3,
        nearDuplicateCount: 2,
        competitorMention: true,
        crossHotelHitCount: 2,
      }).flagType,
    ).toBe("malicious_candidate");
  });

  it("allows confirm/dismiss only from open", () => {
    expect(() => assertFlagDecision("open", "confirmed")).not.toThrow();
    expect(() => assertFlagDecision("confirmed", "dismissed")).toThrow();
  });
});
