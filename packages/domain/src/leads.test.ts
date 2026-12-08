import { describe, expect, it } from "vitest";
import {
  assertDraftTransition,
  classifyLeadTier,
  selectTemplateRound,
} from "./leads";

describe("leads", () => {
  it("classifies hot / warm / nurture", () => {
    expect(
      classifyLeadTier({
        roomsFit: 1,
        meetingFit: 1,
        banquetFit: 1,
        distanceKm: 2,
        daysUntil: 14,
        attendance: 8000,
      }),
    ).toBe("hot");

    expect(
      classifyLeadTier({
        roomsFit: 0.5,
        meetingFit: 0.4,
        banquetFit: 0.3,
        distanceKm: 20,
        daysUntil: 60,
        attendance: 1000,
      }),
    ).toBe("warm");

    expect(
      classifyLeadTier({
        roomsFit: 0.1,
        meetingFit: 0.1,
        banquetFit: 0.1,
        distanceKm: 45,
        daysUntil: 160,
      }),
    ).toBe("nurture");
  });

  it("enforces draft approve before send", () => {
    expect(() => assertDraftTransition("draft", "sent")).toThrow();
    expect(() => assertDraftTransition("draft", "approved")).not.toThrow();
    expect(() => assertDraftTransition("approved", "sent")).not.toThrow();
  });

  it("selects second-round on reply or no-reply window", () => {
    expect(
      selectTemplateRound({
        hasReply: true,
        daysSinceSend: 1,
        noReplyDays: 5,
      }),
    ).toBe("second");
    expect(
      selectTemplateRound({
        hasReply: false,
        daysSinceSend: 5,
        noReplyDays: 5,
      }),
    ).toBe("second");
    expect(
      selectTemplateRound({
        hasReply: false,
        daysSinceSend: 2,
        noReplyDays: 5,
      }),
    ).toBe("first");
  });
});
