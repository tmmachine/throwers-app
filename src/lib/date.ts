const DEFAULT_APP_TIMEZONE = "Europe/Madrid";

export function getAppTimeZone(): string {
  const envZone = process.env.APP_TIMEZONE?.trim();
  if (!envZone) return DEFAULT_APP_TIMEZONE;
  try {
    Intl.DateTimeFormat("en-US", { timeZone: envZone });
    return envZone;
  } catch {
    return DEFAULT_APP_TIMEZONE;
  }
}

export function isValidISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [yearStr, monthStr, dayStr] = value.split("-");
  const year = Number.parseInt(yearStr, 10);
  const month = Number.parseInt(monthStr, 10);
  const day = Number.parseInt(dayStr, 10);

  const utcDate = new Date(Date.UTC(year, month - 1, day));
  return (
    utcDate.getUTCFullYear() === year &&
    utcDate.getUTCMonth() === month - 1 &&
    utcDate.getUTCDate() === day
  );
}

export function todayISO(now: Date = new Date()): string {
  const timeZone = getAppTimeZone();
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);

    const year = parts.find((p) => p.type === "year")?.value;
    const month = parts.find((p) => p.type === "month")?.value;
    const day = parts.find((p) => p.type === "day")?.value;

    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {
    // fallback if intl fails
  }
  return now.toISOString().slice(0, 10);
}

/** Monday of the week containing `dateISO`, as YYYY-MM-DD. */
export function startOfWeekISO(dateISO: string = todayISO()): string {
  if (!isValidISODate(dateISO)) {
    throw new RangeError(`Invalid ISO date: ${dateISO}`);
  }
  const [yearStr, monthStr, dayStr] = dateISO.split("-");
  const year = Number.parseInt(yearStr, 10);
  const month = Number.parseInt(monthStr, 10);
  const dayNum = Number.parseInt(dayStr, 10);

  const date = new Date(Date.UTC(year, month - 1, dayNum));
  const day = date.getUTCDay();
  const diff = (day + 6) % 7;
  date.setUTCDate(date.getUTCDate() - diff);
  return date.toISOString().slice(0, 10);
}

/** Sunday of the week containing `weekStartISO`, as YYYY-MM-DD. */
export function endOfWeekISO(weekStartISO: string = startOfWeekISO()): string {
  const date = new Date(`${weekStartISO}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 6);
  return date.toISOString().slice(0, 10);
}

export function formatDate(dateISO: string, locale = "es-ES"): string {
  if (!isValidISODate(dateISO)) return dateISO;
  return new Intl.DateTimeFormat(locale, {
    weekday: "short",
    day: "2-digit",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${dateISO}T00:00:00Z`));
}

export function formatDateTime(value: Date | null | undefined): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(value);
}
