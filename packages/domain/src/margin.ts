import { DomainError } from "./errors";
import {
  evaluateExpenseSeverity,
  percentChange,
  type ExpenseAlertPolicy,
  type ExpenseSeverity,
} from "./expense";

export interface MarginInputs {
  revenue: number;
  gop: number;
  noi?: number | null;
}

export interface MarginKpis {
  gopMarginPct: number;
  noiMarginPct: number | null;
}

export function computeMarginKpis(input: MarginInputs): MarginKpis {
  if (input.revenue <= 0) {
    throw new DomainError(
      "Revenue must be positive to compute margin",
      "MARGIN_ZERO_REVENUE",
      { revenue: input.revenue },
    );
  }

  const gopMarginPct = (input.gop / input.revenue) * 100;
  const noiMarginPct =
    input.noi === undefined || input.noi === null
      ? null
      : (input.noi / input.revenue) * 100;

  return { gopMarginPct, noiMarginPct };
}

export function marginVariancePct(
  actualMarginPct: number,
  baselineMarginPct: number,
): number {
  return percentChange(actualMarginPct, baselineMarginPct);
}

/**
 * monthlyVariancesPct: oldest → newest change vs baseline.
 * Alert when margin declined by >= threshold (variance <= -thresholdPct).
 */
export function evaluateMarginSeverity(
  monthlyVariancesPct: number[],
  policy: ExpenseAlertPolicy,
): ExpenseSeverity {
  const monthsOver = monthlyVariancesPct.map(
    (v) => v <= -policy.thresholdPct,
  );
  return evaluateExpenseSeverity(monthsOver, policy);
}
