import {
  createHash,
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { z } from "zod";

export const SESSION_COOKIE_NAME = "throwers_session";
export const SESSION_TTL_SECONDS = 12 * 60 * 60;

const MIN_SECRET_LENGTH = 32;

type ParsedPasswordHash = {
  N: number;
  r: number;
  p: number;
  salt: Buffer;
  hash: Buffer;
};

export type AuthConfig = {
  username: string;
  passwordHash: ParsedPasswordHash;
  secret: string;
};

export type AuthConfigResult =
  | { status: "ok"; config: AuthConfig }
  | { status: "unavailable"; reason: string };

export type SessionPayload = {
  v: 1;
  sub: string;
  iat: number;
  exp: number;
  jti: string;
};

const base64UrlPattern = /^[A-Za-z0-9_-]+$/;

function decodeBase64Url(value: string): Buffer | null {
  if (!base64UrlPattern.test(value)) return null;
  const decoded = Buffer.from(value, "base64url");
  if (decoded.length === 0) return null;
  return decoded;
}

export function parsePasswordHash(value: string): ParsedPasswordHash | null {
  const parts = value.split("$");
  if (parts.length !== 6) return null;
  const [algorithm, rawN, rawR, rawP, rawSalt, rawHash] = parts;
  if (algorithm !== "scrypt") return null;
  if (!/^\d+$/.test(rawN) || !/^\d+$/.test(rawR) || !/^\d+$/.test(rawP)) {
    return null;
  }

  const N = Number(rawN);
  const r = Number(rawR);
  const p = Number(rawP);
  if (!Number.isSafeInteger(N) || !Number.isSafeInteger(r) || !Number.isSafeInteger(p)) {
    return null;
  }
  if (N < 16384 || N > 131072 || (N & (N - 1)) !== 0) return null;
  if (r < 8 || r > 16) return null;
  if (p < 1 || p > 4) return null;

  const salt = decodeBase64Url(rawSalt);
  const hash = decodeBase64Url(rawHash);
  if (!salt || !hash) return null;
  if (salt.length < 8 || salt.length > 128) return null;
  if (hash.length < 32 || hash.length > 64) return null;

  return { N, r, p, salt, hash };
}

function validatePasswordHash(value: string): boolean {
  return parsePasswordHash(value) !== null;
}

const authEnvSchema = z.object({
  AUTH_USERNAME: z.string().trim().min(1).max(200),
  AUTH_PASSWORD_HASH: z
    .string()
    .refine(validatePasswordHash, "AUTH_PASSWORD_HASH no válido"),
  AUTH_SECRET: z.string().min(MIN_SECRET_LENGTH).max(4096),
});

export function getAuthConfig(): AuthConfigResult {
  const parsed = authEnvSchema.safeParse({
    AUTH_USERNAME: process.env.AUTH_USERNAME,
    AUTH_PASSWORD_HASH: process.env.AUTH_PASSWORD_HASH,
    AUTH_SECRET: process.env.AUTH_SECRET,
  });

  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    return {
      status: "unavailable",
      reason: field
        ? `${String(field)} ausente o no válida`
        : "Configuración de autenticación no válida",
    };
  }

  const passwordHash = parsePasswordHash(parsed.data.AUTH_PASSWORD_HASH);
  if (!passwordHash) {
    return {
      status: "unavailable",
      reason: "AUTH_PASSWORD_HASH ausente o no válida",
    };
  }

  return {
    status: "ok",
    config: {
      username: parsed.data.AUTH_USERNAME,
      passwordHash,
      secret: parsed.data.AUTH_SECRET,
    },
  };
}

function derivePasswordKey(password: string, parsed: ParsedPasswordHash): Buffer {
  const maxmem = Math.max(32 * 1024 * 1024, 128 * parsed.N * parsed.r * 2);
  return scryptSync(password, parsed.salt, parsed.hash.length, {
    N: parsed.N,
    r: parsed.r,
    p: parsed.p,
    maxmem,
  });
}

function sha256Digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

export function verifyCredentials(
  username: string,
  password: string,
  configOverride?: AuthConfig,
): boolean {
  let config = configOverride;
  if (!config) {
    const result = getAuthConfig();
    if (result.status !== "ok") return false;
    config = result.config;
  }

  const usernameMatches = timingSafeEqual(
    sha256Digest(username),
    sha256Digest(config.username),
  );

  let derived: Buffer;
  try {
    derived = derivePasswordKey(password, config.passwordHash);
  } catch {
    return false;
  }

  const expected = usernameMatches
    ? config.passwordHash.hash
    : Buffer.alloc(config.passwordHash.hash.length, 0);

  const passwordMatches =
    derived.length === expected.length && timingSafeEqual(derived, expected);

  return usernameMatches && passwordMatches;
}

const sessionPayloadSchema = z.object({
  v: z.literal(1),
  sub: z.string().min(1).max(200),
  iat: z.number().int().nonnegative(),
  exp: z.number().int().positive(),
  jti: z.string().min(1).max(128),
});

export function createSessionToken(
  username: string,
  secret: string,
  nowMs: number = Date.now(),
): string {
  const iat = Math.floor(nowMs / 1000);
  const payload: SessionPayload = {
    v: 1,
    sub: username,
    iat,
    exp: iat + SESSION_TTL_SECONDS,
    jti: randomBytes(16).toString("base64url"),
  };
  const payloadBase64 = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url",
  );
  const signature = createHmac("sha256", secret)
    .update(payloadBase64)
    .digest("base64url");
  return `${payloadBase64}.${signature}`;
}

export function decodeSessionToken(token: string): SessionPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadBase64] = parts;
  if (!base64UrlPattern.test(payloadBase64)) return null;
  try {
    const raw = Buffer.from(payloadBase64, "base64url").toString("utf8");
    const parsedJson: unknown = JSON.parse(raw);
    const parsed = sessionPayloadSchema.safeParse(parsedJson);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function verifySessionToken(
  token: string | undefined | null,
  config: AuthConfig,
  nowMs: number = Date.now(),
): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadBase64, signatureBase64] = parts;
  if (
    !base64UrlPattern.test(payloadBase64) ||
    !base64UrlPattern.test(signatureBase64)
  ) {
    return null;
  }

  const expectedSignature = createHmac("sha256", config.secret)
    .update(payloadBase64)
    .digest();
  const providedSignature = Buffer.from(signatureBase64, "base64url");
  if (
    providedSignature.length !== expectedSignature.length ||
    !timingSafeEqual(providedSignature, expectedSignature)
  ) {
    return null;
  }

  const payload = decodeSessionToken(token);
  if (!payload) return null;
  if (payload.sub !== config.username) return null;

  const nowSeconds = Math.floor(nowMs / 1000);
  if (payload.exp <= nowSeconds) return null;
  if (payload.iat > nowSeconds + 60) return null;
  if (payload.exp - payload.iat !== SESSION_TTL_SECONDS) return null;

  return payload;
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}

export function clearSessionCookieOptions() {
  return {
    ...sessionCookieOptions(),
    maxAge: 0,
  };
}
