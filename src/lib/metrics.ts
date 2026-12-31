/** Epley estimate, rounded to the nearest 0.5 kg. */
export function estimateOneRepMax(weightKg: number, reps: number): number {
  if (weightKg <= 0 || reps <= 0) return 0;
  if (reps === 1) return roundHalf(weightKg);
  return roundHalf(weightKg * (1 + reps / 30));
}

export function roundHalf(value: number): number {
  return Math.round(value * 2) / 2;
}

export function percentToKg(percent: number, oneRepMaxKg: number): number {
  return roundHalf((percent / 100) * oneRepMaxKg);
}

export function blockTonnage(
  sets: number,
  reps: number,
  weightKg: number | null,
): number {
  if (!weightKg || weightKg <= 0) return 0;
  return Math.round(sets * reps * weightKg * 10) / 10;
}

export function formatKg(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  if (value === 0) return "Sin carga externa";
  return `${new Intl.NumberFormat("es-ES", {
    maximumFractionDigits: 2,
  }).format(value)} kg`;
}

export function formatMeters(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return `${new Intl.NumberFormat("es-ES", {
    maximumFractionDigits: 2,
  }).format(value)} m`;
}

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat("es-ES", {
    maximumFractionDigits: 1,
  }).format(value);
}
