import { describe, expect, it } from "vitest";
import { DomainError } from "./errors";
import {
  budgetVariancePct,
  evaluateExpenseSeverity,
  momChangePct,
  yoyChangePct,
} from "./expense";

const policy = { thresholdPct: 10, redConsecutiveMonths: 3 };

describe("expense", () => {
  it("computes YoY, budget, MoM formulas", () => {
    expect(yoyChangePct(110, 100)).toBe(10);
    expect(budgetVariancePct(120, 100)).toBe(20);
    expect(momChangePct(105, 100)).toBe(5);
  });

  it("fails on zero baseline", () => {
    expect(() => yoyChangePct(10, 0)).toThrow(DomainError);
  });

  it("raises yellow for single over-threshold month", () => {
    expect(evaluateExpenseSeverity([false, true], policy)).toBe("yellow");
  });

  it("raises red for 3 consecutive overs", () => {
    expect(evaluateExpenseSeverity([true, true, true], policy)).toBe("red");
  });

  it("resets red streak when a month is under", () => {
    expect(evaluateExpenseSeverity([true, true, false], policy)).toBe("none");
    expect(evaluateExpenseSeverity([true, true, false, true], policy)).toBe(
      "yellow",
    );
  });

  it("supports configurable red months", () => {
    expect(
      evaluateExpenseSeverity([true, true], {
        thresholdPct: 10,
        redConsecutiveMonths: 2,
      }),
    ).toBe("red");
  });
});
