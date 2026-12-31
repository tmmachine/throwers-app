"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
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
import {
  clearSessionCookieOptions,
  createSessionToken,
  getAuthConfig,
  SESSION_COOKIE_NAME,
  sessionCookieOptions,
  verifyCredentials,
} from "@/lib/auth";
import { requireActionSession } from "@/lib/auth-guards";
import {
  checkLoginRateLimit,
  clearLoginAttempts,
  getClientIp,
  recordLoginFailure,
  sleep,
} from "@/lib/auth-rate-limit";
import { percentToKg } from "@/lib/metrics";
import {
  athleteInputSchema,
  sessionPlanSchema,
  sessionUpdateSchema,
  type SessionPlanInput,
  type SessionUpdateInput,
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

const GENERIC_LOGIN_ERROR = "No se pudo iniciar sesión";
const loginFormSchema = z.object({
  username: z.string().trim().min(1).max(200),
  password: z.string().min(1).max(200),
});

function refreshAthlete(athleteId: number) {
  revalidatePath("/");
  revalidatePath(`/athletes/${athleteId}`);
}

async function requireFormSession(): Promise<void> {
  if (!(await requireActionSession())) redirect("/login");
}

export async function login(
  _prevState: { error: string | null },
  formData: FormData,
): Promise<{ error: string | null }> {
  const rawPassword = formData.get("password");
  const parsed = loginFormSchema.safeParse({
    username: text(formData, "username"),
    password: typeof rawPassword === "string" ? rawPassword : "",
  });
  if (!parsed.success) {
    return { error: GENERIC_LOGIN_ERROR };
  }

  const requestHeaders = await headers();
  const ip = getClientIp(requestHeaders);
  const rateLimit = checkLoginRateLimit(ip);
  if (!rateLimit.allowed) {
    return { error: GENERIC_LOGIN_ERROR };
  }
  if (rateLimit.delayMs > 0) {
    await sleep(rateLimit.delayMs);
  }

  const configResult = getAuthConfig();
  if (configResult.status !== "ok") {
    recordLoginFailure(ip);
    return { error: GENERIC_LOGIN_ERROR };
  }

  const valid = verifyCredentials(
    parsed.data.username,
    parsed.data.password,
    configResult.config,
  );
  if (!valid) {
    recordLoginFailure(ip);
    return { error: GENERIC_LOGIN_ERROR };
  }

  clearLoginAttempts(ip);
  const token = createSessionToken(
    configResult.config.username,
    configResult.config.secret,
  );
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, sessionCookieOptions());
  redirect("/");
}

export async function logout(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", clearSessionCookieOptions());
  redirect("/login");
}

