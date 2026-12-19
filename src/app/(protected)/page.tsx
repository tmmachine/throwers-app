import Link from "next/link";
import { createAthlete } from "@/app/actions";
import {
  Badge,
  Card,
  EmptyState,
  SectionTitle,
  buttonPrimary,
  inputClass,
  labelClass,
} from "@/components/ui";
import { listAthletes } from "@/db/queries";
import { requirePageSession } from "@/lib/auth-guards";
import { SEX_LABELS, SEXES } from "@/lib/constants";
import { formatDateTime } from "@/lib/date";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requirePageSession();
  const { error } = await searchParams;
  const athletes = listAthletes();

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:py-12">
      <section className="mb-8 max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-400">
          Lanzamientos · fuerza · control de carga
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-zinc-50 sm:text-4xl">
          El cuaderno de entrenamiento de tus lanzadores
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-zinc-400 sm:text-base">
          Planifica bloques de lanzamiento y fuerza con porcentajes de 1RM,
          registra la sesión y controla molestias desde la pista o el gimnasio.
        </p>
      </section>

      {error ? (
        <div className="mb-6 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <section>
          <SectionTitle
            title="Atletas"
            subtitle="Selecciona un atleta para ver su semana y planificar."
            action={
              <Badge tone="orange">
                {athletes.length} {athletes.length === 1 ? "atleta" : "atletas"}
              </Badge>
            }
          />

          {athletes.length === 0 ? (
            <EmptyState
              title="Todavía no hay atletas"
              description="Crea el primero con el formulario de la derecha para empezar a planificar entrenamientos."
            />
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {athletes.map((athlete) => (
                <li key={athlete.id}>
                  <Link
                    href={`/athletes/${athlete.id}`}
                    className="group block rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 transition hover:border-orange-500/40 hover:bg-zinc-900"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-base font-semibold text-zinc-100 group-hover:text-white">
                          {athlete.name}
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-500">
                          {[
                            athlete.sex
                              ? SEX_LABELS[athlete.sex]
                              : null,
                            athlete.category,
                            athlete.bodyWeightKg
                              ? `${athlete.bodyWeightKg} kg`
                              : null,
                          ]
                            .filter(Boolean)
                            .join(" · ") || "Sin datos de perfil"}
                        </p>
                      </div>
                      <Badge tone={athlete.isActive ? "emerald" : "zinc"}>
                        {athlete.isActive ? "Activo" : "Inactivo"}
                      </Badge>
                    </div>
                    <p className="mt-4 text-[11px] text-zinc-600">
                      Alta: {formatDateTime(athlete.createdAt)}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <Card>
            <SectionTitle
              title="Nuevo atleta"
              subtitle="Perfil mínimo para individualizar cargas."
            />
            <form action={createAthlete} className="space-y-4">
              <div>
                <label className={labelClass} htmlFor="name">
                  Nombre *
                </label>
                <input
                  id="name"
                  name="name"
                  required
                  minLength={2}
                  maxLength={120}
                  placeholder="Nombre y apellidos"
                  className={inputClass}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass} htmlFor="sex">
                    Sexo
                  </label>
                  <select id="sex" name="sex" className={inputClass} defaultValue="">
                    <option value="">Sin especificar</option>
                    {SEXES.map((sex) => (
                      <option key={sex} value={sex}>
                        {SEX_LABELS[sex]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass} htmlFor="bodyWeightKg">
                    Peso corporal (kg)
                  </label>
                  <input
                    id="bodyWeightKg"
                    name="bodyWeightKg"
                    type="number"
                    inputMode="decimal"
                    min={20}
                    max={250}
                    step="0.1"
                    placeholder="80"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className={labelClass} htmlFor="category">
                  Categoría
                </label>
                <input
                  id="category"
                  name="category"
                  maxLength={80}
                  placeholder="Sub-23, absoluta…"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass} htmlFor="notes">
                  Notas
                </label>
                <textarea
                  id="notes"
                  name="notes"
                  rows={2}
                  maxLength={1000}
                  placeholder="Historial, especialidad…"
                  className={inputClass}
                />
              </div>

              <button type="submit" className={`${buttonPrimary} w-full`}>
                Crear atleta
              </button>
            </form>
          </Card>
        </section>
      </div>
    </div>
  );
}
