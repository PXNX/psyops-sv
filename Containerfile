# PsyOps + Chronicle - production image for the test deployment (adapter-node
# output, run with bun). The Vercel deployment builds with the default
# adapter-vercel instead; ADAPTER=node below selects the node adapter.
#
# Build:  podman build -t localhost/psyops:latest .
# Run:    podman run -p 3040:3000 --env-file psyops.env localhost/psyops:latest
# Details: deployment.md

FROM docker.io/oven/bun:1 AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
# The adapter is Vercel by default; the container serves adapter-node output.
# db.ts validates DATABASE_URL at import time, so the build gets a dummy URL -
# the real one is only needed at runtime.
ENV ADAPTER=node \
	DATABASE_URL=postgres://build:build@localhost:5432/build
RUN bun run build \
	&& bun install --production --frozen-lockfile

FROM docker.io/oven/bun:1-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production \
	PORT=3000 \
	HOST=0.0.0.0
COPY package.json bun.lock ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/build ./build
# server.js wraps the adapter-node handler with response compression.
COPY server.js ./
EXPOSE 3000
CMD ["bun", "server.js"]
