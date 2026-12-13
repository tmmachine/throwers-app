import { execFileSync } from "node:child_process"

const CODE_PATTERNS = [
  /^src\//,
  /^public\//,
  /^drizzle\//,
  /^next\.config\./,
  /^tsconfig\.json$/,
  /^eslint\.config\./,
  /^drizzle\.config\./,
  /^package(-lock)?\.json$/,
]

function run(command, args) {
  return execFileSync(command, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim()
}

function changedFiles(base, head) {
  try {
    const output = run("git", [
      "diff",
      "--name-only",
      "--diff-filter=ACMR",
      `${base}...${head}`,
    ])
    return output.split("\n").filter(Boolean)
  } catch {
    const output = run("git", [
      "diff",
      "--name-only",
      "--diff-filter=ACMR",
      "HEAD^",
      "HEAD",
    ])
    return output.split("\n").filter(Boolean)
  }
}

const base = process.env.BASE_SHA || "origin/develop"
const head = process.env.HEAD_SHA || "HEAD"
const labels = (process.env.PR_LABELS || "")
  .split(",")
  .map((label) => label.trim())
  .filter(Boolean)
const body = process.env.PR_BODY || ""

const files = changedFiles(base, head)
const code = files.filter((file) => CODE_PATTERNS.some((pattern) => pattern.test(file)))
const changes = files.filter(
  (file) => file.startsWith("openspec/changes/") && file.endsWith(".md"),
)

console.log(`Archivos cambiados: ${files.length}`)
if (code.length > 0) {
  console.log(`Archivos de código: ${code.join(", ")}`)
}

if (code.length === 0) {
  console.log("Sin cambios de código de aplicación; el gate no aplica.")
  process.exit(0)
}

if (labels.includes("spec:skip")) {
  console.log("Excepción aceptada: la PR lleva la etiqueta spec:skip.")
  process.exit(0)
}

if (changes.length > 0) {
  console.log(`Change de OpenSpec detectado: ${changes.join(", ")}`)
  process.exit(0)
}

if (/openspec\/changes\/[a-z0-9-]+/i.test(body)) {
  console.log("La PR referencia un change de OpenSpec en el cuerpo.")
  process.exit(0)
}

console.error(
  [
    "",
    "✖ La PR modifica código de aplicación sin un change de OpenSpec.",
    "",
    "Crea el change antes de implementar:",
    "  npx @fission-ai/openspec@2.4.1 new change <change>",
    "  npx @fission-ai/openspec@2.4.1 instructions proposal --change <change>",
    "",
    "Añade proposal.md, specs/ y design.md, y enlaza el change en la PR.",
    "Si el cambio no afecta comportamiento (docs, tooling), justifícalo con la etiqueta `spec:skip`.",
    "",
  ].join("\n"),
)
process.exit(1)
