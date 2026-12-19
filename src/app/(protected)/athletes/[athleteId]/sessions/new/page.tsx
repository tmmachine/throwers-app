import Link from "next/link";
import { notFound } from "next/navigation";
import { getAthlete, getAthleteMaxMap, listExercises, listImplements } from "@/db/queries";
import { todayISO } from "@/lib/date";
import { requirePageSession } from "@/lib/auth-guards";
import { WorkoutBuilder } from "./workout-builder";

export const dynamic = "force-dynamic";

export default async function NewSessionPage({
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

  const implementsList = listImplements();
  const exercises = listExercises();
  const maxes = getAthleteMaxMap(athleteId);

  const exerciseOptions = exercises.map((exercise) => ({
    id: exercise.id,
    name: exercise.name,
    category: exercise.category,
    isUnilateral: exercise.isUnilateral,
    oneRepMaxKg: maxes.get(exercise.id) ?? null,
  }));

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8">
      <div className="mb-6">
        <Link
          href={`/athletes/${athleteId}`}
          className="text-xs text-zinc-500 transition hover:text-zinc-300"
        >
          ← {athlete.name}
        </Link>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-50">
          Definir entrenamiento
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Añade bloques de lanzamiento y de fuerza. En los ejercicios de pesas
          puedes fijar la carga como porcentaje del 1RM.
        </p>
      </div>

      <WorkoutBuilder
        athleteId={athleteId}
        athleteName={athlete.name}
        defaultDate={todayISO()}
        implementsList={implementsList}
        exercisesList={exerciseOptions}
      />
    </div>
  );
}
