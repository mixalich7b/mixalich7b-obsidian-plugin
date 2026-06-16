const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

export function formatModifiedTime(mtime: number, now = Date.now()): string {
  const diffMs = Math.max(0, now - mtime);

  if (diffMs < HOUR_MS) {
    const minutes = Math.max(1, Math.floor(diffMs / MINUTE_MS));
    return `${minutes} мин`;
  }

  if (diffMs < DAY_MS) {
    const hours = Math.max(1, Math.floor(diffMs / HOUR_MS));
    return `${hours} ч`;
  }

  return formatCalendarDate(mtime, now);
}

function formatCalendarDate(mtime: number, now: number): string {
  const date = new Date(mtime);
  const currentYear = new Date(now).getFullYear();
  const includeYear = date.getFullYear() !== currentYear;

  const parts = new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "short",
    ...(includeYear ? { year: "numeric" } : {}),
  }).formatToParts(date);

  const day = parts.find((part) => part.type === "day")?.value ?? "";
  const month = parts.find((part) => part.type === "month")?.value ?? "";
  const year = parts.find((part) => part.type === "year")?.value;

  return [day, month, year].filter(Boolean).join(" ");
}
