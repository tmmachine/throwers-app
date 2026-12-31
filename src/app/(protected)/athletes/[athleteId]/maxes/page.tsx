import Link from "next/link";
import { notFound } from "next/navigation";
import { saveMaxes } from "@/app/actions";
import {
  Card,
  EmptyState,
  buttonPrimary,
  buttonSecondary,
  inputClass,
} from "@/components/ui";
import { getAthlete, getAthleteMaxes, listExercises } from "@/db/queries";
import {
  EXERCISE_CATEGORIES,
  EXERCISE_CATEGORY_LABELS,
} from "@/lib/constants";
import { todayISO } from "@/lib/date";
import { requirePageSession } from "@/lib/auth-guards";

export const dynamic = "force-dynamic";

export default async function MaxesPage({
  params,
  searchParams,
}: {
  params: Promise<{ athleteId: string }>;
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  await requirePageSession();
  const { athleteId: rawId } = await params;
  const { error, success } = await searchParams;
  const athleteId = Number(rawId);
  if (!Number.isInteger(athleteId)) notFound();

  const athlete = getAthlete(athleteId);
  if (!athlete) notFound();

  const exercises = listExercises();
  const maxes = getAthleteMaxes(athleteId);
  const maxByExercise = new Map(
    maxes.map((row) => [row.exerciseId, row.oneRepMaxKg]),
  );
  const lastTested = maxes
    .map((row) => row.testedAt)
    .filter((value): value is string => Boolean(value))
    .sort()
    .at(-1);

  const grouped = EXERCISE_CATEGORIES.map((category) => ({
    category,
    exercises: exercises.filter(
      (exercise) => exercise.category === category,
    ),
  })).filter((group) => group.exercises.length > 0);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8">
      {error ? (
        <div className="mb-6 rounded-xl border border-red-900/50 bg-red-950/40 p-4 text-sm text-red-200">
          {error}
        </div>
      ) : null}
      {success ? (
        <div className="mb-6 rounded-xl border border-emerald-900/50 bg-emerald-950/40 p-4 text-sm text-emerald-200">
          Marcas guardadas correctamente.
        </div>
      ) : null}
      <div className="mb-8 flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            href={`/athletes/${athleteId}`}
            className="text-xs text-zinc-500 transition hover:text-zinc-300"
          >
            ← {athlete.name}
          </Link>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-50">
            Marcas de fuerza (1RM)
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Se usan para convertir los porcentajes de carga en kilos al
            planificar.
            {lastTested ? ` Último test: ${lastTested}.` : ""}
          </p>
        </div>
        <Link
          href={`/athletes/${athleteId}/sessions/new`}
          className={buttonSecondary}
        >
          Nueva sesión
        </Link>
      </div>

      {exercises.length === 0 ? (
        <EmptyState
          title="Catálogo de ejercicios vacío"
          description="Ejecuta `npm run db:seed` para cargar los ejercicios base."
        />
      ) : (
        <form action={saveMaxes} className="space-y-5">
          <input type="hidden" name="athleteId" value={athleteId} />
          <Card className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-zinc-200">
                {maxes.length} marcas registradas
              </p>
              <p className="mt-0.5 text-xs text-zinc-500">
                Deja un campo vacío para borrar la marca. Acepta decimales.
              </p>
            </div>
            <div className="w-44">
              <label
                className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-zinc-400"
                htmlFor="testedAt"
              >
                Fecha del test
              </label>
              <input
                id="testedAt"
                name="testedAt"
                type="date"
                defaultValue={todayISO()}
                className={inputClass}
              />
            </div>
          </Card>

          {grouped.map((group) => (
            <Card key={group.category}>
              <h2 className="mb-4 text-sm font-semibold text-orange-300">
                {EXERCISE_CATEGORY_LABELS[group.category]}
              </h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {group.exercises.map((exercise) => {
                  const value = maxByExercise.get(exercise.id);
                  return (
                    <div key={exercise.id}>
                      <label
                        className="mb-1.5 block text-xs font-medium text-zinc-300"
                        htmlFor={`max_${exercise.id}`}
                      >
                        {exercise.name}
                        {exercise.isUnilateral ? (
                          <span className="ml-1 text-[10px] text-zinc-500">
                            (por lado)
                          </span>
                        ) : null}
                      </label>
                      <div className="relative">
                        <input
                          id={`max_${exercise.id}`}
                          name={`max_${exercise.id}`}
                          type="number"
                          inputMode="decimal"
                          min={0}
                          max={600}
                          step="0.5"
                          defaultValue={value ?? ""}
                          placeholder="—"
                          className={`${inputClass} pr-9`}
                        />
                        <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-zinc-500">
                          kg
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          ))}

          <div className="sticky bottom-4 flex justify-end">
            <button type="submit" className={buttonPrimary}>
              Guardar marcas
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
