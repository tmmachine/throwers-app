import Link from "next/link";
import { notFound } from "next/navigation";
import { SessionForm } from "@/components/session-form";
import { getAthleteMaxMap, listExercises, listImplements, getSessionDetail } from "@/db/queries";
import { requirePageSession } from "@/lib/auth-guards";

export const dynamic = "force-dynamic";

export default async function EditSessionPage({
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

  const { session, athlete, throws, strength } = detail;
  const implementsList = listImplements();
  const exercisesList = listExercises();
  const maxMap = getAthleteMaxMap(athleteId);

  const exercisesWithOptions = exercisesList.map((exercise) => ({
    ...exercise,
    oneRepMaxKg: maxMap.get(exercise.id) ?? null,
  }));

  const initialData = {
    date: session.date,
    type: session.type,
    phase: session.phase,
    week: session.week,
    location: session.location,
    focus: session.focus,
    notes: session.notes,
    throwRows: throws.map(({ block }) => ({
      id: block.id,
      implementId: block.implementId,
      technique: block.technique,
      attempts: block.attempts,
      fouls: block.fouls,
      bestMarkM: block.bestMarkM,
      rpe: block.rpe,
      notes: block.notes,
    })),
    strengthRows: strength.map(({ block }) => ({
      id: block.id,
      exerciseId: block.exerciseId,
      sets: block.sets,
      reps: block.reps,
      loadMode: block.loadMode,
      targetPercent: block.targetPercent,
      weightKg: block.weightKg,
      rpe: block.rpe,
      notes: block.notes,
    })),
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8">
      <div className="mb-6">
        <Link
          href={`/athletes/${athleteId}/sessions/${sessionId}`}
          className="text-xs text-zinc-500 transition hover:text-zinc-300"
        >
          ← Volver al detalle de la sesión
        </Link>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-50">
          Editar sesión de {athlete.name}
        </h1>
        <p className="text-sm text-zinc-400">
          Actualiza la fecha, metadatos, bloques de lanzamiento o fuerza.
        </p>
      </div>

      <SessionForm
        athleteId={athleteId}
        athleteName={athlete.name}
        sessionId={sessionId}
        initialData={initialData}
        implementsList={implementsList}
        exercisesList={exercisesWithOptions}
      />
    </div>
  );
}
