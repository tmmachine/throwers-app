# Tasks

## 1. Auth Utilities and Configuration

- [x] 1.1 Create `src/lib/auth.ts` with lazy Zod validation of `AUTH_USERNAME`, `AUTH_PASSWORD_HASH` (`scrypt$N$r$p$salt$hash`), and `AUTH_SECRET`, plus time-constant password verification using `crypto.scryptSync` and `crypto.timingSafeEqual`. Verify with a unit test or script check that configuration validates correctly and invalid configs return unavailable without throwing on import.
- [x] 1.2 Implement signed session token generation, verification, and decoding (HMAC-SHA256, 12-hour expiration, `jti`, matching `sub`), plus cookie helper functions. Verify session roundtrip and signature tampering detection.
- [x] 1.3 Create `src/lib/auth-rate-limit.ts` for in-memory IP-based brute-force mitigation (max 5 attempts in 15 minutes, 15-minute lock, progressive delay up to 2s, IP resolution from `x-forwarded-for`/`x-real-ip`). Verify rate-limiting increments and locking behavior.
- [x] 1.4 Add `scripts/auth-hash.mjs` to generate secure scrypt password hashes from TTY/stdin, and wire `npm run auth:hash` in `package.json`. Verify hash generation and minimum length validation.

## 2. Protected Route Group, Login, and Logout

- [x] 2.1 Reorganize existing application pages into `src/app/(protected)/` (`layout.tsx`, `page.tsx`, `athletes/...`), preserving all existing URL paths. Verify all routes continue to load correctly.
- [x] 2.2 Create `src/app/login/page.tsx` and the client login form component with `useActionState`, accessible without authentication, mobile-first design, dark theme, and generic error handling (`role="alert"`). Verify login form renders correctly and handles invalid credentials gracefully.
- [x] 2.3 Implement `login` and `logout` Server Actions in `src/app/actions.ts` (handling rate limiting, credential verification, HttpOnly/SameSite/Secure cookie setting, and redirection). Verify successful login sets session cookie and redirects to `/`, and logout clears the cookie.

## 3. Proxy and Server Authorization Guards

- [x] 3.1 Implement `src/proxy.ts` with a negative allowlist matcher (`/login`, `_next/static`, `_next/image`, `favicon.ico`, and static assets) to intercept unauthenticated requests and redirect to `/login` or return 401 for Server Actions/non-GET requests. Verify proxy correctly guards protected routes and allows public assets/login.
- [x] 3.2 Add `requirePageSession()` checks in protected pages and `requireActionSession()` checks in all protected Server Actions as defense in depth. Verify unauthenticated direct invocations of Server Actions fail securely and unauthenticated page access redirects.

## 4. Documentation, Environment Configuration, and Verification

- [x] 4.1 Update `.env.example` with documented environment variables (`AUTH_USERNAME`, `AUTH_PASSWORD_HASH`, `AUTH_SECRET`) and empty examples. Verify `.env.example` is complete and clean.
- [x] 4.2 Update `README.md` to document the authentication system, scrypt hash generation, environment variables, security trade-offs (HTTPS, rate limit, single instance), and reproducible verification flow. Verify README changes render and explain setup clearly.
- [x] 4.3 Run full verification suite (`npm run check`, `openspec validate issue-48-autenticacion-acceso --strict`, `./scripts/post-edit-hook.sh`) and ensure zero errors. Verify all criteria from issue #48 are satisfied.
