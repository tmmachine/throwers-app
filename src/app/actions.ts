"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import {
  athleteMaxes,
  athletes,
  niggleReports,
  readinessLogs,
  sessions,
  strengthBlocks,
  throwBlocks,
} from "@/db/schema";
import { isValidISODate, todayISO } from "@/lib/date";
import { percentToKg } from "@/lib/metrics";
import {
  athleteInputSchema,
  sessionPlanSchema,
  type SessionPlanInput,
} from "@/lib/validation";
import type { BODY_AREAS, NIGGLE_KINDS, SIDES } from "@/lib/constants";

type BodyArea = (typeof BODY_AREAS)[number];
type Side = (typeof SIDES)[number];
type NiggleKind = (typeof NIGGLE_KINDS)[number];

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function optionalText(formData: FormData, key: string): string | null {
  const value = text(formData, key);
  return value === "" ? null : value;
}

function numberOrNull(formData: FormData, key: string): number | null {
  const value = text(formData, key).replace(",", ".");
  if (value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function intOrNull(formData: FormData, key: string): number | null {
  const value = numberOrNull(formData, key);
  return value === null ? null : Math.trunc(value);
}

function optionalDate(formData: FormData, key: string): string | null {
  const value = text(formData, key);
  if (value === "") return null;
  return isValidISODate(value) ? value : "INVALID";
}

function refreshAthlete(athleteId: number) {
  revalidatePath("/");
  revalidatePath(`/athletes/${athleteId}`);
}

export async function createAthlete(formData: FormData) {
  const bodyWeight = numberOrNull(formData, "bodyWeightKg");
  const parsed = athleteInputSchema.safeParse({
    name: text(formData, "name"),
    sex: optionalText(formData, "sex"),
    bodyWeightKg: bodyWeight,
    category: optionalText(formData, "category"),
    notes: optionalText(formData, "notes"),
  });

  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Datos no válidos";
    redirect(`/?error=${encodeURIComponent(message)}`);
  }

  const inserted = getDb()
    .insert(athletes)
    .values({
      name: parsed.data.name,
      sex: parsed.data.sex ?? null,
      bodyWeightKg: parsed.data.bodyWeightKg ?? null,
      category: parsed.data.category ?? null,
      notes: parsed.data.notes ?? null,
    })
    .returning({ id: athletes.id })
    .get();

  revalidatePath("/");
  redirect(`/athletes/${inserted.id}`);
}

export async function createSession(
  input: SessionPlanInput,
): Promise<{ error: string } | void> {
  const parsed = sessionPlanSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "No se pudo validar el entrenamiento",
    };
  }

  const plan = parsed.data;
  const db = getDb();
  const athlete = db
    .select({ id: athletes.id })
    .from(athletes)
    .where(eq(athletes.id, plan.athleteId))
    .get();

  if (!athlete) return { error: "El atleta no existe" };

  const maxRows = db
    .select({
      exerciseId: athleteMaxes.exerciseId,
      oneRepMaxKg: athleteMaxes.oneRepMaxKg,
    })
    .from(athleteMaxes)
    .where(eq(athleteMaxes.athleteId, plan.athleteId))
    .all();
  const maxByExercise = new Map(
    maxRows.map((row) => [row.exerciseId, row.oneRepMaxKg]),
  );

  try {
    const sessionId = db.transaction((tx) => {
      const session = tx
        .insert(sessions)
        .values({
          athleteId: plan.athleteId,
          date: plan.date,
          status: "planificada",
          type: plan.type,
          phase: plan.phase ?? null,
          week: plan.week ?? null,
          location: plan.location ?? null,
          focus: plan.focus ?? null,
          notes: plan.notes ?? null,
        })
        .returning({ id: sessions.id })
        .get();

      if (plan.throwBlocks.length > 0) {
        tx.insert(throwBlocks)
          .values(
            plan.throwBlocks.map((block, index) => ({
              sessionId: session.id,
              implementId: block.implementId,
              technique: block.technique,
              attempts: block.attempts,
              fouls: block.fouls ?? 0,
              bestMarkM: block.bestMarkM ?? null,
              rpe: block.rpe ?? null,
              notes: block.notes ?? null,
              orderIndex: index,
            })),
          )
          .run();
      }

      if (plan.strengthBlocks.length > 0) {
        tx.insert(strengthBlocks)
          .values(
            plan.strengthBlocks.map((block, index) => {
              const max = maxByExercise.get(block.exerciseId);
              const percentWeight =
                block.loadMode === "percent" &&
                block.targetPercent !== null &&
                block.targetPercent !== undefined &&
                max
                  ? percentToKg(block.targetPercent, max)
                  : null;

              return {
                sessionId: session.id,
                exerciseId: block.exerciseId,
                sets: block.sets,
                reps: block.reps,
                loadMode: block.loadMode,
                targetPercent:
                  block.loadMode === "percent"
                    ? (block.targetPercent ?? null)
                    : null,
                weightKg:
                  block.loadMode === "percent"
                    ? percentWeight
                    : (block.weightKg ?? null),
                rpe: block.rpe ?? null,
                restSec: block.restSec ?? null,
                tempo: block.tempo ?? null,
                notes: block.notes ?? null,
                orderIndex: index,
              };
            }),
          )
          .run();
      }

      return session.id;
    });

    refreshAthlete(plan.athleteId);
    redirect(`/athletes/${plan.athleteId}/sessions/${sessionId}`);
  } catch (error) {
    if (error instanceof Error && error.message === "NEXT_REDIRECT") throw error;
    if (
      typeof error === "object" &&
      error !== null &&
      "digest" in error &&
      typeof error.digest === "string" &&
      error.digest.startsWith("NEXT_REDIRECT")
    ) {
      throw error;
    }
    console.error(error);
    return { error: "No se pudo guardar el entrenamiento" };
  }
}

