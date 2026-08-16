/**
 * The database stores absolute instants (timestamptz). A shop's "today" is a
 * local calendar day, so every daily figure has to be computed in the shop's
 * timezone — otherwise an evening sale in Vientiane lands on yesterday's report
 * once the server thinks in UTC.
 */
export const SHOP_TIMEZONE = process.env.POS_TIMEZONE || "Asia/Vientiane";

const partsFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: SHOP_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The calendar date in the shop's timezone, as YYYY-MM-DD. */
export function localDateISO(at: Date = new Date()): string {
  return partsFormatter.format(at);
}

/**
 * How far the shop's timezone is from UTC at a given instant, in minutes.
 * Derived rather than hard-coded so it stays right if the zone ever observes
 * daylight saving.
 */
function offsetMinutes(at: Date): number {
  const utc = new Date(at.toLocaleString("en-US", { timeZone: "UTC" }));
  const local = new Date(at.toLocaleString("en-US", { timeZone: SHOP_TIMEZONE }));
  return Math.round((local.getTime() - utc.getTime()) / 60_000);
}

/** The instant at which a local calendar date begins. */
export function startOfLocalDay(dateISO: string): Date {
  const [y, m, d] = dateISO.split("-").map(Number);
  const guess = new Date(Date.UTC(y, m - 1, d, 0, 0, 0));
  return new Date(guess.getTime() - offsetMinutes(guess) * 60_000);
}

/** The instant immediately after a local calendar date ends. */
export function endOfLocalDay(dateISO: string): Date {
  const start = startOfLocalDay(dateISO);
  return new Date(start.getTime() + 86_400_000);
}

/** Half-open [from, to) covering a run of local days, for report filters. */
export function localDateRange(from?: string, to?: string): { gte?: Date; lt?: Date } {
  const range: { gte?: Date; lt?: Date } = {};
  if (from) range.gte = startOfLocalDay(from);
  if (to) range.lt = endOfLocalDay(to);
  return range;
}

export function todayRange(): { gte: Date; lt: Date } {
  const today = localDateISO();
  return { gte: startOfLocalDay(today), lt: endOfLocalDay(today) };
}
