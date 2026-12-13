import { getDb } from "./index";
import { exercises, implementsTable } from "./schema";

const implementRows: (typeof implementsTable.$inferInsert)[] = [
  { name: "Martillo 7,26 kg", discipline: "martillo", weightKg: 7.26, loadType: "competicion" },
  { name: "Martillo 8 kg", discipline: "martillo", weightKg: 8, loadType: "pesado" },
  { name: "Martillo 6 kg", discipline: "martillo", weightKg: 6, loadType: "entrenamiento" },
  { name: "Martillo 5 kg", discipline: "martillo", weightKg: 5, loadType: "entrenamiento" },
  { name: "Martillo 4 kg", discipline: "martillo", weightKg: 4, loadType: "competicion" },
  { name: "Disco 2 kg", discipline: "disco", weightKg: 2, loadType: "competicion" },
  { name: "Disco 1,75 kg", discipline: "disco", weightKg: 1.75, loadType: "entrenamiento" },
  { name: "Disco 1,5 kg", discipline: "disco", weightKg: 1.5, loadType: "entrenamiento" },
  { name: "Disco 1 kg", discipline: "disco", weightKg: 1, loadType: "entrenamiento" },
  { name: "Peso 7,26 kg", discipline: "peso", weightKg: 7.26, loadType: "competicion" },
  { name: "Peso 6 kg", discipline: "peso", weightKg: 6, loadType: "entrenamiento" },
  { name: "Peso 5 kg", discipline: "peso", weightKg: 5, loadType: "entrenamiento" },
  { name: "Peso 4 kg", discipline: "peso", weightKg: 4, loadType: "competicion" },
  { name: "Jabalina 800 g", discipline: "jabalina", weightKg: 0.8, loadType: "competicion" },
  { name: "Jabalina 700 g", discipline: "jabalina", weightKg: 0.7, loadType: "entrenamiento" },
  { name: "Jabalina 600 g", discipline: "jabalina", weightKg: 0.6, loadType: "entrenamiento" },
  { name: "Balón medicinal 3 kg", discipline: "medicinal", weightKg: 3, loadType: "entrenamiento" },
  { name: "Balón medicinal 4 kg", discipline: "medicinal", weightKg: 4, loadType: "entrenamiento" },
  { name: "Balón medicinal 5 kg", discipline: "medicinal", weightKg: 5, loadType: "entrenamiento" },
  { name: "Balón medicinal 7 kg", discipline: "medicinal", weightKg: 7, loadType: "entrenamiento" },
];

const exerciseRows: (typeof exercises.$inferInsert)[] = [
  { name: "Arrancada", category: "olimpico", pattern: "pull" },
  { name: "Cargada", category: "olimpico", pattern: "pull" },
  { name: "Cargada de potencia", category: "olimpico", pattern: "pull" },
  { name: "Sentadilla trasera", category: "fuerza", pattern: "squat" },
  { name: "Sentadilla frontal", category: "fuerza", pattern: "squat" },
  { name: "Media sentadilla", category: "fuerza", pattern: "squat" },
  { name: "Sentadilla búlgara", category: "fuerza", pattern: "squat", isUnilateral: true },
  { name: "Zancadas", category: "fuerza", pattern: "squat", isUnilateral: true },
  { name: "Peso muerto", category: "fuerza", pattern: "hinge" },
  { name: "Peso muerto rumano", category: "fuerza", pattern: "hinge" },
  { name: "Hip thrust", category: "fuerza", pattern: "hinge" },
  { name: "Curl femoral", category: "fuerza", pattern: "hinge" },
  { name: "Press banca", category: "fuerza", pattern: "press" },
  { name: "Press militar", category: "fuerza", pattern: "press" },
  { name: "Remo con barra", category: "fuerza", pattern: "pull" },
  { name: "Dominadas", category: "fuerza", pattern: "pull" },
  { name: "Lanzamiento de balón medicinal", category: "medicinal", pattern: "throw" },
  { name: "Lanzamiento medicinal rotacional", category: "medicinal", pattern: "rotation" },
  { name: "Salto vertical", category: "pliometria", pattern: "jump" },
  { name: "Salto horizontal", category: "pliometria", pattern: "jump" },
  { name: "Salto desde cajón", category: "pliometria", pattern: "jump" },
  { name: "Pallof press", category: "tronco", pattern: "rotation" },
  { name: "Giros con disco", category: "tronco", pattern: "rotation" },
  { name: "Plancha frontal", category: "tronco", pattern: "core" },
  { name: "Elevación de talones", category: "fuerza", pattern: "carry" },
  { name: "Movilidad de hombro", category: "movilidad", pattern: "core" },
];

function seed() {
  const db = getDb();

  const insertedImplements = db
    .insert(implementsTable)
    .values(implementRows)
    .onConflictDoNothing()
    .run();
  const insertedExercises = db
    .insert(exercises)
    .values(exerciseRows)
    .onConflictDoNothing()
    .run();

  console.log(
    `Seed completado: ${insertedImplements.changes} implementos y ${insertedExercises.changes} ejercicios nuevos.`,
  );
}

seed();
