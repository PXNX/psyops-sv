//! End-to-end tests: start the real axum server on an ephemeral port and talk
//! to it over a TCP socket, the same way a browser or curl would.

use psyops_utils_rs::app;
use serde_json::Value;
use std::io::{Read, Write};
use std::net::{SocketAddr, TcpStream};

async fn spawn_server() -> SocketAddr {
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let addr = listener.local_addr().unwrap();
    tokio::spawn(async move {
        axum::serve(listener, app()).await.unwrap();
    });
    addr
}

async fn get(addr: SocketAddr, path: &str) -> (u16, String) {
    let path = path.to_string();
    tokio::task::spawn_blocking(move || {
        let mut stream = TcpStream::connect(addr).unwrap();
        write!(
            stream,
            "GET {path} HTTP/1.1\r\nHost: {addr}\r\nConnection: close\r\n\r\n"
        )
        .unwrap();
        let mut raw = String::new();
        stream.read_to_string(&mut raw).unwrap();
        let (head, body) = raw.split_once("\r\n\r\n").expect("http response");
        let status = head
            .lines()
            .next()
            .unwrap()
            .split_whitespace()
            .nth(1)
            .unwrap()
            .parse()
            .unwrap();
        (status, body.to_string())
    })
    .await
    .unwrap()
}

#[tokio::test]
async fn health_reports_ok() {
    let addr = spawn_server().await;
    let (status, body) = get(addr, "/health").await;
    assert_eq!(status, 200);
    let json: Value = serde_json::from_str(&body).unwrap();
    assert_eq!(json["ok"], true);
    assert_eq!(json["service"], "psyops-utils-rs");
}

#[tokio::test]
async fn dtg_formats_a_given_datetime() {
    let addr = spawn_server().await;
    let (status, body) = get(addr, "/dtg?value=2026-11-12T13:44:00Z").await;
    assert_eq!(status, 200);
    let json: Value = serde_json::from_str(&body).unwrap();
    assert_eq!(json["dtg"], "12 NOV 2026, 13:44");
    assert_eq!(json["iso"], "2026-11-12T13:44:00+00:00");
}

#[tokio::test]
async fn dtg_normalizes_offsets_to_utc() {
    let addr = spawn_server().await;
    let (status, body) = get(addr, "/dtg?value=2026-11-12T14:44:00%2B01:00").await;
    assert_eq!(status, 200);
    let json: Value = serde_json::from_str(&body).unwrap();
    assert_eq!(json["dtg"], "12 NOV 2026, 13:44");
    assert_eq!(json["iso"], "2026-11-12T13:44:00+00:00");
}

#[tokio::test]
async fn dtg_defaults_to_now() {
    let addr = spawn_server().await;
    let (status, body) = get(addr, "/dtg").await;
    assert_eq!(status, 200);
    let json: Value = serde_json::from_str(&body).unwrap();
    let iso = json["iso"].as_str().unwrap();
    let parsed = chrono::DateTime::parse_from_rfc3339(iso)
        .unwrap()
        .with_timezone(&chrono::Utc);
    let drift = (chrono::Utc::now() - parsed).num_seconds().abs();
    assert!(drift < 60, "server time drifted by {drift}s");
    assert_eq!(
        json["dtg"].as_str().unwrap().len(),
        "DD MON YYYY, HH:MM".len()
    );
}

#[tokio::test]
async fn dtg_rejects_invalid_datetime() {
    let addr = spawn_server().await;
    let (status, body) = get(addr, "/dtg?value=not-a-date").await;
    assert_eq!(status, 400);
    let json: Value = serde_json::from_str(&body).unwrap();
    assert!(
        json["error"]
            .as_str()
            .unwrap()
            .starts_with("invalid datetime:")
    );
}

#[tokio::test]
async fn unknown_route_is_404() {
    let addr = spawn_server().await;
    let (status, _) = get(addr, "/does-not-exist").await;
    assert_eq!(status, 404);
}

#[tokio::test]
async fn wrong_method_is_405() {
    let addr = spawn_server().await;
    let status = tokio::task::spawn_blocking(move || {
        let mut stream = TcpStream::connect(addr).unwrap();
        write!(
            stream,
            "POST /health HTTP/1.1\r\nHost: {addr}\r\nConnection: close\r\n\r\n"
        )
        .unwrap();
        let mut raw = String::new();
        stream.read_to_string(&mut raw).unwrap();
        raw.lines()
            .next()
            .unwrap()
            .split_whitespace()
            .nth(1)
            .unwrap()
            .parse::<u16>()
            .unwrap()
    })
    .await
    .unwrap();
    assert_eq!(status, 405);
}
