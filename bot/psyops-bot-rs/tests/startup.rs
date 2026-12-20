//! Smoke tests of the real binary: startup validation runs end to end without
//! Telegram or Postgres.

use std::process::{Command, Output};

/// Runs the bot binary from an empty temp dir (so no local `.env` is picked up)
/// with the given environment setup.
fn run_bot(name: &str, configure: impl FnOnce(&mut Command)) -> Output {
    let dir =
        std::env::temp_dir().join(format!("psyops-bot-startup-{}-{name}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    let mut cmd = Command::new(env!("CARGO_BIN_EXE_psyops-bot-rs"));
    cmd.current_dir(&dir)
        .env_remove("TELEGRAM")
        .env_remove("GAME_DATABASE_URL")
        .env_remove("DATABASE_URL");
    configure(&mut cmd);
    let output = cmd.output().expect("run psyops-bot-rs");
    std::fs::remove_dir_all(&dir).ok();
    output
}

#[test]
fn refuses_to_start_without_telegram_token() {
    let output = run_bot("no-token", |_| {});
    assert_eq!(output.status.code(), Some(1), "expected a clean error exit");
    let stderr = String::from_utf8_lossy(&output.stderr);
    assert!(
        stderr.contains("TELEGRAM environment variable"),
        "stderr: {stderr}"
    );
}

#[test]
fn refuses_to_start_without_database_url() {
    let output = run_bot("no-db", |cmd| {
        cmd.env("TELEGRAM", "123:test-token");
    });
    assert_eq!(output.status.code(), Some(1), "expected a clean error exit");
    let stderr = String::from_utf8_lossy(&output.stderr);
    assert!(stderr.contains("GAME_DATABASE_URL"), "stderr: {stderr}");
}
