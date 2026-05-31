# syntax=docker/dockerfile:1.7

# ─── Stage 1: build the Next app ────────────────────────────────
FROM node:22-bookworm-slim AS builder
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
 && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json* ./
RUN npm ci --no-audit --no-fund

COPY . .
ENV NEXT_TELEMETRY_DISABLED=1

# NEXT_PUBLIC_* are inlined into the client bundle at build time, so they must
# be passed as build args (Railway forwards matching service variables for you).
ARG NEXT_PUBLIC_TELLER_APP_ID
ARG NEXT_PUBLIC_TELLER_ENV
ENV NEXT_PUBLIC_TELLER_APP_ID=$NEXT_PUBLIC_TELLER_APP_ID
ENV NEXT_PUBLIC_TELLER_ENV=$NEXT_PUBLIC_TELLER_ENV

RUN npm run build

# ─── Stage 2: lean runtime image ────────────────────────────────
FROM node:22-bookworm-slim AS runner
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates curl tini \
 && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000

# Persistent data + Teller certs live on a volume mounted at /data.
# The entrypoint symlinks the app's expected paths at that volume on boot.
COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/src/data ./src/data
COPY --from=builder /app/docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x ./docker-entrypoint.sh \
 && mkdir -p /app/certs

EXPOSE 3000

ENTRYPOINT ["/usr/bin/tini", "--", "/app/docker-entrypoint.sh"]
CMD ["node", "server.js"]
