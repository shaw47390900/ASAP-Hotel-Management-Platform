import { DomainError } from "./errors";

export type ExpenseSeverity = "none" | "yellow" | "red";

export interface ExpenseAlertPolicy {
  /** Default 0.10 (10%) */
  thresholdPct: number;
  /** Consecutive months over threshold for red. Default 3 */
  redConsecutiveMonths: number;
}

export function percentChange(actual: number, baseline: number): number {
  if (baseline === 0) {
    throw new DomainError(
      "Baseline is zero; cannot compute percent change",
      "EXPENSE_ZERO_BASELINE",
      { actual, baseline },
    );
  }
  return ((actual - baseline) / baseline) * 100;
}

export function yoyChangePct(actual: number, priorYear: number): number {
  return percentChange(actual, priorYear);
}

export function budgetVariancePct(actual: number, budget: number): number {
  return percentChange(actual, budget);
}

export function momChangePct(actual: number, priorMonthActual: number): number {
  return percentChange(actual, priorMonthActual);
}

export function isOverThreshold(
  variancePct: number,
  thresholdPct: number,
): boolean {
  return variancePct >= thresholdPct;
}

/**
 * monthsOver: chronological oldest → newest booleans for "over threshold".
 */
export function evaluateExpenseSeverity(
  monthsOver: boolean[],
  policy: ExpenseAlertPolicy,
): ExpenseSeverity {
  if (monthsOver.length === 0) {
    return "none";
  }

  let streak = 0;
  for (let i = monthsOver.length - 1; i >= 0; i -= 1) {
    if (monthsOver[i]) {
      streak += 1;
    } else {
      break;
    }
  }

  if (streak >= policy.redConsecutiveMonths) {
    return "red";
  }
  if (monthsOver[monthsOver.length - 1]) {
    return "yellow";
  }
  return "none";
}
