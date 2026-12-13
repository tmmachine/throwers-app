import { execFileSync } from "node:child_process";

const TYPES = {
  feature: { from: "develop", to: "develop", prefix: "feature" },
  fix: { from: "develop", to: "develop", prefix: "fix" },
  hotfix: { from: "main", to: "main", prefix: "hotfix" },
  release: { from: "develop", to: "main", prefix: "release" },
};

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

function slugify(value) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const type = process.argv[2];
const name = process.argv[3];
const config = TYPES[type];

if (!config || !name) {
  fail(
    "Uso: npm run git:feature|git:fix|git:release|git:hotfix -- <nombre>",
  );
}

if (type === "release" && !/^\d+\.\d+\.\d+$/.test(name)) {
  fail("La release debe ser una versión semver, por ejemplo 0.2.0.");
}

const status = run("git", ["status", "--porcelain"], { quiet: true }).trim();
if (status) fail("Hay cambios sin commitear. Haz commit o stash primero.");

run("git", ["fetch", "origin", "--prune"], { quiet: true });

const source = `origin/${config.from}`;
try {
  run("git", ["rev-parse", "--verify", source], { quiet: true });
} catch {
  fail(`No existe ${source}.`);
}

const slug = type === "release" ? name : slugify(name);
const branch = `${config.prefix}/${slug}`;

run("git", ["checkout", "-B", branch, source], { quiet: true });
console.log(`Rama ${branch} creada desde ${config.from}.`);

if (type === "release") {
  run("npm", ["version", name, "--no-git-tag-version"]);
  run("git", ["add", "package.json", "package-lock.json"]);
  run("git", ["commit", "-m", `chore(release): v${name}`]);
  console.log("Versión actualizada y commiteada.");
}

console.log(`
Siguientes pasos:
  1. Implementa y haz commits Conventional Commits.
  2. npm run check
  3. git push -u origin ${branch}
  4. gh pr create --base ${config.to} --head ${branch} --fill
`);
