import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";

mkdirSync("data", { recursive: true });

const isWindows = process.platform === "win32";
const npx = isWindows ? "npx.cmd" : "npx";

function run(args) {
  const result = spawnSync(npx, args, {
    stdio: "inherit",
    env: process.env,
    shell: false,
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

console.log("→ Aplicando migraciones de SQLite…");
run(["drizzle-kit", "migrate"]);

console.log("→ Cargando catálogos base…");
run(["tsx", "src/db/seed.ts"]);

console.log("✓ Entorno de base de datos preparado.");
