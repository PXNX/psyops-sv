# psyops-utils-rs

Small Rust REST service for pure PsyOps utilities that can be shared across services.

## Endpoints

- `GET /health` - service health
- `GET /dtg?value=<ISO8601>` - formats a UTC datetime as NATO DTG (`DD MON YYYY, HH:MM`); defaults to current UTC time

## Run

```sh
cargo run
# or
PORT=8088 cargo run
```

## Test

```sh
cargo test
```
