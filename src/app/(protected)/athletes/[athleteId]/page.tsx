import Link from "next/link";
import { notFound } from "next/navigation";
import { addNiggle, resolveNiggle, saveReadiness } from "@/app/actions";
import {
  Badge,
  Card,
  EmptyState,
  SectionTitle,
  StatCard,
  buttonGhost,
  buttonPrimary,
  buttonSecondary,
  inputClass,
  labelClass,
} from "@/components/ui";
import {
  getAthlete,
  getLatestReadiness,
  getWeeklySummary,
  listActiveNiggles,
  listSessions,
} from "@/db/queries";
import {
  BODY_AREA_LABELS,
  BODY_AREAS,
  NIGGLE_KIND_LABELS,
  NIGGLE_KINDS,
  PHASE_LABELS,
  SESSION_STATUS_LABELS,
  SESSION_TYPE_LABELS,
  SEX_LABELS,
  SIDES,
  SIDE_LABELS,
} from "@/lib/constants";
import { formatDate, startOfWeekISO, todayISO } from "@/lib/date";
import { requirePageSession } from "@/lib/auth-guards";
import { formatKg, formatNumber } from "@/lib/metrics";

export const dynamic = "force-dynamic";

function statusTone(status: "planificada" | "completada" | "cancelada") {
  if (status === "completada") return "emerald" as const;
  if (status === "cancelada") return "zinc" as const;
  return "amber" as const;
}

