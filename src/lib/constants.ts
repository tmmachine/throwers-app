export const SEXES = ["masculino", "femenino", "otro"] as const;
export const SESSION_STATUSES = [
  "planificada",
  "completada",
  "cancelada",
] as const;
export const SESSION_TYPES = [
  "lanzamientos",
  "fuerza",
  "mixta",
  "test",
  "competencia",
  "recuperacion",
] as const;
export const TRAINING_PHASES = [
  "base",
  "especifico",
  "competitivo",
  "transicion",
] as const;
export const DISCIPLINES = [
  "martillo",
  "disco",
  "peso",
  "jabalina",
  "medicinal",
  "otro",
] as const;
export const IMPLEMENT_LOAD_TYPES = [
  "competicion",
  "entrenamiento",
  "pesado",
  "ligero",
] as const;
export const THROW_TECHNIQUES = [
  "completo",
  "giros",
  "boleos",
  "parado",
  "media_vuelta",
  "deslizamiento",
  "carrera",
  "otro",
] as const;
export const EXERCISE_CATEGORIES = [
  "olimpico",
  "fuerza",
  "potencia",
  "pliometria",
  "medicinal",
  "tronco",
  "movilidad",
  "otro",
] as const;
export const MOVEMENT_PATTERNS = [
  "squat",
  "hinge",
  "press",
  "pull",
  "rotation",
  "jump",
  "throw",
  "carry",
  "core",
] as const;
export const LOAD_MODES = ["kg", "percent"] as const;
export const BODY_AREAS = [
  "tobillo",
  "rodilla",
  "cadera",
  "lumbar",
  "dorsal",
  "hombro",
  "codo",
  "muneca",
  "mano",
  "isquios",
  "cuadriceps",
  "aductores",
  "gemelo",
  "otro",
] as const;
export const SIDES = ["izquierda", "derecha", "bilateral", "central"] as const;
export const NIGGLE_KINDS = [
  "dolor",
  "molestia",
  "inflamacion",
  "rigidez",
  "sobrecarga",
] as const;
export const NIGGLE_STATUSES = [
  "activa",
  "en_seguimiento",
  "resuelta",
] as const;

export const SEX_LABELS: Record<(typeof SEXES)[number], string> = {
  masculino: "Masculino",
  femenino: "Femenino",
  otro: "Otro",
};

export const SESSION_STATUS_LABELS: Record<
  (typeof SESSION_STATUSES)[number],
  string
> = {
  planificada: "Planificada",
  completada: "Completada",
  cancelada: "Cancelada",
};

export const SESSION_TYPE_LABELS: Record<
  (typeof SESSION_TYPES)[number],
  string
> = {
  lanzamientos: "Lanzamientos",
  fuerza: "Fuerza",
  mixta: "Mixta",
  test: "Test",
  competencia: "Competencia",
  recuperacion: "Recuperación",
};

export const PHASE_LABELS: Record<(typeof TRAINING_PHASES)[number], string> = {
  base: "Base",
  especifico: "Específico",
  competitivo: "Competitivo",
  transicion: "Transición",
};

export const DISCIPLINE_LABELS: Record<(typeof DISCIPLINES)[number], string> = {
  martillo: "Martillo",
  disco: "Disco",
  peso: "Peso",
  jabalina: "Jabalina",
  medicinal: "Medicinal",
  otro: "Otro",
};

export const IMPLEMENT_LOAD_TYPE_LABELS: Record<
  (typeof IMPLEMENT_LOAD_TYPES)[number],
  string
> = {
  competicion: "Competición",
  entrenamiento: "Entrenamiento",
  pesado: "Pesado",
  ligero: "Ligero",
};

export const TECHNIQUE_LABELS: Record<
  (typeof THROW_TECHNIQUES)[number],
  string
> = {
  completo: "Completo",
  giros: "Giros",
  boleos: "Boleos",
  parado: "Parado",
  media_vuelta: "Media vuelta",
  deslizamiento: "Deslizamiento",
  carrera: "Carrera",
  otro: "Otro",
};

export const EXERCISE_CATEGORY_LABELS: Record<
  (typeof EXERCISE_CATEGORIES)[number],
  string
> = {
  olimpico: "Levantamiento olímpico",
  fuerza: "Fuerza básica",
  potencia: "Potencia",
  pliometria: "Pliometría",
  medicinal: "Balón medicinal",
  tronco: "Tronco / rotación",
  movilidad: "Movilidad",
  otro: "Otro",
};

export const BODY_AREA_LABELS: Record<(typeof BODY_AREAS)[number], string> = {
  tobillo: "Tobillo",
  rodilla: "Rodilla",
  cadera: "Cadera",
  lumbar: "Lumbar",
  dorsal: "Dorsal",
  hombro: "Hombro",
  codo: "Codo",
  muneca: "Muñeca",
  mano: "Mano",
  isquios: "Isquios",
  cuadriceps: "Cuádriceps",
  aductores: "Aductores",
  gemelo: "Gemelo",
  otro: "Otro",
};

export const SIDE_LABELS: Record<(typeof SIDES)[number], string> = {
  izquierda: "Izquierda",
  derecha: "Derecha",
  bilateral: "Bilateral",
  central: "Central",
};

export const NIGGLE_KIND_LABELS: Record<
  (typeof NIGGLE_KINDS)[number],
  string
> = {
  dolor: "Dolor",
  molestia: "Molestia",
  inflamacion: "Inflamación",
  rigidez: "Rigidez",
  sobrecarga: "Sobrecarga",
};

export const NIGGLE_STATUS_LABELS: Record<
  (typeof NIGGLE_STATUSES)[number],
  string
> = {
  activa: "Activa",
  en_seguimiento: "En seguimiento",
  resuelta: "Resuelta",
};
