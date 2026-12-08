import type { ReviewItem, ReviewSyncInput, SourceAdapter } from "../types.js";

export class StubReviewAdapter
  implements SourceAdapter<ReviewSyncInput, ReviewItem>
{
  readonly id = "stub-reviews";
  readonly sourceType = "stub" as const;

  async fetch(input: ReviewSyncInput): Promise<ReviewItem[]> {
    return [
      {
        platform: "google",
        platformReviewId: `${input.externalLocationKey}-r1`,
        platformUserKey: "google-user-a",
        rating: 2,
        content: "Room was not clean and AC needed repair.",
        reviewedAt: "2026-09-01T12:00:00.000Z",
      },
      {
        platform: "google",
        platformReviewId: `${input.externalLocationKey}-r2`,
        platformUserKey: "google-user-b",
        rating: 5,
        content: "Excellent staff service and great breakfast.",
        reviewedAt: "2026-09-10T12:00:00.000Z",
      },
    ];
  }
}
