import { z } from "zod";
import { isValidISODate } from "./date";
import {
  LOAD_MODES,
  SESSION_TYPES,
  SEXES,
  THROW_TECHNIQUES,
  TRAINING_PHASES,
} from "./constants";

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha no válida (YYYY-MM-DD)")
  .refine(isValidISODate, "Fecha no válida (calendario incorrecto)");

const optionalText = (max = 1000) =>
  z.string().trim().max(max).optional().nullable();

export const throwBlockBaseSchema = z.object({
  implementId: z.number().int().positive(),
  technique: z.enum(THROW_TECHNIQUES),
  attempts: z.number().int().positive().max(500),
  fouls: z.number().int().min(0).max(500).default(0),
  bestMarkM: z.number().min(0).max(100).nullable().optional(),
  rpe: z.number().min(1).max(10).nullable().optional(),
  notes: optionalText(),
});

export const strengthBlockBaseSchema = z
  .object({
    exerciseId: z.number().int().positive(),
    sets: z.number().int().positive().max(50),
    reps: z.number().int().positive().max(200),
    loadMode: z.enum(LOAD_MODES).default("kg"),
    targetPercent: z.number().positive().max(100).nullable().optional(),
    weightKg: z.number().min(0).max(600).nullable().optional(),
    rpe: z.number().min(1).max(10).nullable().optional(),
    restSec: z.number().int().min(0).max(3600).nullable().optional(),
    tempo: optionalText(40),
    notes: optionalText(),
  })
  .refine(
    (block) =>
      block.loadMode === "percent"
        ? block.targetPercent !== null && block.targetPercent !== undefined
        : block.weightKg !== null && block.weightKg !== undefined,
    {
      message: "Indica un porcentaje de 1RM o un peso en kg",
      path: ["loadMode"],
    },
  );

export const throwBlockInputSchema = throwBlockBaseSchema;
export const strengthBlockInputSchema = strengthBlockBaseSchema;

export const throwBlockUpdateSchema = throwBlockBaseSchema.extend({
  id: z.number().int().positive().optional(),
});

export const strengthBlockUpdateSchema = strengthBlockBaseSchema.extend({
  id: z.number().int().positive().optional(),
});

const sessionFieldsSchema = {
  date: isoDate,
  type: z.enum(SESSION_TYPES),
  phase: z.enum(TRAINING_PHASES).nullable().optional(),
  week: z.number().int().min(0).max(60).nullable().optional(),
  location: optionalText(120),
  focus: optionalText(200),
  notes: optionalText(),
};

export const sessionPlanSchema = z
  .object({
    athleteId: z.number().int().positive(),
    ...sessionFieldsSchema,
    throwBlocks: z.array(throwBlockInputSchema).max(40).default([]),
    strengthBlocks: z.array(strengthBlockInputSchema).max(40).default([]),
  })
  .refine(
    (plan) => plan.throwBlocks.length + plan.strengthBlocks.length > 0,
    { message: "Añade al menos un bloque de lanzamiento o de fuerza" },
  );

export const sessionUpdateSchema = z.object({
  athleteId: z.number().int().positive(),
  sessionId: z.number().int().positive(),
  ...sessionFieldsSchema,
  throwBlocks: z.array(throwBlockUpdateSchema).max(40).default([]),
  strengthBlocks: z.array(strengthBlockUpdateSchema).max(40).default([]),
});

export const athleteInputSchema = z.object({
  name: z.string().trim().min(2, "El nombre es obligatorio").max(120),
  sex: z.enum(SEXES).nullable().optional(),
  bodyWeightKg: z.number().min(20).max(250).nullable().optional(),
  category: optionalText(80),
  notes: optionalText(),
});

export type ThrowBlockInput = z.infer<typeof throwBlockInputSchema>;
export type StrengthBlockInput = z.infer<typeof strengthBlockInputSchema>;
export type ThrowBlockUpdate = z.infer<typeof throwBlockUpdateSchema>;
export type StrengthBlockUpdate = z.infer<typeof strengthBlockUpdateSchema>;
export type SessionPlanInput = z.infer<typeof sessionPlanSchema>;
export type SessionUpdateInput = z.infer<typeof sessionUpdateSchema>;
export type AthleteInput = z.infer<typeof athleteInputSchema>;
