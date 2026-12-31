#!/usr/bin/env node
import { randomBytes, scryptSync } from "node:crypto";

const MIN_PASSWORD_LENGTH = 12;
const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;

function readPasswordFromPipedStdin() {
  return new Promise((resolve, reject) => {
    let data = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => {
      data += chunk;
    });
    process.stdin.on("end", () => {
      resolve(data.replace(/\r?\n$/, ""));
    });
    process.stdin.on("error", reject);
  });
}

function readPasswordFromTty() {
  return new Promise((resolve, reject) => {
    const input = process.stdin;
    process.stderr.write("Contraseña: ");
    input.setRawMode(true);
    input.resume();
    input.setEncoding("utf8");

    let password = "";
    let finished = false;

    const cleanup = () => {
      input.removeListener("data", onData);
      input.setRawMode(false);
      input.pause();
      process.stderr.write("\n");
    };

    const finish = (error) => {
      if (finished) return;
      finished = true;
      cleanup();
      if (error) reject(error);
      else resolve(password);
    };

    const onData = (chunk) => {
      for (const character of chunk) {
        if (character === "\u0003") {
          finish(new Error("Cancelado"));
          return;
        }
        if (character === "\r" || character === "\n") {
          finish(null);
          return;
        }
        if (character === "\u007f" || character === "\b") {
          password = password.slice(0, -1);
          continue;
        }
        if (character >= " ") {
          password += character;
        }
      }
    };

    input.on("data", onData);
  });
}

async function main() {
  const password = process.stdin.isTTY
    ? await readPasswordFromTty()
    : await readPasswordFromPipedStdin();

  if (password.length < MIN_PASSWORD_LENGTH) {
    console.error(
      `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`,
    );
    process.exitCode = 1;
    return;
  }

  const salt = randomBytes(16);
  const derived = scryptSync(password, salt, KEY_LENGTH, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
    maxmem: 128 * SCRYPT_N * SCRYPT_R * 2,
  });

  const hash = [
    "scrypt",
    SCRYPT_N,
    SCRYPT_R,
    SCRYPT_P,
    salt.toString("base64url"),
    derived.toString("base64url"),
  ].join("$");

  process.stdout.write(`${hash}\n`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Error inesperado");
  process.exitCode = 1;
});
