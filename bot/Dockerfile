FROM docker.io/library/rust:1-slim AS builder
WORKDIR /build
RUN apt-get update -qq && apt-get install -y --no-install-recommends pkg-config ca-certificates libssl-dev && rm -rf /var/lib/apt/lists/*
COPY psyops-bot-rs/Cargo.toml psyops-bot-rs/Cargo.lock ./psyops-bot-rs/
COPY psyops-bot-rs/src ./psyops-bot-rs/src
RUN cd psyops-bot-rs && cargo build --release --locked

FROM docker.io/library/debian:trixie-slim
RUN apt-get update -qq && apt-get install -y --no-install-recommends ca-certificates libssl3t64 && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=builder /build/psyops-bot-rs/target/release/psyops-bot-rs /usr/local/bin/psyops-bot-rs
COPY res ./res
CMD ["/usr/local/bin/psyops-bot-rs"]
