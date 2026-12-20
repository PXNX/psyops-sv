//! HTTP utility endpoints for PsyOps services: health check and NATO DTG formatting.

use axum::{Json, Router, extract::Query, http::StatusCode, routing::get};
use chrono::{DateTime, Datelike, Timelike, Utc};
use serde::{Deserialize, Serialize};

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

/// Router with every endpoint of the service.
pub fn app() -> Router {
    Router::new()
        .route("/health", get(health))
        .route("/dtg", get(dtg))
}

#[cfg(test)]
mod tests {
    use super::*;
    use chrono::TimeZone;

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
}
