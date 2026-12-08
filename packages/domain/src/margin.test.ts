import { describe, expect, it } from "vitest";
import { DomainError } from "./errors";
import {
  computeMarginKpis,
  evaluateMarginSeverity,
  marginVariancePct,
} from "./margin";

const policy = { thresholdPct: 10, redConsecutiveMonths: 3 };

describe("margin", () => {
  it("computes GOP margin and optional NOI", () => {
    expect(computeMarginKpis({ revenue: 1000, gop: 350, noi: 200 })).toEqual({
      gopMarginPct: 35,
      noiMarginPct: 20,
    });
    expect(computeMarginKpis({ revenue: 1000, gop: 350 }).noiMarginPct).toBeNull();
  });

  it("fails when revenue is not positive", () => {
    expect(() => computeMarginKpis({ revenue: 0, gop: 10 })).toThrow(DomainError);
  });

  it("alerts on margin decline vs baseline", () => {
    expect(marginVariancePct(27, 30)).toBeCloseTo(-10);
    expect(evaluateMarginSeverity([-10], policy)).toBe("yellow");
    expect(evaluateMarginSeverity([-10, -12, -15], policy)).toBe("red");
    expect(evaluateMarginSeverity([-5], policy)).toBe("none");
  });
});