export async function markSessionCompleted(formData: FormData) {
  const athleteId = intOrNull(formData, "athleteId");
  const sessionId = intOrNull(formData, "sessionId");
  if (!athleteId || !sessionId) return;

  getDb()
    .update(sessions)
    .set({ status: "completada", updatedAt: new Date() })
    .where(
      and(eq(sessions.id, sessionId), eq(sessions.athleteId, athleteId)),
    )
    .run();

  refreshAthlete(athleteId);
  revalidatePath(`/athletes/${athleteId}/sessions/${sessionId}`);
}

export async function deleteSession(formData: FormData) {
  const athleteId = intOrNull(formData, "athleteId");
  const sessionId = intOrNull(formData, "sessionId");
  if (!athleteId || !sessionId) return;

  getDb()
    .delete(sessions)
    .where(
      and(eq(sessions.id, sessionId), eq(sessions.athleteId, athleteId)),
    )
    .run();

  refreshAthlete(athleteId);
  redirect(`/athletes/${athleteId}`);
}

export async function saveReadiness(formData: FormData) {
  const athleteId = intOrNull(formData, "athleteId");
  const sessionId = intOrNull(formData, "sessionId");
  const energy = intOrNull(formData, "energy");
  if (!athleteId || energy === null) return;

  const parsedDate = optionalDate(formData, "date");
  if (parsedDate === "INVALID") return;
  const dateValue = parsedDate ?? todayISO();

  const values = {
    athleteId,
    sessionId,
    date: dateValue,
    sleepHours: numberOrNull(formData, "sleepHours"),
    sleepQuality: intOrNull(formData, "sleepQuality"),
    energy,
    stress: intOrNull(formData, "stress"),
    soreness: intOrNull(formData, "soreness"),
    bodyWeightKg: numberOrNull(formData, "bodyWeightKg"),
    notes: optionalText(formData, "notes"),
  };

  const db = getDb();
  if (sessionId) {
    db.insert(readinessLogs)
      .values(values)
      .onConflictDoUpdate({
        target: readinessLogs.sessionId,
        set: {
          date: values.date,
          sleepHours: values.sleepHours,
          sleepQuality: values.sleepQuality,
          energy: values.energy,
          stress: values.stress,
          soreness: values.soreness,
          bodyWeightKg: values.bodyWeightKg,
          notes: values.notes,
        },
      })
      .run();
  } else {
    db.insert(readinessLogs)
      .values(values)
      .onConflictDoUpdate({
        target: [readinessLogs.athleteId, readinessLogs.date],
        targetWhere: sql`${readinessLogs.sessionId} is null`,
        set: {
          sleepHours: values.sleepHours,
          sleepQuality: values.sleepQuality,
          energy: values.energy,
          stress: values.stress,
          soreness: values.soreness,
          bodyWeightKg: values.bodyWeightKg,
          notes: values.notes,
        },
      })
      .run();
  }

  refreshAthlete(athleteId);
  if (sessionId) {
    revalidatePath(`/athletes/${athleteId}/sessions/${sessionId}`);
  }
}

