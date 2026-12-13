import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { SPEC_DIR, renderSpec, specPath, validateSpecBody } from "./lib/spec.mjs";

function fail(message) {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

function run(command, args, options = {}) {
  return execFileSync(command, args, {
    encoding: "utf8",
    stdio: options.quiet ? ["ignore", "pipe", "pipe"] : "inherit",
    ...options,
  });
}

const issueNumber = process.argv[2];
if (!issueNumber || !/^\d+$/.test(issueNumber)) {
  fail("Uso: npm run spec:new -- <numero-de-issue>");
}

let issue;
try {
  issue = JSON.parse(
    run(
      "gh",
      [
        "issue",
        "view",
        issueNumber,
        "--json",
        "number,title,body,url,labels,state",
      ],
      { quiet: true },
    ),
  );
} catch {
  fail("No se pudo leer la issue. Comprueba `gh auth status` y el número.");
}

if (issue.state !== "OPEN") fail(`La issue #${issueNumber} no está abierta.`);

const labels = (issue.labels ?? []).map((label) => label.name);
if (!labels.includes("spec")) {
  fail(`La issue #${issueNumber} no tiene la etiqueta \`spec\`.`);
}

const validation = validateSpecBody(issue.body);
if (!validation.valid) {
  fail(
    `La issue no cumple el formato SDD. Faltan: ${validation.missing.join(", ")}.`,
  );
}

const status = run("git", ["status", "--porcelain"], { quiet: true }).trim();
if (status) {
  fail(
    "Hay cambios sin commitear. Haz commit o stash antes de generar la spec.",
  );
}

run("git", ["fetch", "origin", "--prune"], { quiet: true });
try {
  run("git", ["rev-parse", "--verify", "origin/develop"], { quiet: true });
} catch {
  fail("No existe `origin/develop`. Créalo antes de generar specs.");
}

const branch = `spec/${issue.number}-${specPath(issue).split("/").pop().replace(/\.md$/, "")}`;
let branchExists = false;
try {
  run("git", ["ls-remote", "--exit-code", "--heads", "origin", branch], {
    quiet: true,
  });
  branchExists = true;
} catch {
  branchExists = false;
}

if (branchExists) {
  run("git", ["checkout", branch], { quiet: true });
  run("git", ["pull", "--ff-only", "origin", branch], { quiet: true });
} else {
  run("git", ["checkout", "-B", branch, "origin/develop"], { quiet: true });
}

mkdirSync(SPEC_DIR, { recursive: true });
const file = specPath(issue);
const content = renderSpec(issue);
const previous = existsSync(file) ? readFileSync(file, "utf8") : null;
if (previous === content) {
  console.log(`La spec ${file} está actualizada.`);
} else {
  writeFileSync(file, content);
  run("git", ["add", file]);
  run("git", ["commit", "-m", `docs(spec): add spec for issue #${issue.number}`]);
  run("git", ["push", "-u", "origin", branch]);
  console.log(`Spec creada en ${file}`);
}

const prs = JSON.parse(
  run(
    "gh",
    [
      "pr",
      "list",
      "--head",
      branch,
      "--base",
      "develop",
      "--state",
      "open",
      "--json",
      "number,url",
    ],
    { quiet: true },
  ),
);

if (prs.length > 0) {
  console.log(`PR existente: ${prs[0].url}`);
} else {
  const body = [
    `Spec generada desde la issue #${issue.number}.`,
    "",
    `Spec: #${issue.number}`,
    "",
    "> Revisar y aprobar la spec antes de implementar.",
  ].join("\n");
  run("gh", [
    "pr",
    "create",
    "--base",
    "develop",
    "--head",
    branch,
    "--title",
    `spec(#${issue.number}): ${issue.title.replace(/^\[Spec\]\s*/i, "")}`,
    "--body",
    body,
    "--label",
    "spec",
  ]);
}
