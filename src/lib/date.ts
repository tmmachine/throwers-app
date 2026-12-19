export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Monday of the week containing `dateISO`, as YYYY-MM-DD. */
export function startOfWeekISO(dateISO: string = todayISO()): string {
  const date = new Date(`${dateISO}T00:00:00Z`);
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