export async function addNiggle(formData: FormData) {
  const athleteId = intOrNull(formData, "athleteId");
  const sessionId = intOrNull(formData, "sessionId");
  const severity = intOrNull(formData, "severity");
  const bodyArea = text(formData, "bodyArea") as BodyArea;
  const sideValue = text(formData, "side");
  const kind = text(formData, "kind") as NiggleKind;

  if (!athleteId || severity === null) return;

  getDb()
    .insert(niggleReports)
    .values({
      athleteId,
      sessionId,
      date: optionalDate(formData, "date") ?? todayISO(),
      bodyArea,
      side: sideValue === "" ? null : (sideValue as Side),
      kind,
      severity,
      impactsTraining: text(formData, "impactsTraining") === "on",
      notes: optionalText(formData, "notes"),
    })
    .run();

  refreshAthlete(athleteId);
  if (sessionId) {
    revalidatePath(`/athletes/${athleteId}/sessions/${sessionId}`);
  }
}

export async function resolveNiggle(formData: FormData) {
  const id = intOrNull(formData, "id");
  const athleteId = intOrNull(formData, "athleteId");
  const sessionId = intOrNull(formData, "sessionId");
  if (!id || !athleteId) return;

  getDb()
    .update(niggleReports)
    .set({ status: "resuelta", resolvedAt: new Date() })
    .where(
      and(eq(niggleReports.id, id), eq(niggleReports.athleteId, athleteId)),
    )
    .run();

  refreshAthlete(athleteId);
  if (sessionId) {
    revalidatePath(`/athletes/${athleteId}/sessions/${sessionId}`);
  }
}

export async function saveMaxes(formData: FormData) {
  const athleteId = intOrNull(formData, "athleteId");
  if (!athleteId) return;

  const testedAt = optionalDate(formData, "testedAt") ?? todayISO();
  const db = getDb();

  const upserts: { exerciseId: number; oneRepMaxKg: number }[] = [];
  const deletes: number[] = [];

  for (const [key, rawValue] of formData.entries()) {
    if (!key.startsWith("max_") || typeof rawValue !== "string") continue;
    const exerciseId = Number(key.slice(4));
    if (!Number.isInteger(exerciseId)) continue;
    const normalized = rawValue.trim().replace(",", ".");
    if (normalized === "") {
      deletes.push(exerciseId);
      continue;
    }
    const value = Number(normalized);
    if (Number.isFinite(value) && value > 0) {
      upserts.push({ exerciseId, oneRepMaxKg: value });
    }
  }

  db.transaction((tx) => {
    for (const exerciseId of deletes) {
      tx.delete(athleteMaxes)
        .where(
          and(
            eq(athleteMaxes.athleteId, athleteId),
            eq(athleteMaxes.exerciseId, exerciseId),
          ),
        )
        .run();
    }
    for (const row of upserts) {
      tx.insert(athleteMaxes)
        .values({
          athleteId,
          exerciseId: row.exerciseId,
          oneRepMaxKg: row.oneRepMaxKg,
          testedAt,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [athleteMaxes.athleteId, athleteMaxes.exerciseId],
          set: {
            oneRepMaxKg: row.oneRepMaxKg,
            testedAt,
            updatedAt: new Date(),
          },
        })
        .run();
    }
  });

  refreshAthlete(athleteId);
  revalidatePath(`/athletes/${athleteId}/maxes`);
  revalidatePath(`/athletes/${athleteId}/sessions/new`);
}
