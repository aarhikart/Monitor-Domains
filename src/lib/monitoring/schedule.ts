import type { IWebsiteSchedule } from "@/lib/db/models/Website";

export const DEFAULT_SCHEDULE: IWebsiteSchedule = {
  timeWindowEnabled: false,
  windowStart: "09:00",
  windowEnd: "21:00",
  dailyChecksEnabled: false,
  checksPerDay: 5,
  preferredTimes: ["08:00", "11:00", "14:00", "17:00", "20:00"],
  timezone: "UTC",
};

export function parseHhmmToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map((v) => parseInt(v, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return Math.max(0, Math.min(1439, h * 60 + m));
}

export function minutesToHhmm(totalMinutes: number): string {
  const norm = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function generateEvenTimes(
  count: number,
  windowEnabled: boolean,
  windowStart = "09:00",
  windowEnd = "21:00"
): string[] {
  const n = Math.max(1, Math.min(24, count));
  const startMin = windowEnabled ? parseHhmmToMinutes(windowStart) : 8 * 60;
  const endMin = windowEnabled ? parseHhmmToMinutes(windowEnd) : 22 * 60;
  const span =
    endMin > startMin ? endMin - startMin : 1440 - startMin + endMin;

  if (n === 1) {
    return [minutesToHhmm(startMin)];
  }
  const step = Math.floor(span / (n - 1));
  const times: string[] = [];
  for (let i = 0; i < n; i += 1) {
    times.push(minutesToHhmm(startMin + i * step));
  }
  return Array.from(new Set(times));
}

export function getZonedParts(date: Date, timeZone: string) {
  let tz = timeZone || "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz }).format(date);
  } catch {
    tz = "UTC";
  }

  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const parts = fmt.formatToParts(date);
  const get = (type: string) =>
    parseInt(parts.find((p) => p.type === type)?.value || "0", 10);

  const hour = get("hour") === 24 ? 0 : get("hour");
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour,
    minute: get("minute"),
    timeZone: tz,
  };
}

function zonedDateTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string
): Date {
  // Approximate UTC and refine with offset delta
  const guess = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
  const zoned = getZonedParts(guess, timeZone);
  const guessMins = Date.UTC(year, month - 1, day, hour, minute, 0) / 60000;
  const actualMins =
    Date.UTC(zoned.year, zoned.month - 1, zoned.day, zoned.hour, zoned.minute, 0) /
    60000;
  const diffMs = (guessMins - actualMins) * 60000;
  return new Date(guess.getTime() + diffMs);
}

export function isWithinTimeWindow(
  minuteOfDay: number,
  startMin: number,
  endMin: number
): boolean {
  if (startMin === endMin) return true;
  if (startMin < endMin) {
    return minuteOfDay >= startMin && minuteOfDay <= endMin;
  }
  // Overnight window e.g. 22:00 -> 06:00
  return minuteOfDay >= startMin || minuteOfDay <= endMin;
}

export function isCheckAllowedNow(
  schedule?: Partial<IWebsiteSchedule> | null,
  now = new Date()
): boolean {
  if (!schedule?.timeWindowEnabled) return true;
  const tz = schedule.timezone || "UTC";
  const parts = getZonedParts(now, tz);
  const currentMin = parts.hour * 60 + parts.minute;
  const startMin = parseHhmmToMinutes(schedule.windowStart || "09:00");
  const endMin = parseHhmmToMinutes(schedule.windowEnd || "21:00");
  return isWithinTimeWindow(currentMin, startMin, endMin);
}

export function computeNextScheduledCheckAt(
  intervalMinutes: number,
  schedule?: Partial<IWebsiteSchedule> | null,
  fromDate = new Date()
): Date {
  const tz = schedule?.timezone || "UTC";
  const windowEnabled = Boolean(schedule?.timeWindowEnabled);
  const startMin = parseHhmmToMinutes(schedule?.windowStart || "09:00");
  const endMin = parseHhmmToMinutes(schedule?.windowEnd || "21:00");

  if (
    schedule?.dailyChecksEnabled &&
    Array.isArray(schedule.preferredTimes) &&
    schedule.preferredTimes.length > 0
  ) {
    const validTimes = Array.from(new Set(schedule.preferredTimes))
      .map((t) => ({ raw: t, min: parseHhmmToMinutes(t) }))
      .filter((t) => !windowEnabled || isWithinTimeWindow(t.min, startMin, endMin))
      .sort((a, b) => a.min - b.min);

    const candidateList =
      validTimes.length > 0
        ? validTimes
        : Array.from(new Set(schedule.preferredTimes))
            .map((t) => ({ raw: t, min: parseHhmmToMinutes(t) }))
            .sort((a, b) => a.min - b.min);

    const base = getZonedParts(fromDate, tz);
    for (let dayOffset = 0; dayOffset <= 2; dayOffset += 1) {
      const targetDay = new Date(
        Date.UTC(base.year, base.month - 1, base.day + dayOffset)
      );
      const y = targetDay.getUTCFullYear();
      const m = targetDay.getUTCMonth() + 1;
      const d = targetDay.getUTCDate();

      for (const item of candidateList) {
        const h = Math.floor(item.min / 60);
        const min = item.min % 60;
        const utcCandidate = zonedDateTimeToUtc(y, m, d, h, min, tz);
        if (utcCandidate.getTime() > fromDate.getTime() + 15_000) {
          return utcCandidate;
        }
      }
    }
  }

  const candidate = new Date(fromDate.getTime() + intervalMinutes * 60_000);
  if (!windowEnabled) {
    return candidate;
  }

  const candParts = getZonedParts(candidate, tz);
  const candMin = candParts.hour * 60 + candParts.minute;
  if (isWithinTimeWindow(candMin, startMin, endMin)) {
    return candidate;
  }

  // Schedule at the next windowStart
  const startHour = Math.floor(startMin / 60);
  const startMinute = startMin % 60;
  for (let dayOffset = 0; dayOffset <= 2; dayOffset += 1) {
    const targetDay = new Date(
      Date.UTC(candParts.year, candParts.month - 1, candParts.day + dayOffset)
    );
    const utcStart = zonedDateTimeToUtc(
      targetDay.getUTCFullYear(),
      targetDay.getUTCMonth() + 1,
      targetDay.getUTCDate(),
      startHour,
      startMinute,
      tz
    );
    if (utcStart.getTime() > fromDate.getTime() + 15_000) {
      return utcStart;
    }
  }

  return candidate;
}
