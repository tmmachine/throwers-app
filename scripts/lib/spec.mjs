export const SPEC_DIR = "specs";

export const REQUIRED_SECTIONS = [
  {
    key: "context",
    label: "Contexto / problema",
    aliases: ["contexto / problema", "contexto", "problema"],
  },
  {
    key: "outcome",
    label: "Resultado esperado",
    aliases: ["resultado esperado", "resultado"],
  },
  {
    key: "scope",
    label: "Alcance",
    aliases: ["alcance"],
  },
  {
    key: "acceptance",
    label: "Criterios de aceptación",
    aliases: ["criterios de aceptacion", "criterios de aceptación", "aceptación"],
  },
];

export function normalize(value) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function headingLines(body) {
  return normalize(body)
    .split("\n")
    .map((line) => line.replace(/^\s*#{1,6}\s*/, "").trim())
    .filter(Boolean);
}

export function validateSpecBody(body) {
  const lines = headingLines(body);
  const missing = REQUIRED_SECTIONS.filter(
    (section) =>
      !section.aliases.some((alias) =>
        lines.some(
          (line) =>
            line === alias ||
            line.startsWith(`${alias}:`) ||
            line.startsWith(`${alias} `),
        ),
      ),
  ).map((section) => section.label);

  return { valid: missing.length === 0, missing };
}

export function slugify(value, maxLength = 80) {
  const slug = normalize(value)
    .replace(/\[spec\]/gi, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLength)
    .replace(/-+$/g, "");
  return slug || "spec";
}

export function specPath(issue) {
  return `${SPEC_DIR}/${issue.number}-${slugify(issue.title)}.md`;
}

export function renderSpec(issue, createdAt = new Date()) {
  const body = String(issue.body ?? "").trim();
  return `---
issue: ${issue.number}
title: ${JSON.stringify(issue.title)}
status: draft
created: ${createdAt.toISOString().slice(0, 10)}
source: ${issue.url}
---

# ${issue.title}

> Fuente: ${issue.url}
> Estado: draft · convertir en \`ready\` al aprobar la spec.

${body}
`;
}

export function parseFrontmatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) return { data: {}, body: content };
  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const index = line.indexOf(":");
    if (index === -1) continue;
    const key = line.slice(0, index).trim();
    const raw = line.slice(index + 1).trim();
    data[key] = raw.replace(/^"(.*)"$/, "$1");
  }
  return { data, body: content.slice(match[0].length) };
}

export function validateSpecFile(fileName, content) {
  const errors = [];
  const { data, body } = parseFrontmatter(content);

  if (!data.issue || !/^\d+$/.test(data.issue)) {
    errors.push("Falta `issue: <número>` en el frontmatter.");
  }
  if (!data.title) {
    errors.push("Falta `title` en el frontmatter.");
  }
  if (!data.source || !/^https:\/\/github\.com\/.+\/issues\/\d+$/.test(data.source)) {
    errors.push("Falta una URL `source` válida de la issue.");
  }

  const result = validateSpecBody(body);
  if (!result.valid) {
    errors.push(`Faltan secciones: ${result.missing.join(", ")}.`);
  }

  if (data.issue && !fileName.split("/").pop().startsWith(`${data.issue}-`)) {
    errors.push(
      `El nombre del archivo debe empezar por \`${data.issue}-\` para enlazar con la issue.`,
    );
  }

  return errors;
}
