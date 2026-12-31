export const LOGIN_MAX_ATTEMPTS = 5;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_LOCK_MS = 15 * 60 * 1000;
export const LOGIN_MAX_DELAY_MS = 2000;
export const LOGIN_MAX_ENTRIES = 5000;

const BASE_DELAY_MS = 250;

type RateLimitEntry = {
  failures: number;
  windowStart: number;
  lockedUntil: number;
  lastAttemptAt: number;
};

export type LoginRateLimitStatus = {
  allowed: boolean;
  delayMs: number;
  retryAfterMs: number;
};

const globalForRateLimit = globalThis as unknown as {
  __throwersAuthRateLimitStore?: Map<string, RateLimitEntry>;
};

function getStore(): Map<string, RateLimitEntry> {
  if (!globalForRateLimit.__throwersAuthRateLimitStore) {
    globalForRateLimit.__throwersAuthRateLimitStore = new Map();
  }
  return globalForRateLimit.__throwersAuthRateLimitStore;
}

function isExpired(entry: RateLimitEntry, now: number): boolean {
  if (entry.lockedUntil > 0) {
    return entry.lockedUntil <= now;
  }
  return now - entry.windowStart >= LOGIN_WINDOW_MS;
}

function purgeExpired(store: Map<string, RateLimitEntry>, now: number): void {
  for (const [ip, entry] of store) {
    if (isExpired(entry, now)) {
      store.delete(ip);
    }
  }
}

function enforceMaxEntries(store: Map<string, RateLimitEntry>): void {
  while (store.size > LOGIN_MAX_ENTRIES) {
    const oldestKey = store.keys().next().value;
    if (oldestKey === undefined) break;
    store.delete(oldestKey);
  }
}

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first.slice(0, 200);
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 200);
  return "desconocida";
}

export function checkLoginRateLimit(
  ip: string,
  now: number = Date.now(),
): LoginRateLimitStatus {
  const store = getStore();
  purgeExpired(store, now);
  const entry = store.get(ip);
  if (!entry) {
    return { allowed: true, delayMs: 0, retryAfterMs: 0 };
  }

  if (entry.lockedUntil > now) {
    return {
      allowed: false,
      delayMs: 0,
      retryAfterMs: entry.lockedUntil - now,
    };
  }

  if (entry.lockedUntil > 0 && entry.lockedUntil <= now) {
    store.delete(ip);
    return { allowed: true, delayMs: 0, retryAfterMs: 0 };
  }

  if (now - entry.windowStart >= LOGIN_WINDOW_MS) {
    store.delete(ip);
    return { allowed: true, delayMs: 0, retryAfterMs: 0 };
  }

  if (entry.failures <= 0) {
    return { allowed: true, delayMs: 0, retryAfterMs: 0 };
  }

  const delayMs = Math.min(
    BASE_DELAY_MS * 2 ** (entry.failures - 1),
    LOGIN_MAX_DELAY_MS,
  );
  return { allowed: true, delayMs, retryAfterMs: 0 };
}

export function recordLoginFailure(
  ip: string,
  now: number = Date.now(),
): LoginRateLimitStatus {
  const store = getStore();
  purgeExpired(store, now);

  let entry = store.get(ip);
  if (!entry || (entry.lockedUntil > 0 && entry.lockedUntil <= now)) {
    entry = {
      failures: 0,
      windowStart: now,
      lockedUntil: 0,
      lastAttemptAt: now,
    };
  } else if (entry.lockedUntil === 0 && now - entry.windowStart >= LOGIN_WINDOW_MS) {
    entry = {
      failures: 0,
      windowStart: now,
      lockedUntil: 0,
      lastAttemptAt: now,
    };
  }

  entry.failures += 1;
  entry.lastAttemptAt = now;
  if (entry.failures >= LOGIN_MAX_ATTEMPTS) {
    entry.lockedUntil = now + LOGIN_LOCK_MS;
  }

  store.delete(ip);
  store.set(ip, entry);
  enforceMaxEntries(store);

  if (entry.lockedUntil > now) {
    return {
      allowed: false,
      delayMs: 0,
      retryAfterMs: entry.lockedUntil - now,
    };
  }

  const delayMs = Math.min(
    BASE_DELAY_MS * 2 ** Math.max(0, entry.failures - 1),
    LOGIN_MAX_DELAY_MS,
  );
  return { allowed: true, delayMs, retryAfterMs: 0 };
}

export function clearLoginAttempts(ip: string): void {
  getStore().delete(ip);
}

export function sleep(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