export async function createAthlete(formData: FormData) {
  await requireFormSession();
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
  if (!(await requireActionSession())) {
    return { error: "Sesión no válida o caducada" };
  }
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

  for (const block of plan.strengthBlocks) {
    if (block.loadMode === "percent") {
      const max = maxByExercise.get(block.exerciseId);
      if (!max || max <= 0) {
        return {
          error:
            "No hay 1RM registrado para el ejercicio seleccionado (necesario para modo porcentaje)",
        };
      }
    }
  }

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
  await requireFormSession();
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
  await requireFormSession();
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
  await requireFormSession();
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
  await requireFormSession();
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
  await requireFormSession();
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
  await requireFormSession();
  const athleteId = intOrNull(formData, "athleteId");
  if (!athleteId) return;

  const testedAt = optionalDate(formData, "testedAt") ?? todayISO();
  if (testedAt === "INVALID") {
    redirect(
      `/athletes/${athleteId}/maxes?error=${encodeURIComponent(
        "Fecha de test no válida",
      )}`,
    );
  }

  const db = getDb();
  const athlete = db
    .select({ id: athletes.id })
    .from(athletes)
    .where(eq(athletes.id, athleteId))
    .get();
  if (!athlete) {
    redirect(`/?error=${encodeURIComponent("El atleta no existe")}`);
  }

  const existingMaxes = db
    .select({
      exerciseId: athleteMaxes.exerciseId,
      oneRepMaxKg: athleteMaxes.oneRepMaxKg,
      testedAt: athleteMaxes.testedAt,
    })
    .from(athleteMaxes)
    .where(eq(athleteMaxes.athleteId, athleteId))
    .all();
  const existingMap = new Map(
    existingMaxes.map((row) => [row.exerciseId, row]),
  );

  const upserts: {
    exerciseId: number;
    oneRepMaxKg: number;
    testedAt: string;
  }[] = [];
  const deletes: number[] = [];

  for (const [key, rawValue] of formData.entries()) {
    if (!key.startsWith("max_") || typeof rawValue !== "string") continue;
    const exerciseId = Number(key.slice(4));
    if (!Number.isInteger(exerciseId)) continue;
    const normalized = rawValue.trim().replace(",", ".");
    if (normalized === "") {
      if (existingMap.has(exerciseId)) {
        deletes.push(exerciseId);
      }
      continue;
    }
    const value = Number(normalized);
    if (!Number.isFinite(value) || value <= 0 || value > 600) {
      redirect(
        `/athletes/${athleteId}/maxes?error=${encodeURIComponent(
          "Los valores de 1RM deben ser números positivos mayores que 0 (máx 600 kg)",
        )}`,
      );
    }

    const existing = existingMap.get(exerciseId);
    if (!existing || existing.oneRepMaxKg !== value) {
      upserts.push({ exerciseId, oneRepMaxKg: value, testedAt });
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
          testedAt: row.testedAt,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [athleteMaxes.athleteId, athleteMaxes.exerciseId],
          set: {
            oneRepMaxKg: row.oneRepMaxKg,
            testedAt: row.testedAt,
            updatedAt: new Date(),
          },
        })
        .run();
    }
  });

  refreshAthlete(athleteId);
  redirect(`/athletes/${athleteId}/maxes?success=1`);
}

