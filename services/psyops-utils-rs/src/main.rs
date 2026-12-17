use axum::{Json, Router, extract::Query, http::StatusCode, routing::get};
use chrono::{DateTime, Datelike, Timelike, Utc};
use serde::{Deserialize, Serialize};
use std::net::SocketAddr;

const MONTHS: [&str; 12] = [
    "JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
];

#[derive(Debug, Serialize)]
struct HealthResponse {
    ok: bool,
    service: &'static str,
}

#[derive(Debug, Deserialize)]
struct DtgQuery {
    /// ISO-8601 datetime; if omitted, current UTC time is used.
    value: Option<String>,
}

#[derive(Debug, Serialize)]
struct DtgResponse {
    dtg: String,
    iso: String,
}

#[derive(Debug, Serialize)]
struct ErrorResponse {
    error: String,
}

fn format_dtg(value: DateTime<Utc>) -> String {
    format!(
        "{:02} {} {:04}, {:02}:{:02}",
        value.day(),
        MONTHS[value.month0() as usize],
        value.year(),
        value.hour(),
        value.minute()
    )
}

async fn health() -> Json<HealthResponse> {
    Json(HealthResponse {
        ok: true,
        service: "psyops-utils-rs",
    })
}

async fn dtg(
    Query(query): Query<DtgQuery>,
) -> Result<Json<DtgResponse>, (StatusCode, Json<ErrorResponse>)> {
    let parsed = match query.value {
        Some(raw) if !raw.trim().is_empty() => DateTime::parse_from_rfc3339(raw.trim())
            .map(|dt| dt.with_timezone(&Utc))
            .or_else(|_| raw.trim().parse::<DateTime<Utc>>())
            .map_err(|e| {
                (
                    StatusCode::BAD_REQUEST,
                    Json(ErrorResponse {
                        error: format!("invalid datetime: {e}"),
                    }),
                )
            })?,
        _ => Utc::now(),
    };
    Ok(Json(DtgResponse {
        dtg: format_dtg(parsed),
        iso: parsed.to_rfc3339(),
    }))
}

fn app() -> Router {
    Router::new()
        .route("/health", get(health))
        .route("/dtg", get(dtg))
}

#[tokio::main]
async fn main() {
    let port: u16 = std::env::var("PORT")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(8088);
    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("bind listener");
    eprintln!("psyops-utils-rs listening on http://{addr}");
    axum::serve(listener, app())
        .with_graceful_shutdown(shutdown_signal())
        .await
        .expect("serve");
}

async fn shutdown_signal() {
    let _ = tokio::signal::ctrl_c().await;
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::body::{Body, Bytes};
    use axum::http::Request;
    use chrono::TimeZone;
    use http_body_util::BodyExt;
    use serde_json::Value;
    use tower::ServiceExt;

    /// Drives the real router in-process - same routing, extractors, handlers
    /// and serialisation as a served request, without binding a port.
    async fn send(method: &str, uri: &str) -> (StatusCode, Bytes) {
        let request = Request::builder()
            .method(method)
            .uri(uri)
            .body(Body::empty())
            .unwrap();
        let response = app().oneshot(request).await.unwrap();
        let status = response.status();
        let body = response.into_body().collect().await.unwrap().to_bytes();
        (status, body)
    }

    fn json(body: &Bytes) -> Value {
        serde_json::from_slice(body).expect("json response")
    }

    #[test]
    fn formats_nato_dtg() {
        let dt = Utc.with_ymd_and_hms(2026, 11, 12, 13, 44, 0).unwrap();
        assert_eq!(format_dtg(dt), "12 NOV 2026, 13:44");
    }

    #[test]
    fn formats_single_digit_day() {
        let dt = Utc.with_ymd_and_hms(2026, 1, 2, 3, 4, 0).unwrap();
        assert_eq!(format_dtg(dt), "02 JAN 2026, 03:04");
    }

    #[tokio::test]
    async fn health_reports_the_service() {
        let (status, body) = send("GET", "/health").await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(json(&body)["ok"], true);
        assert_eq!(json(&body)["service"], "psyops-utils-rs");
    }

    #[tokio::test]
    async fn dtg_formats_an_rfc3339_query() {
        let (status, body) = send("GET", "/dtg?value=2026-11-12T13:44:00Z").await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(json(&body)["dtg"], "12 NOV 2026, 13:44");
        assert_eq!(json(&body)["iso"], "2026-11-12T13:44:00+00:00");
    }

    #[tokio::test]
    async fn dtg_normalises_offsets_to_utc() {
        let (status, body) = send("GET", "/dtg?value=2026-11-12T14:44:00%2B01:00").await;
        assert_eq!(status, StatusCode::OK);
        assert_eq!(json(&body)["dtg"], "12 NOV 2026, 13:44");
    }

    #[tokio::test]
    async fn dtg_defaults_to_now() {
        let before = Utc::now();
        let (status, body) = send("GET", "/dtg").await;
        assert_eq!(status, StatusCode::OK);
        let iso = json(&body)["iso"].as_str().unwrap().to_string();
        let parsed = DateTime::parse_from_rfc3339(&iso).unwrap();
        assert!(parsed.with_timezone(&Utc) >= before);
    }

    #[tokio::test]
    async fn dtg_rejects_invalid_values() {
        let (status, body) = send("GET", "/dtg?value=not-a-date").await;
        assert_eq!(status, StatusCode::BAD_REQUEST);
        assert!(
            json(&body)["error"]
                .as_str()
                .unwrap()
                .starts_with("invalid datetime")
        );
    }

    #[tokio::test]
    async fn unknown_routes_and_methods_fail_cleanly() {
        let (status, _) = send("GET", "/nope").await;
        assert_eq!(status, StatusCode::NOT_FOUND);
        let (status, _) = send("POST", "/health").await;
        assert_eq!(status, StatusCode::METHOD_NOT_ALLOWED);
    }
}
