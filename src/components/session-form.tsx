"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { createSession, updateSession } from "@/app/actions";
import {
  Card,
  SectionTitle,
  buttonGhost,
  buttonPrimary,
  buttonSecondary,
  inputClass,
  labelClass,
} from "@/components/ui";
import {
  LOAD_MODES,
  PHASE_LABELS,
  SESSION_TYPES,
  SESSION_TYPE_LABELS,
  THROW_TECHNIQUES,
  TECHNIQUE_LABELS,
  TRAINING_PHASES,
} from "@/lib/constants";
import { estimateOneRepMax, percentToKg, roundHalf } from "@/lib/metrics";
import type { SessionPlanInput, SessionUpdateInput } from "@/lib/validation";

type LoadMode = (typeof LOAD_MODES)[number];

export type ImplementOption = {
  id: number;
  name: string;
  discipline: string;
  weightKg: number;
  loadType: string;
};

export type ExerciseOption = {
  id: number;
  name: string;
  category: string;
  isUnilateral: boolean;
  oneRepMaxKg: number | null;
};

type ThrowRow = {
  key: string;
  id?: number;
  implementId: string;
  technique: string;
  attempts: string;
  fouls: string;
  bestMarkM: string;
  rpe: string;
  notes: string;
};

type StrengthRow = {
  key: string;
  id?: number;
  exerciseId: string;
  sets: string;
  reps: string;
  loadMode: LoadMode;
  targetPercent: string;
  weightKg: string;
  rpe: string;
  notes: string;
};

function newKey(): string {
  return Math.random().toString(36).slice(2, 10);
}

