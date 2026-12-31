import { and, asc, desc, eq, gte, lte, isNull, ne, or, sql } from "drizzle-orm";
import { endOfWeekISO, startOfWeekISO } from "../lib/date";
import { getDb } from "./index";
import {
  athleteMaxes,
  athletes,
  exercises,
  implementsTable,
  niggleReports,
  readinessLogs,
  sessions,
  strengthBlocks,
  throwBlocks,
} from "./schema";

export function listAthletes() {
  return getDb()
    .select()
    .from(athletes)
    .orderBy(desc(athletes.isActive), asc(athletes.name))
    .all();
}

export function getAthlete(athleteId: number) {
  return getDb()
    .select()
    .from(athletes)
    .where(eq(athletes.id, athleteId))
    .get();
}

export function getAthletesCount() {
  const row = getDb()
    .select({ count: sql<number>`count(*)` })
    .from(athletes)
    .get();
  return row?.count ?? 0;
}

export function listExercises() {
  return getDb()
    .select()
    .from(exercises)
    .where(eq(exercises.isActive, true))
    .orderBy(asc(exercises.category), asc(exercises.name))
    .all();
}

export function listImplements() {
  return getDb()
    .select()
    .from(implementsTable)
    .where(eq(implementsTable.isActive, true))
    .orderBy(
      asc(implementsTable.discipline),
      desc(implementsTable.weightKg),
      asc(implementsTable.loadType),
    )
    .all();
}

export function getAthleteMaxes(athleteId: number) {
  return getDb()
    .select({
      exerciseId: athleteMaxes.exerciseId,
      oneRepMaxKg: athleteMaxes.oneRepMaxKg,
      testedAt: athleteMaxes.testedAt,
      notes: athleteMaxes.notes,
    })
    .from(athleteMaxes)
    .where(eq(athleteMaxes.athleteId, athleteId))
    .all();
}

export function getAthleteMaxMap(athleteId: number) {
  const rows = getAthleteMaxes(athleteId);
  return new Map(rows.map((row) => [row.exerciseId, row.oneRepMaxKg]));
}

export function listSessions(athleteId: number) {
  const db = getDb();
  return db
    .select({
      id: sessions.id,
      date: sessions.date,
      status: sessions.status,
      type: sessions.type,
      phase: sessions.phase,
      week: sessions.week,
      focus: sessions.focus,
      throwBlockCount: sql<number>`(
        select count(*) from ${throwBlocks}
        where ${throwBlocks.sessionId} = ${sessions.id}
      )`,
      strengthBlockCount: sql<number>`(
        select count(*) from ${strengthBlocks}
        where ${strengthBlocks.sessionId} = ${sessions.id}
      )`,
      attempts: sql<number>`coalesce((
        select sum(${throwBlocks.attempts}) from ${throwBlocks}
        where ${throwBlocks.sessionId} = ${sessions.id}
      ), 0)`,
      tonnage: sql<number>`coalesce((
        select sum(${strengthBlocks.sets} * ${strengthBlocks.reps} * coalesce(${strengthBlocks.weightKg}, 0))
        from ${strengthBlocks}
        where ${strengthBlocks.sessionId} = ${sessions.id}
      ), 0)`,
    })
    .from(sessions)
    .where(eq(sessions.athleteId, athleteId))
    .orderBy(desc(sessions.date), desc(sessions.id))
    .all();
}

