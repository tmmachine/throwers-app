import { appendFileSync } from "node:fs";
import { validateSpecBody } from "../../scripts/lib/spec.mjs";

const body = process.env.ISSUE_BODY ?? "";
const result = validateSpecBody(body);

const lines = [
  `valid=${result.valid ? "true" : "false"}`,
  `missing=${result.missing.join(", ")}`,
];

if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `${lines.join("\n")}\n`);
}

if (!result.valid) {
  console.log(`Spec incompleta. Faltan: ${result.missing.join(", ")}`);
} else {
  console.log("Spec válida.");
}
