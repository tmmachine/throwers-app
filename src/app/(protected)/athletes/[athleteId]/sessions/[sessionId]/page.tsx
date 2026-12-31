import Link from "next/link";
import { notFound } from "next/navigation";
import {
  addNiggle,
  deleteSession,
  markSessionCompleted,
  resolveNiggle,
  saveReadiness,
} from "@/app/actions";
import { ConfirmButton } from "@/components/confirm-button";
import {
  Badge,
  Card,
  EmptyState,
  SectionTitle,
  StatCard,
  buttonDanger,
  buttonPrimary,
  buttonSecondary,
  inputClass,
  labelClass,
} from "@/components/ui";
import { getSessionDetail } from "@/db/queries";
import {
  BODY_AREA_LABELS,
  BODY_AREAS,
  NIGGLE_KIND_LABELS,
  NIGGLE_KINDS,
  NIGGLE_STATUS_LABELS,
  PHASE_LABELS,
  SESSION_STATUS_LABELS,
  SESSION_TYPE_LABELS,
  SIDES,
  SIDE_LABELS,
  TECHNIQUE_LABELS,
} from "@/lib/constants";
import { formatDate } from "@/lib/date";
import { requirePageSession } from "@/lib/auth-guards";
import {
  blockTonnage,
  estimateOneRepMax,
  formatKg,
  formatMeters,
  formatNumber,
} from "@/lib/metrics";

export const dynamic = "force-dynamic";

