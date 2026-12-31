# syntax=docker/dockerfile:1

FROM node:24-bookworm-slim AS deps

WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# Herramientas de compilación por si better-sqlite3 necesita compilar desde fuente
# en alguna arquitectura (amd64/arm64). Quedan solo en esta etapa.
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
RUN npm ci


FROM node:24-bookworm-slim AS builder

WORKDIR /app
ENV NODE_ENV=production \
  NEXT_TELEMETRY_DISABLED=1

COPY --from=deps /app/node_modules ./node_modules
COPY package.json package-lock.json ./
COPY next.config.ts tsconfig.json drizzle.config.ts ./
COPY drizzle ./drizzle
COPY public ./public
COPY src ./src

RUN npm run build


FROM node:24-bookworm-slim AS migrate

WORKDIR /app
ENV NODE_ENV=production \
  NEXT_TELEMETRY_DISABLED=1

RUN groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs --create-home nextjs \
  && mkdir -p /app/data \
  && chown -R nextjs:nodejs /app

COPY --from=deps --chown=nextjs:nodejs /app/node_modules ./node_modules
COPY --chown=nextjs:nodejs package.json package-lock.json drizzle.config.ts tsconfig.json ./
COPY --chown=nextjs:nodejs drizzle ./drizzle
COPY --chown=nextjs:nodejs src/db ./src/db
COPY --chown=nextjs:nodejs src/lib ./src/lib

USER nextjs

# Usa los binarios locales de node_modules (.bin) sin npx ni descargas de red.
CMD ["sh", "-c", "npm run db:migrate && npm run db:seed"]


FROM node:24-bookworm-slim AS runner

WORKDIR /app
ENV NODE_ENV=production \
  PORT=3000 \
  HOSTNAME=0.0.0.0 \
  NEXT_TELEMETRY_DISABLED=1

RUN groupadd --system --gid 1001 nodejs \
  && useradd --system --uid 1001 --gid nodejs --create-home nextjs \
  && mkdir -p /app/data \
  && chown -R nextjs:nodejs /app

COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
# El trazado standalone puede omitir binarios precompilados de otras
# arquitecturas; se copian todos los prebuilds para soportar amd64 y arm64.
COPY --from=deps --chown=nextjs:nodejs /app/node_modules/better-sqlite3/prebuilds ./node_modules/better-sqlite3/prebuilds

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/login').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server.js"]
