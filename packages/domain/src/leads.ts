export type LeadTier = "hot" | "warm" | "nurture";

export type EmailDraftStatus = "draft" | "approved" | "sent";

export interface LeadFitSignals {
  /** 0–1 estimated rooms demand fit */
  roomsFit: number;
  meetingFit: number;
  banquetFit: number;
  /** km from hotel; lower is better */
  distanceKm: number;
  /** days until event start */
  daysUntil: number;
  /** optional attendance; undefined does not crash scoring */
  attendance?: number;
}

export interface TierThresholds {
  hotMinScore: number;
  warmMinScore: number;
}

export const DEFAULT_TIER_THRESHOLDS: TierThresholds = {
  hotMinScore: 0.7,
  warmMinScore: 0.4,
};

export function scoreLeadFit(signals: LeadFitSignals): number {
  const demand =
    (clamp01(signals.roomsFit) +
      clamp01(signals.meetingFit) +
      clamp01(signals.banquetFit)) /
    3;

  const distanceScore = clamp01(1 - signals.distanceKm / 50);
  const timingScore =
    signals.daysUntil < 0
      ? 0
      : clamp01(1 - signals.daysUntil / 180);

  const attendanceScore =
    signals.attendance === undefined
      ? 0.5
      : clamp01(signals.attendance / 5000);

  return (
    demand * 0.45 +
    distanceScore * 0.2 +
    timingScore * 0.2 +
    attendanceScore * 0.15
  );
}

export function classifyLeadTier(
  signals: LeadFitSignals,
  thresholds: TierThresholds = DEFAULT_TIER_THRESHOLDS,
): LeadTier {
  const score = scoreLeadFit(signals);
  if (score >= thresholds.hotMinScore) return "hot";
  if (score >= thresholds.warmMinScore) return "warm";
  return "nurture";
}

export function assertDraftTransition(
  from: EmailDraftStatus,
  to: EmailDraftStatus,
): void {
  const allowed: Record<EmailDraftStatus, EmailDraftStatus[]> = {
    draft: ["approved"],
    approved: ["sent"],
    sent: [],
  };
  if (!allowed[from].includes(to)) {
    throw new Error(`Invalid draft transition ${from} -> ${to}`);
  }
}

export function selectTemplateRound(input: {
  hasReply: boolean;
  daysSinceSend: number | null;
  noReplyDays: number;
}): "first" | "second" {
  if (input.hasReply) return "second";
  if (
    input.daysSinceSend !== null &&
    input.daysSinceSend >= input.noReplyDays
  ) {
    return "second";
  }
  return "first";
}

function clamp01(n: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.min(1, Math.max(0, n));
}