function parseNumber(value: string): number | null {
  const normalized = value.trim().replace(",", ".");
  if (normalized === "") return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

export function SessionForm({
  athleteId,
  athleteName,
  sessionId,
  initialData,
  implementsList,
  exercisesList,
}: {
  athleteId: number;
  athleteName: string;
  sessionId?: number;
  initialData?: {
    date: string;
    type: (typeof SESSION_TYPES)[number];
    phase?: string | null;
    week?: number | null;
    location?: string | null;
    focus?: string | null;
    notes?: string | null;
    throwRows: {
      id?: number;
      implementId: number;
      technique: string;
      attempts: number;
      fouls: number;
      bestMarkM?: number | null;
      rpe?: number | null;
      notes?: string | null;
    }[];
    strengthRows: {
      id?: number;
      exerciseId: number;
      sets: number;
      reps: number;
      loadMode: LoadMode;
      targetPercent?: number | null;
      weightKg?: number | null;
      rpe?: number | null;
      notes?: string | null;
    }[];
  };
  implementsList: ImplementOption[];
  exercisesList: ExerciseOption[];
}) {
  const isEditing = sessionId !== undefined;

  const [date, setDate] = useState(initialData?.date ?? new Date().toISOString().slice(0, 10));
  const [type, setType] = useState<(typeof SESSION_TYPES)[number]>(
    initialData?.type ?? "mixta",
  );
  const [phase, setPhase] = useState(initialData?.phase ?? "");
  const [week, setWeek] = useState(
    initialData?.week !== undefined && initialData?.week !== null
      ? String(initialData.week)
      : "",
  );
  const [location, setLocation] = useState(initialData?.location ?? "");
  const [focus, setFocus] = useState(initialData?.focus ?? "");
  const [notes, setNotes] = useState(initialData?.notes ?? "");

  const [throwRows, setThrowRows] = useState<ThrowRow[]>(
    initialData?.throwRows
      ? initialData.throwRows.map((row) => ({
          key: newKey(),
          id: row.id,
          implementId: String(row.implementId),
          technique: row.technique,
          attempts: String(row.attempts),
          fouls: String(row.fouls),
          bestMarkM: row.bestMarkM !== null && row.bestMarkM !== undefined ? String(row.bestMarkM) : "",
          rpe: row.rpe !== null && row.rpe !== undefined ? String(row.rpe) : "",
          notes: row.notes ?? "",
        }))
      : [],
  );

  const [strengthRows, setStrengthRows] = useState<StrengthRow[]>(
    initialData?.strengthRows
      ? initialData.strengthRows.map((row) => ({
          key: newKey(),
          id: row.id,
          exerciseId: String(row.exerciseId),
          sets: String(row.sets),
          reps: String(row.reps),
          loadMode: row.loadMode,
          targetPercent:
            row.targetPercent !== null && row.targetPercent !== undefined
              ? String(row.targetPercent)
              : "",
          weightKg:
            row.weightKg !== null && row.weightKg !== undefined
              ? String(row.weightKg)
              : "",
          rpe: row.rpe !== null && row.rpe !== undefined ? String(row.rpe) : "",
          notes: row.notes ?? "",
        }))
      : [],
  );

  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const maxByExercise = useMemo(
    () =>
      new Map(
        exercisesList
          .filter((exercise) => exercise.oneRepMaxKg !== null)
          .map((exercise) => [exercise.id, exercise.oneRepMaxKg as number]),
      ),
    [exercisesList],
  );

  const defaults = useMemo(
    () => ({
      implementId: implementsList[0] ? String(implementsList[0].id) : "",
      exerciseId: exercisesList[0] ? String(exercisesList[0].id) : "",
    }),
    [implementsList, exercisesList],
  );

  const summary = useMemo(() => {
    const attempts = throwRows.reduce(
      (total, row) => total + (parseNumber(row.attempts) ?? 0),
      0,
    );
    let sets = 0;
    let tonnage = 0;
    for (const row of strengthRows) {
      const rowSets = parseNumber(row.sets) ?? 0;
      const rowReps = parseNumber(row.reps) ?? 0;
      const exerciseId = Number(row.exerciseId);
      const max = maxByExercise.get(exerciseId);
      const weight =
        row.loadMode === "percent"
          ? (parseNumber(row.targetPercent) ?? 0) > 0 && max
            ? percentToKg(parseNumber(row.targetPercent) ?? 0, max)
            : 0
          : (parseNumber(row.weightKg) ?? 0);
      sets += rowSets;
      tonnage += rowSets * rowReps * weight;
    }
    return { attempts, sets, tonnage: Math.round(tonnage * 10) / 10 };
  }, [maxByExercise, strengthRows, throwRows]);

  function addThrow() {
    if (!defaults.implementId) return;
    setThrowRows((rows) => [
      ...rows,
      {
        key: newKey(),
        implementId: defaults.implementId,
        technique: "completo",
        attempts: "10",
        fouls: "0",
        bestMarkM: "",
        rpe: "",
        notes: "",
      },
    ]);
  }

  function addStrength() {
    if (!defaults.exerciseId) return;
    setStrengthRows((rows) => [
      ...rows,
      {
        key: newKey(),
        exerciseId: defaults.exerciseId,
        sets: "4",
        reps: "5",
        loadMode: "percent",
        targetPercent: "80",
        weightKg: "",
        rpe: "",
        notes: "",
      },
    ]);
  }

  function updateThrow(key: string, patch: Partial<ThrowRow>) {
    setThrowRows((rows) =>
      rows.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  }

  function updateStrength(key: string, patch: Partial<StrengthRow>) {
    setStrengthRows((rows) =>
      rows.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!isEditing && throwRows.length + strengthRows.length === 0) {
      setError("Añade al menos un bloque de lanzamiento o de fuerza.");
      return;
    }

    for (const row of strengthRows) {
      if (row.loadMode === "percent") {
        const max = maxByExercise.get(Number(row.exerciseId));
        if (!max || max <= 0) {
          setError(
            "El ejercicio seleccionado no tiene 1RM registrado. Añade el 1RM en Marcas antes de usar modo porcentaje.",
          );
          return;
        }
      }
    }

    startTransition(async () => {
      if (isEditing && sessionId !== undefined) {
        const payload: SessionUpdateInput = {
          athleteId,
          sessionId,
          date,
          type,
          phase: phase === "" ? undefined : (phase as SessionUpdateInput["phase"]),
          week: week === "" ? undefined : Number(week),
          location: location.trim() || undefined,
          focus: focus.trim() || undefined,
          notes: notes.trim() || undefined,
          throwBlocks: throwRows.map((row) => ({
            id: row.id,
            implementId: Number(row.implementId),
            technique: row.technique as SessionUpdateInput["throwBlocks"][number]["technique"],
            attempts: parseNumber(row.attempts) ?? 0,
            fouls: parseNumber(row.fouls) ?? 0,
            bestMarkM: parseNumber(row.bestMarkM),
            rpe: parseNumber(row.rpe),
            notes: row.notes.trim() || undefined,
          })),
          strengthBlocks: strengthRows.map((row) => ({
            id: row.id,
            exerciseId: Number(row.exerciseId),
            sets: parseNumber(row.sets) ?? 0,
            reps: parseNumber(row.reps) ?? 0,
            loadMode: row.loadMode,
            targetPercent:
              row.loadMode === "percent" ? parseNumber(row.targetPercent) : null,
            weightKg: row.loadMode === "kg" ? parseNumber(row.weightKg) : null,
            rpe: parseNumber(row.rpe),
            notes: row.notes.trim() || undefined,
          })),
        };

        const result = await updateSession(payload);
        if (result?.error) {
          setError(result.error);
        } else {
          setSuccessMessage("Cambios guardados correctamente.");
        }
      } else {
        const payload: SessionPlanInput = {
          athleteId,
          date,
          type,
          phase: phase === "" ? undefined : (phase as SessionPlanInput["phase"]),
          week: week === "" ? undefined : Number(week),
          location: location.trim() || undefined,
          focus: focus.trim() || undefined,
          notes: notes.trim() || undefined,
          throwBlocks: throwRows.map((row) => ({
            implementId: Number(row.implementId),
            technique: row.technique as SessionPlanInput["throwBlocks"][number]["technique"],
            attempts: parseNumber(row.attempts) ?? 0,
            fouls: parseNumber(row.fouls) ?? 0,
            bestMarkM: parseNumber(row.bestMarkM),
            rpe: parseNumber(row.rpe),
            notes: row.notes.trim() || undefined,
          })),
          strengthBlocks: strengthRows.map((row) => ({
            exerciseId: Number(row.exerciseId),
            sets: parseNumber(row.sets) ?? 0,
            reps: parseNumber(row.reps) ?? 0,
            loadMode: row.loadMode,
            targetPercent:
              row.loadMode === "percent" ? parseNumber(row.targetPercent) : null,
            weightKg: row.loadMode === "kg" ? parseNumber(row.weightKg) : null,
            rpe: parseNumber(row.rpe),
            notes: row.notes.trim() || undefined,
          })),
        };

        const result = await createSession(payload);
        if (result?.error) setError(result.error);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <SectionTitle
          title={isEditing ? "Editar sesión" : "Datos de la sesión"}
          subtitle={
            isEditing
              ? `Modifica los metadatos y bloques de la sesión de ${athleteName}.`
              : `Plan para ${athleteName}. Puedes completar marcas después.`
          }
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className={labelClass} htmlFor="session-date">
              Fecha *
            </label>
            <input
              id="session-date"
              type="date"
              required
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="session-type">
              Tipo
            </label>
            <select
              id="session-type"
              value={type}
              onChange={(event) =>
                setType(event.target.value as (typeof SESSION_TYPES)[number])
              }
              className={inputClass}
            >
              {SESSION_TYPES.map((sessionType) => (
                <option key={sessionType} value={sessionType}>
                  {SESSION_TYPE_LABELS[sessionType]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="session-phase">
              Fase
            </label>
            <select
              id="session-phase"
              value={phase}
              onChange={(event) => setPhase(event.target.value)}
              className={inputClass}
            >
              <option value="">Sin fase</option>
              {TRAINING_PHASES.map((item) => (
                <option key={item} value={item}>
                  {PHASE_LABELS[item]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="session-week">
              Semana / microciclo
            </label>
            <input
              id="session-week"
              type="number"
              min={0}
              max={60}
              value={week}
              onChange={(event) => setWeek(event.target.value)}
              placeholder="—"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="session-location">
              Lugar
            </label>
            <input
              id="session-location"
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              maxLength={120}
              placeholder="Pista, gimnasio…"
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className={labelClass} htmlFor="session-focus">
              Foco de la sesión
            </label>
            <input
              id="session-focus"
              value={focus}
              onChange={(event) => setFocus(event.target.value)}
              maxLength={200}
              placeholder="Ej. técnica de giros + fuerza máxima"
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <label className={labelClass} htmlFor="session-notes">
              Notas
            </label>
            <textarea
              id="session-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={2}
              maxLength={1000}
              placeholder="Objetivos, indicaciones técnicas…"
              className={inputClass}
            />
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <SectionTitle
            title="Bloques de lanzamiento"
            subtitle="Implemento, técnica e intentos."
            action={
              <button
                type="button"
                onClick={addThrow}
                className={buttonSecondary}
                disabled={implementsList.length === 0}
              >
                + Añadir
              </button>
            }
          />
          {implementsList.length === 0 ? (
            <p className="text-sm text-amber-300">
              No hay implementos en el catálogo. Ejecuta el seed.
            </p>
          ) : null}
          {throwRows.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-800 px-4 py-6 text-center text-sm text-zinc-500">
              Sin bloques de lanzamiento.
            </p>
          ) : (
            <div className="space-y-3">
              {throwRows.map((row, index) => (
                <div
                  key={row.key}
                  className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-3"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-wider text-orange-300">
                      Lanzamiento {index + 1}
                    </p>
                    <button
                      type="button"
                      className={buttonGhost}
                      onClick={() =>
                        setThrowRows((rows) =>
                          rows.filter((item) => item.key !== row.key),
                        )
                      }
                    >
                      Quitar
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="col-span-2">
                      <label className={labelClass}>Implemento</label>
                      <select
                        value={row.implementId}
                        onChange={(event) =>
                          updateThrow(row.key, {
                            implementId: event.target.value,
                          })
                        }
                        className={inputClass}
                      >
                        {implementsList.map((implement) => (
                          <option key={implement.id} value={implement.id}>
                            {implement.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={labelClass}>Técnica</label>
                      <select
                        value={row.technique}
                        onChange={(event) =>
                          updateThrow(row.key, {
                            technique: event.target.value,
                          })
                        }
                        className={inputClass}
                      >
                        {THROW_TECHNIQUES.map((technique) => (
                          <option key={technique} value={technique}>
                            {TECHNIQUE_LABELS[technique]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={labelClass}>Intentos</label>
                      <input
                        type="number"
                        min={1}
                        max={500}
                        required
                        value={row.attempts}
                        onChange={(event) =>
                          updateThrow(row.key, {
                            attempts: event.target.value,
                          })
                        }
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Nulos</label>
                      <input
                        type="number"
                        min={0}
                        max={500}
                        value={row.fouls}
                        onChange={(event) =>
                          updateThrow(row.key, { fouls: event.target.value })
                        }
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Mejor marca (m)</label>
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={row.bestMarkM}
                        onChange={(event) =>
                          updateThrow(row.key, {
                            bestMarkM: event.target.value,
                          })
                        }
                        placeholder="—"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>RPE</label>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        step="0.5"
                        value={row.rpe}
                        onChange={(event) =>
                          updateThrow(row.key, { rpe: event.target.value })
                        }
                        placeholder="—"
                        className={inputClass}
                      />
                    </div>
                    <div className="col-span-2">
                      <label className={labelClass}>Notas técnicas</label>
                      <input
                        value={row.notes}
                        onChange={(event) =>
                          updateThrow(row.key, { notes: event.target.value })
                        }
                        maxLength={1000}
                        placeholder="Sensaciones, correcciones…"
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <SectionTitle
            title="Bloques de fuerza"
            subtitle="Series, reps y kg o % de 1RM."
            action={
              <button
                type="button"
                onClick={addStrength}
                className={buttonSecondary}
                disabled={exercisesList.length === 0}
              >
                + Añadir
              </button>
            }
          />
          {exercisesList.length === 0 ? (
            <p className="text-sm text-amber-300">
              No hay ejercicios en el catálogo. Ejecuta el seed.
            </p>
          ) : null}
          {strengthRows.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-800 px-4 py-6 text-center text-sm text-zinc-500">
              Sin bloques de fuerza.
            </p>
          ) : (
            <div className="space-y-3">
              {strengthRows.map((row, index) => {
                const max = maxByExercise.get(Number(row.exerciseId)) ?? null;
                const percent = parseNumber(row.targetPercent);
                const computedKg =
                  row.loadMode === "percent" && max && percent
                    ? percentToKg(percent, max)
                    : null;
                const e1rm =
                  row.loadMode === "kg"
                    ? estimateOneRepMax(
                        parseNumber(row.weightKg) ?? 0,
                        parseNumber(row.reps) ?? 0,
                      )
                    : 0;

                return (
                  <div
                    key={row.key}
                    className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-3"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <p className="text-xs font-semibold uppercase tracking-wider text-orange-300">
                        Fuerza {index + 1}
                      </p>
                      <button
                        type="button"
                        className={buttonGhost}
                        onClick={() =>
                          setStrengthRows((rows) =>
                            rows.filter((item) => item.key !== row.key),
                          )
                        }
                      >
                        Quitar
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="col-span-2">
                        <label className={labelClass}>Ejercicio</label>
                        <select
                          value={row.exerciseId}
                          onChange={(event) =>
                            updateStrength(row.key, {
                              exerciseId: event.target.value,
                            })
                          }
                          className={inputClass}
                        >
                          {exercisesList.map((exercise) => (
                            <option key={exercise.id} value={exercise.id}>
                              {exercise.name}
                              {exercise.oneRepMaxKg
                                ? ` · 1RM ${roundHalf(exercise.oneRepMaxKg)} kg`
                                : ""}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className={labelClass}>Series</label>
                        <input
                          type="number"
                          min={1}
                          max={50}
                          required
                          value={row.sets}
                          onChange={(event) =>
                            updateStrength(row.key, {
                              sets: event.target.value,
                            })
                          }
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Reps</label>
                        <input
                          type="number"
                          min={1}
                          max={200}
                          required
                          value={row.reps}
                          onChange={(event) =>
                            updateStrength(row.key, {
                              reps: event.target.value,
                            })
                          }
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Modo de carga</label>
                        <select
                          value={row.loadMode}
                          onChange={(event) =>
                            updateStrength(row.key, {
                              loadMode: event.target.value as LoadMode,
                            })
                          }
                          className={inputClass}
                        >
                          <option value="percent">% de 1RM</option>
                          <option value="kg">Kilos</option>
                        </select>
                      </div>
                      <div>
                        {row.loadMode === "percent" ? (
                          <>
                            <label className={labelClass}>% 1RM</label>
                            <input
                              type="number"
                              min={1}
                              max={100}
                              step="0.5"
                              required
                              value={row.targetPercent}
                              onChange={(event) =>
                                updateStrength(row.key, {
                                  targetPercent: event.target.value,
                                })
                              }
                              className={inputClass}
                            />
                          </>
                        ) : (
                          <>
                            <label className={labelClass}>Peso (kg)</label>
                            <input
                              type="number"
                              min={0}
                              max={600}
                              step="0.5"
                              required
                              value={row.weightKg}
                              onChange={(event) =>
                                updateStrength(row.key, {
                                  weightKg: event.target.value,
                                })
                              }
                              placeholder="0 = corporal"
                              className={inputClass}
                            />
                          </>
                        )}
                      </div>
                      <div>
                        <label className={labelClass}>RPE</label>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          step="0.5"
                          value={row.rpe}
                          onChange={(event) =>
                            updateStrength(row.key, {
                              rpe: event.target.value,
                            })
                          }
                          placeholder="—"
                          className={inputClass}
                        />
                      </div>
                      <div className="col-span-2 rounded-lg bg-zinc-900/70 px-3 py-2 text-xs text-zinc-400">
                        {row.loadMode === "percent" ? (
                          max ? (
                            <span>
                              Carga calculada:{" "}
                              <span className="font-semibold text-orange-300">
                                {computedKg ?? "—"} kg
                              </span>{" "}
                              <span className="text-zinc-600">
                                (1RM {roundHalf(max)} kg)
                              </span>
                            </span>
                          ) : (
                            <span className="text-amber-300">
                              Sin 1RM para este ejercicio.{" "}
                              <Link
                                href={`/athletes/${athleteId}/maxes`}
                                className="underline hover:text-amber-200"
                              >
                                Añade la marca
                              </Link>{" "}
                              o usa kilos.
                            </span>
                          )
                        ) : e1rm > 0 ? (
                          <span>
                            1RM estimado del bloque:{" "}
                            <span className="font-semibold text-zinc-200">
                              {e1rm} kg
                            </span>
                          </span>
                        ) : (
                          <span>Sin carga externa (peso corporal).</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-zinc-400">
          <span>
            <span className="font-semibold text-zinc-100">
              {summary.attempts}
            </span>{" "}
            lanzamientos
          </span>
          <span>
            <span className="font-semibold text-zinc-100">
              {summary.sets}
            </span>{" "}
            series
          </span>
          <span>
            Tonelaje estimado:{" "}
            <span className="font-semibold text-zinc-100">
              {summary.tonnage} kg
            </span>
          </span>
        </div>
        <div className="flex items-center gap-3">
          {isEditing ? (
            <Link
              href={`/athletes/${athleteId}/sessions/${sessionId}`}
              className={buttonSecondary}
            >
              Volver al detalle
            </Link>
          ) : null}
          <button
            type="submit"
            disabled={pending}
            className={buttonPrimary}
          >
            {pending
              ? "Guardando…"
              : isEditing
                ? "Guardar cambios"
                : "Guardar entrenamiento"}
          </button>
        </div>
      </Card>

      {error ? (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      ) : null}

      {successMessage ? (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
          {successMessage}{" "}
          <Link
            href={`/athletes/${athleteId}/sessions/${sessionId}`}
            className="underline hover:text-emerald-200"
          >
            Ver detalle
          </Link>
        </div>
      ) : null}
    </form>
  );
}
