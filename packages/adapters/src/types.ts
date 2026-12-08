export type SourceType =
  | "official_open_api"
  | "partner_feed"
  | "user_upload"
  | "stub";

export interface SourceAdapter<TInput, TItem> {
  readonly id: string;
  readonly sourceType: SourceType;
  fetch(input: TInput): Promise<TItem[]>;
}

export interface EventItem {
  name: string;
  startsOn: string;
  endsOn: string;
  venue: string;
  organizer: string | null;
  sourceUrl: string | null;
  lat?: number;
  lng?: number;
  attendance?: number;
}

export interface EventSearchInput {
  lat: number;
  lng: number;
  radiusKm: number;
  zip?: string;
}

export interface RateItem {
  externalHotelKey: string;
  stayDate: string;
  bar: number;
  currency: string;
  roomTypeHint?: string;
}

export interface RatePullInput {
  externalHotelKeys: string[];
  stayDates: string[];
}

export interface ReviewItem {
  platform: string;
  platformReviewId: string;
  platformUserKey: string | null;
  rating: number;
  content: string;
  reviewedAt: string;
}

export interface ReviewSyncInput {
  externalLocationKey: string;
}
