# Stage 1: build frontend
FROM oven/bun:1.4 AS builder
WORKDIR /app

# Bun reads npm's lockfile: the image gets the versions that were tested
COPY package.json package-lock.json ./
RUN bun install --frozen-lockfile

COPY . .

# VITE_* vars are baked into the frontend bundle at build time
ARG VITE_API_URL
ARG VITE_AUTH_ID
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_AUTH_ID=$VITE_AUTH_ID

RUN bun run build

# What the server needs, without the build tools
RUN rm -rf node_modules && bun install --frozen-lockfile --production

# Stage 2: production runtime
FROM oven/bun:1.4-slim AS runner
WORKDIR /app

COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package.json ./
COPY --from=builder /app/server.ts ./
COPY --from=builder /app/config.ts ./
COPY --from=builder /app/routes ./routes
COPY --from=builder /app/db ./db
COPY --from=builder /app/middleware ./middleware
COPY --from=builder /app/services ./services
COPY --from=builder /app/shared ./shared

# The image's own unprivileged user; the server only reads its files
USER bun

EXPOSE 8080

CMD ["bun", "server.ts"]