export async function updateSession(
  input: SessionUpdateInput,
): Promise<{ error: string } | void> {
  if (!(await requireActionSession())) {
    return { error: "Sesión no válida o caducada" };
  }
  const parsed = sessionUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "No se pudieron validar los cambios",
    };
  }

  const payload = parsed.data;
  const db = getDb();

  const sessionRow = db
    .select({ id: sessions.id, athleteId: sessions.athleteId })
    .from(sessions)
    .where(
      and(
        eq(sessions.id, payload.sessionId),
        eq(sessions.athleteId, payload.athleteId),
      ),
    )
    .get();

  if (!sessionRow) {
    return { error: "La sesión no existe o no pertenece al atleta" };
  }

  // Comprobar que los IDs de bloque especificados pertenecen realmente a esta sesión
  const existingThrows = db
    .select({ id: throwBlocks.id })
    .from(throwBlocks)
    .where(eq(throwBlocks.sessionId, payload.sessionId))
    .all();
  const existingThrowIds = new Set(existingThrows.map((row) => row.id));

  const existingStrengths = db
    .select({ id: strengthBlocks.id })
    .from(strengthBlocks)
    .where(eq(strengthBlocks.sessionId, payload.sessionId))
    .all();
  const existingStrengthIds = new Set(existingStrengths.map((row) => row.id));

  const throwIdsInPayload = new Set<number>();
  for (const block of payload.throwBlocks) {
    if (block.id !== undefined) {
      if (!existingThrowIds.has(block.id)) {
        return { error: "Uno de los bloques de lanzamiento no pertenece a esta sesión" };
      }
      if (throwIdsInPayload.has(block.id)) {
        return { error: "Identificadores de bloques de lanzamiento duplicados" };
      }
      throwIdsInPayload.add(block.id);
    }
  }

  const strengthIdsInPayload = new Set<number>();
  for (const block of payload.strengthBlocks) {
    if (block.id !== undefined) {
      if (!existingStrengthIds.has(block.id)) {
        return { error: "Uno de los bloques de fuerza no pertenece a esta sesión" };
      }
      if (strengthIdsInPayload.has(block.id)) {
        return { error: "Identificadores de bloques de fuerza duplicados" };
      }
      strengthIdsInPayload.add(block.id);
    }
  }

  const maxRows = db
    .select({
      exerciseId: athleteMaxes.exerciseId,
      oneRepMaxKg: athleteMaxes.oneRepMaxKg,
    })
    .from(athleteMaxes)
    .where(eq(athleteMaxes.athleteId, payload.athleteId))
    .all();
  const maxByExercise = new Map(
    maxRows.map((row) => [row.exerciseId, row.oneRepMaxKg]),
  );

  for (const block of payload.strengthBlocks) {
    if (block.loadMode === "percent") {
      const max = maxByExercise.get(block.exerciseId);
      if (!max || max <= 0) {
        return {
          error:
            "No hay 1RM registrado para el ejercicio seleccionado (necesario para modo porcentaje)",
        };
      }
    }
  }

  try {
    db.transaction((tx) => {
      // 1. Actualizar metadatos de la sesión
      tx.update(sessions)
        .set({
          date: payload.date,
          type: payload.type,
          phase: payload.phase ?? null,
          week: payload.week ?? null,
          location: payload.location ?? null,
          focus: payload.focus ?? null,
          notes: payload.notes ?? null,
          updatedAt: new Date(),
        })
        .where(eq(sessions.id, payload.sessionId))
        .run();

      // 2. Procesar bloques de lanzamiento (actualizar existentes, insertar nuevos, eliminar ausentes)
      const throwIdsToKeep = new Set(
        payload.throwBlocks
          .map((b) => b.id)
          .filter((id): id is number => id !== undefined),
      );

      for (const existingId of existingThrowIds) {
        if (!throwIdsToKeep.has(existingId)) {
          tx.delete(throwBlocks)
            .where(
              and(
                eq(throwBlocks.id, existingId),
                eq(throwBlocks.sessionId, payload.sessionId),
              ),
            )
            .run();
        }
      }

      payload.throwBlocks.forEach((block, index) => {
        if (block.id !== undefined) {
          tx.update(throwBlocks)
            .set({
              implementId: block.implementId,
              technique: block.technique,
              attempts: block.attempts,
              fouls: block.fouls ?? 0,
              bestMarkM: block.bestMarkM ?? null,
              rpe: block.rpe ?? null,
              notes: block.notes ?? null,
              orderIndex: index,
            })
            .where(
              and(
                eq(throwBlocks.id, block.id),
                eq(throwBlocks.sessionId, payload.sessionId),
              ),
            )
            .run();
        } else {
          tx.insert(throwBlocks)
            .values({
              sessionId: payload.sessionId,
              implementId: block.implementId,
              technique: block.technique,
              attempts: block.attempts,
              fouls: block.fouls ?? 0,
              bestMarkM: block.bestMarkM ?? null,
              rpe: block.rpe ?? null,
              notes: block.notes ?? null,
              orderIndex: index,
            })
            .run();
        }
      });

      // 3. Procesar bloques de fuerza (actualizar existentes, insertar nuevos, eliminar ausentes)
      const strengthIdsToKeep = new Set(
        payload.strengthBlocks
          .map((b) => b.id)
          .filter((id): id is number => id !== undefined),
      );

      for (const existingId of existingStrengthIds) {
        if (!strengthIdsToKeep.has(existingId)) {
          tx.delete(strengthBlocks)
            .where(
              and(
                eq(strengthBlocks.id, existingId),
                eq(strengthBlocks.sessionId, payload.sessionId),
              ),
            )
            .run();
        }
      }

      payload.strengthBlocks.forEach((block, index) => {
        const max = maxByExercise.get(block.exerciseId);
        const percentWeight =
          block.loadMode === "percent" &&
          block.targetPercent !== null &&
          block.targetPercent !== undefined &&
          max
            ? percentToKg(block.targetPercent, max)
            : null;

        const values = {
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

        if (block.id !== undefined) {
          tx.update(strengthBlocks)
            .set(values)
            .where(
              and(
                eq(strengthBlocks.id, block.id),
                eq(strengthBlocks.sessionId, payload.sessionId),
              ),
            )
            .run();
        } else {
          tx.insert(strengthBlocks)
            .values({
              sessionId: payload.sessionId,
              ...values,
            })
            .run();
        }
      });
    });

    refreshAthlete(payload.athleteId);
    revalidatePath(`/athletes/${payload.athleteId}/sessions/${payload.sessionId}`);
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
    return { error: "No se pudo actualizar el entrenamiento" };
  }
}
