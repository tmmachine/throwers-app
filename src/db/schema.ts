import { relations, sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import {
  BODY_AREAS,
  DISCIPLINES,
  EXERCISE_CATEGORIES,
  IMPLEMENT_LOAD_TYPES,
  LOAD_MODES,
  MOVEMENT_PATTERNS,
  NIGGLE_KINDS,
  NIGGLE_STATUSES,
  SEXES,
  SESSION_STATUSES,
  SESSION_TYPES,
  SIDES,
  THROW_TECHNIQUES,
  TRAINING_PHASES,
} from "../lib/constants";

const createdAt = integer("created_at", { mode: "timestamp_ms" })
  .notNull()
  .default(sql`(unixepoch() * 1000)`);

export const athletes = sqliteTable("athletes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  sex: text("sex", { enum: SEXES }),
  birthDate: text("birth_date"),
  bodyWeightKg: real("body_weight_kg"),
  category: text("category"),
  notes: text("notes"),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
  createdAt,
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(unixepoch() * 1000)`),
});

export const implementsTable = sqliteTable(
  "implements",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull(),
    discipline: text("discipline", { enum: DISCIPLINES }).notNull(),
    weightKg: real("weight_kg").notNull(),
    loadType: text("load_type", { enum: IMPLEMENT_LOAD_TYPES })
      .notNull()
      .default("entrenamiento"),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    notes: text("notes"),
    createdAt,
  },
  (table) => [
    uniqueIndex("implements_identity_idx").on(
      table.discipline,
      table.weightKg,
      table.loadType,
    ),
    check("implements_weight_check", sql`${table.weightKg} > 0`),
  ],
);

export const exercises = sqliteTable(
  "exercises",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    name: text("name").notNull().unique(),
    category: text("category", { enum: EXERCISE_CATEGORIES }).notNull(),
    pattern: text("pattern", { enum: MOVEMENT_PATTERNS }),
    isUnilateral: integer("is_unilateral", { mode: "boolean" })
      .notNull()
      .default(false),
    isActive: integer("is_active", { mode: "boolean" }).notNull().default(true),
    notes: text("notes"),
    createdAt,
  },
  (table) => [index("exercises_category_idx").on(table.category)],
);

export const sessions = sqliteTable(
  "sessions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    athleteId: integer("athlete_id")
      .notNull()
      .references(() => athletes.id, { onDelete: "cascade" }),
    date: text("date").notNull(),
    startTime: text("start_time"),
    durationMin: integer("duration_min"),
    status: text("status", { enum: SESSION_STATUSES })
      .notNull()
      .default("planificada"),
    type: text("type", { enum: SESSION_TYPES }).notNull().default("mixta"),
    phase: text("phase", { enum: TRAINING_PHASES }),
    week: integer("week"),
    location: text("location"),
    focus: text("focus"),
    notes: text("notes"),
    createdAt,
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    index("sessions_athlete_date_idx").on(table.athleteId, table.date),
    index("sessions_date_idx").on(table.date),
    check(
      "sessions_status_check",
      sql`${table.status} in ('planificada','completada','cancelada')`,
    ),
    check(
      "sessions_type_check",
      sql`${table.type} in ('lanzamientos','fuerza','mixta','test','competencia','recuperacion')`,
    ),
  ],
);

export const throwBlocks = sqliteTable(
  "throw_blocks",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    sessionId: integer("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    implementId: integer("implement_id")
      .notNull()
      .references(() => implementsTable.id, { onDelete: "restrict" }),
    technique: text("technique", { enum: THROW_TECHNIQUES }).notNull(),
    attempts: integer("attempts").notNull(),
    fouls: integer("fouls").notNull().default(0),
    bestMarkM: real("best_mark_m"),
    avgMarkM: real("avg_mark_m"),
    bestAttemptNo: integer("best_attempt_no"),
    rpe: real("rpe"),
    notes: text("notes"),
    orderIndex: integer("order_index").notNull().default(0),
    createdAt,
  },
  (table) => [
    index("throw_blocks_session_idx").on(table.sessionId),
    index("throw_blocks_implement_idx").on(table.implementId),
    check("throw_blocks_attempts_check", sql`${table.attempts} > 0`),
    check("throw_blocks_fouls_check", sql`${table.fouls} >= 0`),
    check(
      "throw_blocks_marks_check",
      sql`${table.bestMarkM} is null or ${table.bestMarkM} >= 0`,
    ),
    check(
      "throw_blocks_rpe_check",
      sql`${table.rpe} is null or (${table.rpe} >= 1 and ${table.rpe} <= 10)`,
    ),
  ],
);

export const strengthBlocks = sqliteTable(
  "strength_blocks",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    sessionId: integer("session_id")
      .notNull()
      .references(() => sessions.id, { onDelete: "cascade" }),
    exerciseId: integer("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "restrict" }),
    sets: integer("sets").notNull(),
    reps: integer("reps").notNull(),
    loadMode: text("load_mode", { enum: LOAD_MODES })
      .notNull()
      .default("kg"),
    targetPercent: real("target_percent"),
    weightKg: real("weight_kg"),
    rpe: real("rpe"),
    restSec: integer("rest_sec"),
    tempo: text("tempo"),
    notes: text("notes"),
    orderIndex: integer("order_index").notNull().default(0),
    createdAt,
  },
  (table) => [
    index("strength_blocks_session_idx").on(table.sessionId),
    index("strength_blocks_exercise_idx").on(table.exerciseId),
    check("strength_blocks_sets_check", sql`${table.sets} > 0`),
    check("strength_blocks_reps_check", sql`${table.reps} > 0`),
    check(
      "strength_blocks_percent_check",
      sql`${table.targetPercent} is null or (${table.targetPercent} > 0 and ${table.targetPercent} <= 100)`,
    ),
    check(
      "strength_blocks_weight_check",
      sql`${table.weightKg} is null or ${table.weightKg} >= 0`,
    ),
    check(
      "strength_blocks_rpe_check",
      sql`${table.rpe} is null or (${table.rpe} >= 1 and ${table.rpe} <= 10)`,
    ),
  ],
);

export const athleteMaxes = sqliteTable(
  "athlete_maxes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    athleteId: integer("athlete_id")
      .notNull()
      .references(() => athletes.id, { onDelete: "cascade" }),
    exerciseId: integer("exercise_id")
      .notNull()
      .references(() => exercises.id, { onDelete: "cascade" }),
    oneRepMaxKg: real("one_rep_max_kg").notNull(),
    testedAt: text("tested_at"),
    notes: text("notes"),
    createdAt,
    updatedAt: integer("updated_at", { mode: "timestamp_ms" })
      .notNull()
      .default(sql`(unixepoch() * 1000)`),
  },
  (table) => [
    uniqueIndex("athlete_maxes_athlete_exercise_idx").on(
      table.athleteId,
      table.exerciseId,
    ),
    check("athlete_maxes_weight_check", sql`${table.oneRepMaxKg} > 0`),
  ],
);

export const readinessLogs = sqliteTable(
  "readiness_logs",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    athleteId: integer("athlete_id")
      .notNull()
      .references(() => athletes.id, { onDelete: "cascade" }),
    sessionId: integer("session_id").references(() => sessions.id, {
      onDelete: "cascade",
    }),
    date: text("date").notNull(),
    sleepHours: real("sleep_hours"),
    sleepQuality: integer("sleep_quality"),
    energy: integer("energy").notNull(),
    stress: integer("stress"),
    soreness: integer("soreness"),
    bodyWeightKg: real("body_weight_kg"),
    restingHr: integer("resting_hr"),
    notes: text("notes"),
    createdAt,
  },
  (table) => [
    uniqueIndex("readiness_logs_session_idx").on(table.sessionId),
    uniqueIndex("readiness_logs_athlete_date_null_session_idx")
      .on(table.athleteId, table.date)
      .where(sql`${table.sessionId} is null`),
    index("readiness_logs_athlete_date_idx").on(table.athleteId, table.date),
    check(
      "readiness_logs_energy_check",
      sql`${table.energy} between 1 and 5`,
    ),
    check(
      "readiness_logs_sleep_quality_check",
      sql`${table.sleepQuality} is null or ${table.sleepQuality} between 1 and 5`,
    ),
    check(
      "readiness_logs_stress_check",
      sql`${table.stress} is null or ${table.stress} between 1 and 5`,
    ),
    check(
      "readiness_logs_soreness_check",
      sql`${table.soreness} is null or ${table.soreness} between 1 and 5`,
    ),
  ],
);

export const niggleReports = sqliteTable(
  "niggle_reports",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    athleteId: integer("athlete_id")
      .notNull()
      .references(() => athletes.id, { onDelete: "cascade" }),
    sessionId: integer("session_id").references(() => sessions.id, {
      onDelete: "set null",
    }),
    date: text("date").notNull(),
    bodyArea: text("body_area", { enum: BODY_AREAS }).notNull(),
    side: text("side", { enum: SIDES }),
    kind: text("kind", { enum: NIGGLE_KINDS }).notNull(),
    severity: integer("severity").notNull(),
    status: text("status", { enum: NIGGLE_STATUSES })
      .notNull()
      .default("activa"),
    impactsTraining: integer("impacts_training", { mode: "boolean" })
      .notNull()
      .default(false),
    resolvedAt: integer("resolved_at", { mode: "timestamp_ms" }),
    notes: text("notes"),
    createdAt,
  },
  (table) => [
    index("niggle_reports_athlete_date_idx").on(table.athleteId, table.date),
    index("niggle_reports_status_idx").on(table.status),
    check(
      "niggle_reports_severity_check",
      sql`${table.severity} between 1 and 10`,
    ),
  ],
);

export const athletesRelations = relations(athletes, ({ many }) => ({
  sessions: many(sessions),
  maxes: many(athleteMaxes),
  readinessLogs: many(readinessLogs),
  niggles: many(niggleReports),
}));

export const sessionsRelations = relations(sessions, ({ one, many }) => ({
  athlete: one(athletes, {
    fields: [sessions.athleteId],
    references: [athletes.id],
  }),
  throwBlocks: many(throwBlocks),
  strengthBlocks: many(strengthBlocks),
  readiness: many(readinessLogs),
  niggles: many(niggleReports),
}));

export const throwBlocksRelations = relations(throwBlocks, ({ one }) => ({
  session: one(sessions, {
    fields: [throwBlocks.sessionId],
    references: [sessions.id],
  }),
  implement: one(implementsTable, {
    fields: [throwBlocks.implementId],
    references: [implementsTable.id],
  }),
}));

export const strengthBlocksRelations = relations(
  strengthBlocks,
  ({ one }) => ({
    session: one(sessions, {
      fields: [strengthBlocks.sessionId],
      references: [sessions.id],
    }),
    exercise: one(exercises, {
      fields: [strengthBlocks.exerciseId],
      references: [exercises.id],
    }),
  }),
);

export const athleteMaxesRelations = relations(athleteMaxes, ({ one }) => ({
  athlete: one(athletes, {
    fields: [athleteMaxes.athleteId],
    references: [athletes.id],
  }),
  exercise: one(exercises, {
    fields: [athleteMaxes.exerciseId],
    references: [exercises.id],
  }),
}));

export const readinessLogsRelations = relations(readinessLogs, ({ one }) => ({
  athlete: one(athletes, {
    fields: [readinessLogs.athleteId],
    references: [athletes.id],
  }),
  session: one(sessions, {
    fields: [readinessLogs.sessionId],
    references: [sessions.id],
  }),
}));

export const niggleReportsRelations = relations(niggleReports, ({ one }) => ({
  athlete: one(athletes, {
    fields: [niggleReports.athleteId],
    references: [athletes.id],
  }),
  session: one(sessions, {
    fields: [niggleReports.sessionId],
    references: [sessions.id],
  }),
}));

export type Athlete = typeof athletes.$inferSelect;
export type NewAthlete = typeof athletes.$inferInsert;
export type TrainingSession = typeof sessions.$inferSelect;
export type NewTrainingSession = typeof sessions.$inferInsert;
export type ThrowBlock = typeof throwBlocks.$inferSelect;
export type NewThrowBlock = typeof throwBlocks.$inferInsert;
export type StrengthBlock = typeof strengthBlocks.$inferSelect;
export type NewStrengthBlock = typeof strengthBlocks.$inferInsert;
export type Implement = typeof implementsTable.$inferSelect;
export type Exercise = typeof exercises.$inferSelect;
export type AthleteMax = typeof athleteMaxes.$inferSelect;
export type ReadinessLog = typeof readinessLogs.$inferSelect;
export type NiggleReport = typeof niggleReports.$inferSelect;
