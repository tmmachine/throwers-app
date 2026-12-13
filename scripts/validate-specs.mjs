import { existsSync, readFileSync, readdirSync } from "node:fs";
import { validateSpecFile } from "./lib/spec.mjs";

const files =
  process.argv.length > 2
    ? process.argv.slice(2).filter((file) => file.endsWith(".md"))
    : existsSync("specs")
      ? readdirSync("specs")
          .filter((file) => file.endsWith(".md"))
          .map((file) => `specs/${file}`)
      : [];

if (files.length === 0) {
  console.log("No hay specs que validar.");
  process.exit(0);
}

let failed = false;
for (const file of files) {
  const content = readFileSync(file, "utf8");
  const errors = validateSpecFile(file, content);
  if (errors.length === 0) {
    console.log(`✓ ${file}`);
    continue;
  }
  failed = true;
  console.error(`✖ ${file}`);
  for (const error of errors) console.error(`  - ${error}`);
}

if (failed) process.exit(1);