export default async function AthletePage({
  params,
}: {
  params: Promise<{ athleteId: string }>;
}) {
  await requirePageSession();
  const { athleteId: rawId } = await params;
  const athleteId = Number(rawId);
  if (!Number.isInteger(athleteId)) notFound();

  const athlete = getAthlete(athleteId);
  if (!athlete) notFound();

  const weekly = getWeeklySummary(athleteId);
  const sessions = listSessions(athleteId);
  const activeNiggles = listActiveNiggles(athleteId);
  const readiness = getLatestReadiness(athleteId);
  const today = todayISO();

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8">
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/"
            className="text-xs text-zinc-500 transition hover:text-zinc-300"
          >
            ← Todos los atletas
          </Link>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-zinc-50">
            {athlete.name}
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            {[
              athlete.sex ? SEX_LABELS[athlete.sex] : null,
              athlete.category,
              athlete.bodyWeightKg ? `${athlete.bodyWeightKg} kg` : null,
            ]
              .filter(Boolean)
              .join(" · ") || "Sin datos de perfil"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/athletes/${athleteId}/maxes`}
            className={buttonSecondary}
          >
            Marcas 1RM
          </Link>
          <Link
            href={`/athletes/${athleteId}/sessions/new`}
            className={buttonPrimary}
          >
            + Definir entrenamiento
          </Link>
        </div>
      </div>

      <section className="mb-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-300">
            Semana del {formatDate(startOfWeekISO())}
          </h2>
          <span className="text-[11px] text-zinc-500">
            {weekly.completedCount}/{weekly.sessionCount} sesiones completadas
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard
            label="Lanzamientos"
            value={formatNumber(weekly.attempts)}
            hint={`${weekly.throwBlocks} bloques completados`}
            accent
          />
          <StatCard
            label="Tonelaje fuerza"
            value={formatKg(weekly.tonnage)}
            hint={`${weekly.strengthSets} series completadas`}
          />
          <StatCard
            label="Sesiones"
            value={`${weekly.completedCount}`}
            hint={`${weekly.plannedCount} planificadas · ${weekly.sessionCount} totales`}
          />
          <StatCard
            label="Molestias activas"
            value={`${activeNiggles.length}`}
            hint={
              weekly.avgSoreness !== null
                ? `Agujetas media ${formatNumber(weekly.avgSoreness)}/5`
                : "Sin check-in esta semana"
            }
          />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section>
          <SectionTitle
            title="Entrenamientos"
            subtitle="Planes y sesiones registradas."
            action={
              <Link
                href={`/athletes/${athleteId}/sessions/new`}
                className={buttonGhost}
              >
                Nueva sesión
              </Link>
            }
          />

          {sessions.length === 0 ? (
            <EmptyState
              title="Sin entrenamientos"
              description="Define el primer entrenamiento con bloques de lanzamiento y fuerza."
              action={
                <Link
                  href={`/athletes/${athleteId}/sessions/new`}
                  className={buttonPrimary}
                >
                  Definir entrenamiento
                </Link>
              }
            />
          ) : (
            <ul className="space-y-3">
              {sessions.map((session) => (
                <li key={session.id}>
                  <Link
                    href={`/athletes/${athleteId}/sessions/${session.id}`}
                    className="block rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 transition hover:border-zinc-600 hover:bg-zinc-900"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-zinc-100">
                          {formatDate(session.date)}
                          <span className="ml-2 font-normal text-zinc-500">
                            {SESSION_TYPE_LABELS[session.type]}
                          </span>
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-500">
                          {[
                            session.week ? `Semana ${session.week}` : null,
                            session.phase
                              ? PHASE_LABELS[session.phase]
                              : null,
                            session.focus,
                          ]
                            .filter(Boolean)
                            .join(" · ") || "Sin foco definido"}
                        </p>
                      </div>
                      <Badge tone={statusTone(session.status)}>
                        {SESSION_STATUS_LABELS[session.status]}
                      </Badge>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-400">
                      <span>{session.attempts} lanzamientos</span>
                      <span>{formatKg(session.tonnage)} de tonelaje</span>
                      <span>
                        {session.throwBlockCount} bloques de lanzamiento ·{" "}
                        {session.strengthBlockCount} de fuerza
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="space-y-6">
          <Card>
            <SectionTitle
              title="Check-in rápido"
              subtitle="Estado físico antes de entrenar."
            />
            {readiness ? (
              <div className="mb-4 rounded-xl border border-zinc-800 bg-zinc-950/40 p-3 text-xs text-zinc-400">
                <p className="font-medium text-zinc-300">
                  Último registro · {formatDate(readiness.date)}
                </p>
                <p className="mt-1">
                  Energía {readiness.energy}/5 · Sueño{" "}
                  {readiness.sleepQuality ?? "—"}/5 · Agujetas{" "}
                  {readiness.soreness ?? "—"}/5
                </p>
              </div>
            ) : null}
            <form action={saveReadiness} className="space-y-3">
              <input type="hidden" name="athleteId" value={athleteId} />
              <input type="hidden" name="date" value={today} />
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className={labelClass} htmlFor="quick-energy">
                    Energía
                  </label>
                  <select
                    id="quick-energy"
                    name="energy"
                    required
                    defaultValue="3"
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
                  <label className={labelClass} htmlFor="quick-sleep">
                    Sueño
                  </label>
                  <select
                    id="quick-sleep"
                    name="sleepQuality"
                    defaultValue="3"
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
                  <label className={labelClass} htmlFor="quick-soreness">
                    Agujetas
                  </label>
                  <select
                    id="quick-soreness"
                    name="soreness"
                    defaultValue="2"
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
                <label className={labelClass} htmlFor="quick-notes">
                  Notas (opcional)
                </label>
                <input
                  id="quick-notes"
                  name="notes"
                  maxLength={1000}
                  placeholder="Sensaciones, viaje, carga de la semana…"
                  className={inputClass}
                />
              </div>
              <button type="submit" className={`${buttonPrimary} w-full`}>
                Guardar check-in
              </button>
            </form>
          </Card>

          <Card>
            <SectionTitle
              title="Molestias activas"
              subtitle="Ajusta la carga si algo no va bien."
            />
            {activeNiggles.length === 0 ? (
              <p className="text-sm text-zinc-500">
                Sin molestias registradas. Buen momento para seguir sumando.
              </p>
            ) : (
              <ul className="mb-4 space-y-2">
                {activeNiggles.map((niggle) => (
                  <li
                    key={niggle.id}
                    className="rounded-xl border border-red-500/20 bg-red-500/5 p-3"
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
                          {NIGGLE_KIND_LABELS[niggle.kind]} · severidad{" "}
                          {niggle.severity}/10 · {formatDate(niggle.date)}
                        </p>
                      </div>
                      <form action={resolveNiggle}>
                        <input
                          type="hidden"
                          name="athleteId"
                          value={athleteId}
                        />
                        <input type="hidden" name="id" value={niggle.id} />
                        <button
                          type="submit"
                          className={buttonGhost}
                          title="Marcar como resuelta"
                        >
                          Resolver
                        </button>
                      </form>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <details className="group">
              <summary className="cursor-pointer list-none text-xs font-semibold text-orange-400 hover:text-orange-300">
                + Registrar molestia
              </summary>
              <form action={addNiggle} className="mt-3 space-y-3">
                <input type="hidden" name="athleteId" value={athleteId} />
                <input type="hidden" name="date" value={today} />
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelClass} htmlFor="quick-area">
                      Zona
                    </label>
                    <select
                      id="quick-area"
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
                    <label className={labelClass} htmlFor="quick-side">
                      Lado
                    </label>
                    <select
                      id="quick-side"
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
                    <label className={labelClass} htmlFor="quick-kind">
                      Tipo
                    </label>
                    <select
                      id="quick-kind"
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
                    <label className={labelClass} htmlFor="quick-severity">
                      Severidad (1-10)
                    </label>
                    <input
                      id="quick-severity"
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
                <button type="submit" className={`${buttonSecondary} w-full`}>
                  Guardar molestia
                </button>
              </form>
            </details>
          </Card>
        </aside>
      </div>
    </div>
  );
}
