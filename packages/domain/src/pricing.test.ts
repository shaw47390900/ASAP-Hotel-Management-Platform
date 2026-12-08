import { describe, expect, it } from "vitest";
import { DomainError } from "./errors";
import {
  advisoryTargetBar,
  computePriceIndex,
  computeReferenceBar,
  evaluateCompSetIndex,
  evaluateUnderPriceAlert,
} from "./pricing";

describe("pricing", () => {
  it("computes index 0.8 for 160/200", () => {
    expect(computePriceIndex(160, 200)).toBe(0.8);
  });

  it("alerts at default under-index threshold", () => {
    expect(evaluateUnderPriceAlert(0.8, { underIndexThreshold: 0.8 })).toBe(
      "yellow",
    );
    expect(evaluateUnderPriceAlert(0.75, { underIndexThreshold: 0.8 })).toBe(
      "yellow",
    );
    expect(evaluateUnderPriceAlert(0.9, { underIndexThreshold: 0.8 })).toBe(
      "none",
    );
  });

  it("fails fast on zero reference", () => {
    expect(() => computePriceIndex(100, 0)).toThrow(DomainError);
  });

  it("computes advisory target +20%", () => {
    expect(advisoryTargetBar(200, 0.2)).toBe(240);
  });

  it("prefers pricing_power comps when enabled", () => {
    const result = evaluateCompSetIndex({
      ownBar: 160,
      preferPricingPower: true,
      comps: [
        { compId: "a", bar: 200, role: "pricing_power" },
        { compId: "b", bar: 100, role: "peer" },
      ],
    });
    expect(result.referenceBar).toBe(200);
    expect(result.index).toBe(0.8);
  });

  it("falls back to peers when no pricing_power", () => {
    const ref = computeReferenceBar(
      [{ compId: "b", bar: 180, role: "peer" }],
      true,
    );
    expect(ref).toBe(180);
  });
});
