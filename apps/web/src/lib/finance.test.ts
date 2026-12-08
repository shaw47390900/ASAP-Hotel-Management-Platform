import { describe, expect, it } from "vitest";
import { formatPct, pctChange } from "./finance";

describe("finance helpers", () => {
  it("computes percent change and formats", () => {
    expect(pctChange(110, 100)).toBe(10);
    expect(pctChange(10, 0)).toBeNull();
    expect(formatPct(10)).toBe("+10.0%");
    expect(formatPct(-5)).toBe("-5.0%");
    expect(formatPct(null)).toBe("n/a");
  });
});
