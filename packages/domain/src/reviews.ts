import { createHash } from "node:crypto";

export type ReviewFlagType = "suspicious" | "malicious_candidate";
export type ReviewFlagStatus = "open" | "confirmed" | "dismissed";

export interface ReviewerSignalInput {
  platform: string;
  platformUserKey: string;
  recentLowScoreCount: number;
  nearDuplicateCount: number;
  competitorMention: boolean;
  crossHotelHitCount: number;
}

export function hashReviewerKey(platform: string, platformUserKey: string): string {
  return createHash("sha256")
    .update(`${platform}:${platformUserKey}`)
    .digest("hex");
}

export function scoreMaliciousRisk(input: ReviewerSignalInput): {
  score: number;
  flagType: ReviewFlagType | null;
} {
  let score = 0;
  if (input.recentLowScoreCount >= 3) score += 0.35;
  if (input.nearDuplicateCount >= 2) score += 0.3;
  if (input.competitorMention) score += 0.2;
  if (input.crossHotelHitCount >= 2) score += 0.25;

  score = Math.min(1, score);

  if (score >= 0.7) {
    return { score, flagType: "malicious_candidate" };
  }
  if (score >= 0.35) {
    return { score, flagType: "suspicious" };
  }
  return { score, flagType: null };
}

export function assertFlagDecision(
  from: ReviewFlagStatus,
  to: ReviewFlagStatus,
): void {
  if (from !== "open") {
    throw new Error(`Flag already decided: ${from}`);
  }
  if (to !== "confirmed" && to !== "dismissed") {
    throw new Error(`Invalid flag decision: ${to}`);
  }
}
