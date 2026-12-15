# Chronicle — production image (adapter-node output, run with bun).
# Build:  podman build -t localhost/chronicle:latest .
# Run:    see the podman quadlets on the host (chronicle.container).

FROM docker.io/oven/bun:1 AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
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
