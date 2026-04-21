import { APP_TIMEZONE } from "@/lib/constants";

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function getTodayInAppTimezone(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: APP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function assertDateOnly(value: string) {
  if (!DATE_ONLY_PATTERN.test(value)) {
    throw new Error(`Invalid date string: ${value}`);
  }

  return value;
}

export function parseDateOnly(value: string, hour = 12) {
  assertDateOnly(value);
  return new Date(`${value}T${String(hour).padStart(2, "0")}:00:00.000Z`);
}

export function formatDateOnly(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function addDays(value: string, days: number) {
  const next = parseDateOnly(value);
  next.setUTCDate(next.getUTCDate() + days);
  return formatDateOnly(next);
}

export function describeDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(parseDateOnly(value));
}

export function startAndEndOfDay(value: string) {
  assertDateOnly(value);
  const start = new Date(`${value}T00:00:00.000Z`);
  const end = new Date(`${value}T23:59:59.999Z`);
  return { start, end };
}
