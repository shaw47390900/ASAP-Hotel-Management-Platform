import { fetchWithTimeout, type SearchContext } from "../adapters";
import type { HolidayInfo } from "../types";

/**
 * Public holidays from the free Nager.Date API (no key). Shown as demand
 * context next to the leads, not as leads themselves.
 */
export async function fetchHolidays(ctx: SearchContext): Promise<HolidayInfo[]> {
  const startYear = Number(ctx.window.from.slice(0, 4));
  const endYear = Number(ctx.window.to.slice(0, 4));
  const out: HolidayInfo[] = [];

  for (let year = startYear; year <= endYear; year++) {
    const res = await fetchWithTimeout(
      `https://date.nager.at/api/v3/PublicHolidays/${year}/${ctx.country || "US"}`,
      {},
      6000,
    );
    if (!res.ok) throw new Error(`Nager.Date ${res.status}`);
    const rows = (await res.json()) as Array<{ date: string; name: string }>;
    for (const r of rows) {
      if (r.date >= ctx.window.from && r.date <= ctx.window.to) {
        out.push({ date: r.date, name: r.name });
      }
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