export function getWeeklySummary(
  athleteId: number,
  weekStart: string = startOfWeekISO(),
) {
  const db = getDb();
  const weekEnd = endOfWeekISO(weekStart);
  const inWeek = and(
    eq(sessions.athleteId, athleteId),
    gte(sessions.date, weekStart),
    lte(sessions.date, weekEnd),
  );
  const completedWeek = and(
    inWeek,
    eq(sessions.status, "completada"),
  );

  const throwRow = db
    .select({
      blocks: sql<number>`count(*)`,
      attempts: sql<number>`coalesce(sum(${throwBlocks.attempts}), 0)`,
    })
    .from(throwBlocks)
    .innerJoin(sessions, eq(throwBlocks.sessionId, sessions.id))
    .where(completedWeek)
    .get();

  const strengthRow = db
    .select({
      blocks: sql<number>`count(*)`,
      sets: sql<number>`coalesce(sum(${strengthBlocks.sets}), 0)`,
      tonnage: sql<number>`coalesce(sum(${strengthBlocks.sets} * ${strengthBlocks.reps} * coalesce(${strengthBlocks.weightKg}, 0)), 0)`,
    })
    .from(strengthBlocks)
    .innerJoin(sessions, eq(strengthBlocks.sessionId, sessions.id))
    .where(completedWeek)
    .get();

  const sessionRow = db
    .select({
      planned: sql<number>`coalesce(sum(case when ${sessions.status} = 'planificada' then 1 else 0 end), 0)`,
      completed: sql<number>`coalesce(sum(case when ${sessions.status} = 'completada' then 1 else 0 end), 0)`,
      total: sql<number>`coalesce(sum(case when ${sessions.status} != 'cancelada' then 1 else 0 end), 0)`,
    })
    .from(sessions)
    .where(inWeek)
    .get();

  const readinessRow = db
    .select({
      energy: sql<number | null>`avg(${readinessLogs.energy})`,
      sleep: sql<number | null>`avg(${readinessLogs.sleepQuality})`,
      soreness: sql<number | null>`avg(${readinessLogs.soreness})`,
    })
    .from(readinessLogs)
    .leftJoin(sessions, eq(readinessLogs.sessionId, sessions.id))
    .where(
      and(
        eq(readinessLogs.athleteId, athleteId),
        gte(readinessLogs.date, weekStart),
        lte(readinessLogs.date, weekEnd),
        or(isNull(readinessLogs.sessionId), eq(sessions.status, "completada")),
      ),
    )
    .get();

  return {
    weekStart,
    weekEnd,
    throwBlocks: throwRow?.blocks ?? 0,
    attempts: throwRow?.attempts ?? 0,
    strengthBlocks: strengthRow?.blocks ?? 0,
    strengthSets: strengthRow?.sets ?? 0,
    tonnage: strengthRow?.tonnage ?? 0,
    sessionCount: sessionRow?.total ?? 0,
    plannedCount: sessionRow?.planned ?? 0,
    completedCount: sessionRow?.completed ?? 0,
    avgEnergy: readinessRow?.energy ?? null,
    avgSleep: readinessRow?.sleep ?? null,
    avgSoreness: readinessRow?.soreness ?? null,
  };
}

export function getSessionDetail(sessionId: number) {
  const db = getDb();
  const row = db
    .select({ session: sessions, athlete: athletes })
    .from(sessions)
    .innerJoin(athletes, eq(sessions.athleteId, athletes.id))
    .where(eq(sessions.id, sessionId))
    .get();

  if (!row) return null;

  const throws = db
    .select({ block: throwBlocks, implement: implementsTable })
    .from(throwBlocks)
    .innerJoin(implementsTable, eq(throwBlocks.implementId, implementsTable.id))
    .where(eq(throwBlocks.sessionId, sessionId))
    .orderBy(asc(throwBlocks.orderIndex), asc(throwBlocks.id))
    .all();

  const strength = db
    .select({ block: strengthBlocks, exercise: exercises })
    .from(strengthBlocks)
    .innerJoin(exercises, eq(strengthBlocks.exerciseId, exercises.id))
    .where(eq(strengthBlocks.sessionId, sessionId))
    .orderBy(asc(strengthBlocks.orderIndex), asc(strengthBlocks.id))
    .all();

  const readiness =
    db
      .select()
      .from(readinessLogs)
      .where(eq(readinessLogs.sessionId, sessionId))
      .get() ?? null;

  const niggles = db
    .select()
    .from(niggleReports)
    .where(eq(niggleReports.sessionId, sessionId))
    .orderBy(desc(niggleReports.date), desc(niggleReports.id))
    .all();

  return { ...row, throws, strength, readiness, niggles };
}

export function listActiveNiggles(athleteId: number) {
  return getDb()
    .select()
    .from(niggleReports)
    .where(
      and(
        eq(niggleReports.athleteId, athleteId),
        ne(niggleReports.status, "resuelta"),
      ),
    )
    .orderBy(desc(niggleReports.date), desc(niggleReports.id))
    .all();
}

export function listRecentNiggles(athleteId: number, limit = 5) {
  return getDb()
    .select()
    .from(niggleReports)
    .where(eq(niggleReports.athleteId, athleteId))
    .orderBy(desc(niggleReports.date), desc(niggleReports.id))
    .limit(limit)
    .all();
}

export function getLatestReadiness(athleteId: number) {
  return (
    getDb()
      .select()
      .from(readinessLogs)
      .where(eq(readinessLogs.athleteId, athleteId))
      .orderBy(desc(readinessLogs.date), desc(readinessLogs.id))
      .get() ?? null
  );
}
