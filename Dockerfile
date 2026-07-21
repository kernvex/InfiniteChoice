# syntax=docker/dockerfile:1

# ---- Builder: install the full toolchain and compile TypeScript to dist/ ----
FROM node:20-slim AS builder
WORKDIR /app

# Install deps against the lockfile first so this layer caches across source edits.
# --ignore-scripts skips lifecycle hooks (e.g. husky's `prepare`, which needs a
# git repo that isn't in the build context) — the build only needs `tsc`.
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts

COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build

# ---- Runtime: production dependencies only, non-root, slim ----
FROM node:20-slim AS runtime
# One source of truth for the port: the app, EXPOSE, and the healthcheck all
# read PORT, so overriding it at runtime keeps them in lockstep.
ENV NODE_ENV=production \
    PORT=3000
WORKDIR /app

# Production dependencies only — no dev toolchain ships in the final image.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

# Compiled output plus the catalogue seed the app reads from cwd/data at runtime.
COPY --from=builder /app/dist ./dist
COPY data ./data

# Drop privileges: run as the unprivileged `node` user baked into the base image.
USER node

EXPOSE ${PORT}

# Liveness probe hits the app's own GET /health using Node's global fetch,
# so the slim image needs no curl/wget. Non-zero exit marks the container unhealthy.
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node --no-warnings -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "dist/server.js"]
