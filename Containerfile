# PsyOps + Chronicle — production image (compiled Bun AOT server).
# Build:  podman build -t localhost/psyops:latest .
FROM docker.io/oven/bun:1.5 AS build
WORKDIR /app
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .
ENV DATABASE_URL=postgres://build:build@localhost:5432/build
RUN bun run build

FROM gcr.io/distroless/base-debian12
COPY --from=build /app/build/server /server
ENV NODE_ENV=production \
	PORT=3000 \
	HOST=0.0.0.0
EXPOSE 3000
CMD ["/server"]
