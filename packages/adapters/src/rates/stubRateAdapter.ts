import type { RateItem, RatePullInput, SourceAdapter } from "../types.js";

export class StubRateAdapter
  implements SourceAdapter<RatePullInput, RateItem>
{
  readonly id = "stub-rates";
  readonly sourceType = "stub" as const;

  async fetch(input: RatePullInput): Promise<RateItem[]> {
    const items: RateItem[] = [];
    for (const key of input.externalHotelKeys) {
      for (const stayDate of input.stayDates) {
        items.push({
          externalHotelKey: key,
          stayDate,
          bar: 180 + key.length * 5,
          currency: "USD",
          roomTypeHint: "BAR",
        });
      }
    }
    return items;
  }
}