export default async function SessionDetailPage({
  params,
}: {
  params: Promise<{ athleteId: string; sessionId: string }>;
}) {
  await requirePageSession();
  const { athleteId: rawAthleteId, sessionId: rawSessionId } = await params;
  const athleteId = Number(rawAthleteId);
  const sessionId = Number(rawSessionId);
  if (!Number.isInteger(athleteId) || !Number.isInteger(sessionId)) {
    notFound();
  }

  const detail = getSessionDetail(sessionId);
  if (!detail || detail.session.athleteId !== athleteId) notFound();

  const { session, athlete, throws, strength, readiness, niggles } = detail;

  const totalAttempts = throws.reduce(
    (total, row) => total + row.block.attempts,
    0,
  );
  const totalSets = strength.reduce(
    (total, row) => total + row.block.sets,
    0,
  );
  const totalTonnage = strength.reduce(
    (total, row) =>
      total +
      blockTonnage(
        row.block.sets,
        row.block.reps,
        row.block.weightKg,
      ),
    0,
  );
  const activeNiggles = niggles.filter(
    (niggle) => niggle.status !== "resuelta",
  );

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href={`/athletes/${athleteId}`}
            className="text-xs text-zinc-500 transition hover:text-zinc-300"
          >
            ← {athlete.name}
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-zinc-50">
              {formatDate(session.date)}
            </h1>
            <Badge
              tone={
                session.status === "completada"
                  ? "emerald"
                  : session.status === "cancelada"
                    ? "zinc"
                    : "amber"
              }
            >
              {SESSION_STATUS_LABELS[session.status]}
            </Badge>
            <Badge tone="orange">{SESSION_TYPE_LABELS[session.type]}</Badge>
          </div>
          <p className="mt-1 text-sm text-zinc-400">
            {[
              session.phase ? PHASE_LABELS[session.phase] : null,
              session.week ? `Semana ${session.week}` : null,
              session.location,
              session.focus,
            ]
              .filter(Boolean)
              .join(" · ") || "Sin detalles adicionales"}
          </p>
        </div>

        <div className="flex flex-wrap items-start gap-2">
          <Link
            href={`/athletes/${athleteId}/sessions/${sessionId}/edit`}
            className={buttonSecondary}
          >
            Editar sesión
          </Link>
          {session.status !== "completada" ? (
            <form action={markSessionCompleted}>
              <input type="hidden" name="athleteId" value={athleteId} />
              <input type="hidden" name="sessionId" value={sessionId} />
              <button type="submit" className={buttonPrimary}>
                Marcar completada
              </button>
            </form>
          ) : null}
          <form action={deleteSession}>
            <input type="hidden" name="athleteId" value={athleteId} />
            <input type="hidden" name="sessionId" value={sessionId} />
            <ConfirmButton
              className={buttonDanger}
              message="¿Eliminar esta sesión y todos sus bloques?"
            >
              Eliminar
            </ConfirmButton>
          </form>
        </div>
      </div>

      <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Lanzamientos"
          value={formatNumber(totalAttempts)}
          hint={`${throws.length} bloques`}
          accent
        />
        <StatCard
          label="Series de fuerza"
          value={formatNumber(totalSets)}
          hint={`${strength.length} ejercicios`}
        />
        <StatCard label="Tonelaje" value={formatKg(totalTonnage)} />
        <StatCard
          label="Molestias"
          value={`${activeNiggles.length}`}
          hint={`${niggles.length} registradas`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Card>
            <SectionTitle
              title="Lanzamientos"
              subtitle="Implemento, técnica e intentos planificados."
            />
            {throws.length === 0 ? (
              <p className="text-sm text-zinc-500">
                Sin bloques de lanzamiento.
              </p>
            ) : (
              <div className="space-y-3">
                {throws.map(({ block, implement }) => (
                  <div
                    key={block.id}
                    className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-zinc-100">
                          {implement.name}
                          <span className="ml-2 text-xs font-normal text-zinc-500">
                            {TECHNIQUE_LABELS[block.technique]}
                          </span>
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-500">
                          {block.attempts} intentos · {block.fouls} nulos
                          {block.rpe ? ` · RPE ${block.rpe}` : ""}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold text-orange-300">
                          {formatMeters(block.bestMarkM)}
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          mejor marca
                        </p>
                      </div>
                    </div>
                    {block.notes ? (
                      <p className="mt-2 text-xs text-zinc-400">
                        {block.notes}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card>
            <SectionTitle
              title="Fuerza y potencia"
              subtitle="Series, repeticiones, carga y RPE."
            />
            {strength.length === 0 ? (
              <p className="text-sm text-zinc-500">
                Sin bloques de fuerza.
              </p>
            ) : (
              <div className="space-y-3">
                {strength.map(({ block, exercise }) => (
                  <div
                    key={block.id}
                    className="rounded-xl border border-zinc-800 bg-zinc-950/40 p-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-zinc-100">
                          {exercise.name}
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-500">
                          {block.sets} × {block.reps} ·{" "}
                          {block.loadMode === "percent"
                            ? `${block.targetPercent ?? "—"}% 1RM → ${formatKg(block.weightKg)}`
                            : formatKg(block.weightKg)}
                          {block.rpe ? ` · RPE ${block.rpe}` : ""}
                        </p>
                      </div>
                      <div className="text-right text-xs text-zinc-400">
                        <p>
                          {formatKg(
                            blockTonnage(
                              block.sets,
                              block.reps,
                              block.weightKg,
                            ),
                          )}
                        </p>
                        <p className="text-[11px] text-zinc-600">tonelaje</p>
                      </div>
                    </div>
                    {block.weightKg !== null &&
                    block.weightKg !== undefined &&
                    block.weightKg > 0 &&
                    block.reps > 0 ? (
                      <p className="mt-2 text-[11px] text-zinc-500">
                        1RM estimado:{" "}
                        {formatKg(
                          estimateOneRepMax(
                            block.weightKg,
                            block.reps,
                          ),
                        )}
                      </p>
                    ) : null}
                    {block.notes ? (
                      <p className="mt-1 text-xs text-zinc-400">
                        {block.notes}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </Card>

          {session.notes ? (
            <Card>
              <SectionTitle title="Notas de la sesión" />
              <p className="whitespace-pre-line text-sm text-zinc-300">
                {session.notes}
              </p>
            </Card>
          ) : null}
        </div>

        <aside className="space-y-6">
          <Card>
            <SectionTitle
              title="Check-in de la sesión"
              subtitle="Energía, sueño y agujetas."
            />
            <form action={saveReadiness} className="space-y-3">
              <input type="hidden" name="athleteId" value={athleteId} />
              <input type="hidden" name="sessionId" value={sessionId} />
              <input type="hidden" name="date" value={session.date} />
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={labelClass} htmlFor="detail-sleep-hours">
                    Horas de sueño
                  </label>
                  <input
                    id="detail-sleep-hours"
                    name="sleepHours"
                    type="number"
                    min={0}
                    max={24}
                    step="0.5"
                    defaultValue={readiness?.sleepHours ?? ""}
                    placeholder="8"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass} htmlFor="detail-weight">
                    Peso corporal (kg)
                  </label>
                  <input
                    id="detail-weight"
                    name="bodyWeightKg"
                    type="number"
                    min={20}
                    max={250}
                    step="0.1"
                    defaultValue={readiness?.bodyWeightKg ?? ""}
                    placeholder="—"
                    className={inputClass}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={labelClass} htmlFor="detail-energy">
                    Energía (1-5) *
                  </label>
                  <select
                    id="detail-energy"
                    name="energy"
                    required
                    defaultValue={readiness?.energy ?? 3}
                    className={inputClass}
                  >
                    {[1, 2, 3, 4, 5].map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass} htmlFor="detail-sleep">
                    Calidad del sueño
                  </label>
                  <select
                    id="detail-sleep"
                    name="sleepQuality"
                    defaultValue={readiness?.sleepQuality ?? 3}
                    className={inputClass}
                  >
                    {[1, 2, 3, 4, 5].map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass} htmlFor="detail-stress">
                    Estrés
                  </label>
                  <select
                    id="detail-stress"
                    name="stress"
                    defaultValue={readiness?.stress ?? 2}
                    className={inputClass}
                  >
                    {[1, 2, 3, 4, 5].map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass} htmlFor="detail-soreness">
                    Agujetas
                  </label>
                  <select
                    id="detail-soreness"
                    name="soreness"
                    defaultValue={readiness?.soreness ?? 2}
                    className={inputClass}
                  >
                    {[1, 2, 3, 4, 5].map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className={labelClass} htmlFor="detail-readiness-notes">
                  Notas
                </label>
                <input
                  id="detail-readiness-notes"
                  name="notes"
                  maxLength={1000}
                  defaultValue={readiness?.notes ?? ""}
                  placeholder="Cómo llegas a la sesión…"
                  className={inputClass}
                />
              </div>
              <button type="submit" className={`${buttonPrimary} w-full`}>
                {readiness ? "Actualizar check-in" : "Guardar check-in"}
              </button>
            </form>
          </Card>

          <Card>
            <SectionTitle
              title="Molestias de la sesión"
              subtitle="Registra cualquier aviso articular."
            />
            {niggles.length > 0 ? (
              <ul className="mb-4 space-y-2">
                {niggles.map((niggle) => (
                  <li
                    key={niggle.id}
                    className={`rounded-xl border p-3 ${
                      niggle.status === "resuelta"
                        ? "border-zinc-800 bg-zinc-950/30 opacity-60"
                        : "border-red-500/20 bg-red-500/5"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium text-zinc-200">
                          {BODY_AREA_LABELS[niggle.bodyArea]}
                          {niggle.side
                            ? ` · ${SIDE_LABELS[niggle.side]}`
                            : ""}
                        </p>
                        <p className="text-xs text-zinc-500">
                          {NIGGLE_KIND_LABELS[niggle.kind]} · {niggle.severity}
                          /10 · {NIGGLE_STATUS_LABELS[niggle.status]}
                        </p>
                      </div>
                      {niggle.status !== "resuelta" ? (
                        <form action={resolveNiggle}>
                          <input
                            type="hidden"
                            name="athleteId"
                            value={athleteId}
                          />
                          <input
                            type="hidden"
                            name="sessionId"
                            value={sessionId}
                          />
                          <input type="hidden" name="id" value={niggle.id} />
                          <button
                            type="submit"
                            className="rounded-lg px-2 py-1 text-[11px] font-medium text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100"
                          >
                            Resolver
                          </button>
                        </form>
                      ) : null}
                    </div>
                    {niggle.notes ? (
                      <p className="mt-1 text-xs text-zinc-400">
                        {niggle.notes}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}

            <form action={addNiggle} className="space-y-3">
              <input type="hidden" name="athleteId" value={athleteId} />
              <input type="hidden" name="sessionId" value={sessionId} />
              <input type="hidden" name="date" value={session.date} />
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className={labelClass} htmlFor="detail-area">
                    Zona
                  </label>
                  <select
                    id="detail-area"
                    name="bodyArea"
                    className={inputClass}
                  >
                    {BODY_AREAS.map((area) => (
                      <option key={area} value={area}>
                        {BODY_AREA_LABELS[area]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass} htmlFor="detail-side">
                    Lado
                  </label>
                  <select
                    id="detail-side"
                    name="side"
                    className={inputClass}
                    defaultValue=""
                  >
                    <option value="">—</option>
                    {SIDES.map((side) => (
                      <option key={side} value={side}>
                        {SIDE_LABELS[side]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass} htmlFor="detail-kind">
                    Tipo
                  </label>
                  <select
                    id="detail-kind"
                    name="kind"
                    className={inputClass}
                  >
                    {NIGGLE_KINDS.map((kind) => (
                      <option key={kind} value={kind}>
                        {NIGGLE_KIND_LABELS[kind]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass} htmlFor="detail-severity">
                    Severidad (1-10)
                  </label>
                  <input
                    id="detail-severity"
                    name="severity"
                    type="number"
                    min={1}
                    max={10}
                    required
                    defaultValue={3}
                    className={inputClass}
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-zinc-400">
                <input
                  type="checkbox"
                  name="impactsTraining"
                  className="h-4 w-4 rounded border-zinc-700 bg-zinc-900"
                />
                Limita el entrenamiento
              </label>
              <div>
                <label className={labelClass} htmlFor="detail-niggle-notes">
                  Notas
                </label>
                <input
                  id="detail-niggle-notes"
                  name="notes"
                  maxLength={1000}
                  placeholder="Cuándo aparece, cómo evoluciona…"
                  className={inputClass}
                />
              </div>
              <button type="submit" className={`${buttonSecondary} w-full`}>
                Añadir molestia
              </button>
            </form>
          </Card>
        </aside>
      </div>

      {throws.length === 0 && strength.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="Sesión sin bloques"
            description="Esta sesión no tiene lanzamientos ni fuerza. Puedes eliminarla y volver a definirla."
          />
        </div>
      ) : null}
    </div>
  );
}
