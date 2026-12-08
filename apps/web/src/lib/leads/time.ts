/**
 * Converts a UTC ISO timestamp to the local wall-clock time in an IANA time
 * zone, returned as a plain "YYYY-MM-DDTHH:mm:ss" string (no offset).
 */
export function utcToLocalIso(utc: string, timeZone: string): string | null {
  const d = new Date(utc);
  if (Number.isNaN(d.getTime())) return null;
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    }).formatToParts(d);
  } catch {
    return null;
  }
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}T${get("hour")}:${get("minute")}:${get("second")}`;
}
