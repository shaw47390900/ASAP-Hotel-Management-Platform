import { DomainError } from "./errors";

export type CompRole = "peer" | "pricing_power";

export interface CompBar {
  compId: string;
  bar: number;
  role: CompRole;
}

export interface PriceIndexInput {
  ownBar: number;
  comps: CompBar[];
  /** Prefer pricing_power comps when present (Phase 2). */
  preferPricingPower?: boolean;
}

export interface PriceAlertPolicy {
  /** Alert when index <= threshold. Default 0.8 */
  underIndexThreshold: number;
}

export type PriceAlertSeverity = "none" | "yellow";

export function computeReferenceBar(
  comps: CompBar[],
  preferPricingPower = false,
): number {
  if (comps.length === 0) {
    throw new DomainError("No competitor BARs available", "PRICING_NO_COMPS");
  }

  const pool =
    preferPricingPower && comps.some((c) => c.role === "pricing_power")
      ? comps.filter((c) => c.role === "pricing_power")
      : comps;

  const bars = pool.map((c) => c.bar);
  if (bars.some((b) => b <= 0)) {
    throw new DomainError("Competitor BAR must be positive", "PRICING_INVALID_BAR", {
      bars,
    });
  }

  return bars.reduce((a, b) => a + b, 0) / bars.length;
}

export function computePriceIndex(ownBar: number, referenceBar: number): number {
  if (referenceBar <= 0) {
    throw new DomainError(
      "Reference BAR must be positive to compute index",
      "PRICING_ZERO_REF",
      { ownBar, referenceBar },
    );
  }
  if (ownBar < 0) {
    throw new DomainError("Own BAR cannot be negative", "PRICING_INVALID_OWN", {
      ownBar,
    });
  }
  return ownBar / referenceBar;
}

export function evaluateUnderPriceAlert(
  index: number,
  policy: PriceAlertPolicy,
): PriceAlertSeverity {
  if (index <= policy.underIndexThreshold) {
    return "yellow";
  }
  return "none";
}

export function advisoryTargetBar(referenceBar: number, uplift = 0.2): number {
  if (referenceBar <= 0) {
    throw new DomainError("Reference BAR must be positive", "PRICING_ZERO_REF", {
      referenceBar,
    });
  }
  return referenceBar * (1 + uplift);
}

export function evaluateCompSetIndex(input: PriceIndexInput): {
  referenceBar: number;
  index: number;
} {
  const referenceBar = computeReferenceBar(
    input.comps,
    input.preferPricingPower ?? false,
  );
  const index = computePriceIndex(input.ownBar, referenceBar);
  return { referenceBar, index };
}
