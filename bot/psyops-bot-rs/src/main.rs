//! PsyOps Telegram bot (Rust): login deep link + premium purchases.

use anyhow::{Context, Result, anyhow};
use chrono::{DateTime, Datelike, Timelike, Utc};
use postgres_native_tls::MakeTlsConnector;
use serde_json::{Value, json};
use std::collections::HashMap;
use std::sync::{Arc, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tokio_postgres::NoTls;

#[derive(Clone, Debug)]
struct Plan {
    id: &'static str,
    label: &'static str,
    days: i32,
    stars: i64,
    ton: f64,
}
const PLANS: &[Plan] = &[
    Plan {
        id: "starter",
        label: "Starter Bundle",
        days: 7,
        stars: 150,
        ton: 0.5,
    },
    Plan {
        id: "monthly",
        label: "1 Month",
        days: 30,
        stars: 500,
        ton: 1.5,
    },
    Plan {
        id: "semiannual",
        label: "6 Months",
        days: 180,
        stars: 2500,
        ton: 7.0,
    },
];
fn plan(id: &str) -> Option<&'static Plan> {
    PLANS.iter().find(|p| p.id == id)
}

#[derive(Clone)]
struct Config {
    token: String,
    game_database_url: String,
    app_url: String,
    mock_stars_payments: bool,
    ton_wallet_address: String,
    toncenter_api_url: String,
    ton_api_key: String,
    log_group_id: i64,
    thread_id: i64,
    telemetry_endpoint: String,
    admins: Vec<i64>,
    bot_display_name: String,
    profile_photo: String,
}
impl Config {
    fn from_env() -> Result<Self> {
        dotenvy::dotenv().ok();
        let token = env("TELEGRAM")
            .ok_or_else(|| anyhow!("TELEGRAM environment variable (bot token) is required"))?;
        let game_database_url = env("GAME_DATABASE_URL")
            .or_else(|| env("DATABASE_URL"))
            .ok_or_else(|| {
                anyhow!("GAME_DATABASE_URL (or DATABASE_URL) environment variable is required")
            })?;
        Ok(Self {
            token,
            app_url: env("APP_URL")
                .unwrap_or_else(|| "http://localhost:5173".into())
                .trim_end_matches('/')
                .to_string(),
            game_database_url,
            mock_stars_payments: env_bool("MOCK_STARS_PAYMENTS", true),
            ton_wallet_address: env("TON_WALLET_ADDRESS").unwrap_or_default(),
            toncenter_api_url: env("TONCENTER_API_URL")
                .unwrap_or_else(|| "https://toncenter.com/api/v3".into())
                .trim_end_matches('/')
                .to_string(),
            ton_api_key: env("TON_API_KEY").unwrap_or_default(),
            log_group_id: env("LOG_GROUP_ID")
                .and_then(|v| v.parse().ok())
                .unwrap_or(0),
            thread_id: env("THREAD_ID").and_then(|v| v.parse().ok()).unwrap_or(0),
            telemetry_endpoint: env("TELEMETRY_ENDPOINT").unwrap_or_default(),
            admins: parse_admin_ids(&env("ADMINS").unwrap_or_default()),
            bot_display_name: env("BOT_DISPLAY_NAME").unwrap_or_else(|| "PsyOps Support".into()),
            profile_photo: env("PROFILE_PHOTO").unwrap_or_else(|| {
                format!(
                    "{}/profile.png",
                    env("RES_PATH").unwrap_or_else(|| "./res".into())
                )
            }),
        })
    }
}
fn env(name: &str) -> Option<String> {
    std::env::var(name).ok().filter(|v| !v.is_empty())
}
fn env_bool(name: &str, default: bool) -> bool {
    env(name)
        .map(|v| v.to_lowercase() == "true")
        .unwrap_or(default)
}
fn parse_admin_ids(raw: &str) -> Vec<i64> {
    raw.trim()
        .trim_start_matches('[')
        .trim_end_matches(']')
        .replace(' ', "")
        .split(',')
        .filter(|p| !p.is_empty())
        .filter_map(|p| p.parse().ok())
        .collect()
}
fn now_unix() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs()
}
fn trim_f64(v: f64) -> String {
    let mut s = format!("{v}");
    if s.contains('.') {
        while s.ends_with('0') {
            s.pop();
        }
        if s.ends_with('.') {
            s.pop();
        }
    }
    s
}
fn dtg_clean(value: DateTime<Utc>) -> String {
    const MONTHS: [&str; 12] = [
        "JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
    ];
    format!(
        "{:02} {} {:04}, {:02}:{:02}",
        value.day(),
        MONTHS[value.month0() as usize],
        value.year(),
        value.hour(),
        value.minute()
    )
}
fn payload(plan_id: &str, account_id: &str) -> String {
    format!("premium:{plan_id}:{account_id}")
}
fn parse_payload(payload: &str) -> Option<(String, String)> {
    let parts: Vec<&str> = payload.split(':').collect();
    if parts.len() != 3 || parts[0] != "premium" {
        return None;
    }
    let p = plan(parts[1])?;
    Some((p.id.to_string(), parts[2].to_string()))
}

/// One Telegram Bot API call. Kept free-standing so tests can point it at a
/// local mock server without a `Bot` (which needs a Postgres connection).
async fn call_api(http: &reqwest::Client, api: &str, method: &str, body: &Value) -> Result<Value> {
    let res = http
        .post(format!("{api}/{method}"))
        .json(body)
        .send()
        .await?;
    let value: Value = res.json().await?;
    if !value.get("ok").and_then(Value::as_bool).unwrap_or(false) {
        tracing::warn!(method, response = %value, "Telegram call failed");
    }
    Ok(value)
}

/// Splits `/command@Bot arg` into the bare command and its optional argument.
fn parse_command(text: &str) -> Option<(&str, Option<&str>)> {
    let cmd = text.strip_prefix('/')?;
    let mut parts = cmd.splitn(2, ' ');
    let command = parts.next().unwrap_or("").split('@').next().unwrap_or("");
    let arg = parts.next().map(str::trim).filter(|s| !s.is_empty());
    Some((command, arg))
}

/// What a callback button press asks for, decoded from its data string.
#[derive(Debug, PartialEq, Eq)]
enum CallbackAction<'a> {
    BuyStars(&'a str),
    BuyTon(&'a str),
    CheckTon(&'a str),
    Ignore,
}

fn callback_action(data: &str) -> CallbackAction<'_> {
    if let Some(plan_id) = data.strip_prefix("prem_stars_") {
        return CallbackAction::BuyStars(plan_id);
    }
    if let Some(rest) = data.strip_prefix("prem_ton_") {
        if let Some(code) = rest.strip_prefix("check_") {
            return CallbackAction::CheckTon(code);
        }
        return CallbackAction::BuyTon(rest);
    }
    if let Some(code) = data.strip_prefix("prem_toncheck_") {
        return CallbackAction::CheckTon(code);
    }
    CallbackAction::Ignore
}

/// Maps an incoming TON comment to the largest value received for it.
fn parse_ton_transactions(data: &Value) -> HashMap<String, i64> {
    let mut out = HashMap::new();
    if let Some(txs) = data.get("transactions").and_then(Value::as_array) {
        for tx in txs {
            let comment = tx
                .pointer("/in_msg/message_content/decoded/comment")
                .and_then(Value::as_str);
            let value = tx
                .pointer("/in_msg/value")
                .and_then(|v| {
                    v.as_str()
                        .and_then(|s| s.parse::<i64>().ok())
                        .or_else(|| v.as_i64())
                })
                .unwrap_or(0);
            if let Some(c) = comment {
                out.entry(c.to_string())
                    .and_modify(|v: &mut i64| *v = (*v).max(value))
                    .or_insert(value);
            }
        }
    }
    out
}

/// Truncates `text` to at most `max` bytes plus an ellipsis, never splitting a
/// UTF-8 character.
fn truncate_with_ellipsis(text: &mut String, max: usize) {
    if text.len() <= max {
        return;
    }
    let mut end = max;
    while !text.is_char_boundary(end) {
        end -= 1;
    }
    text.truncate(end);
    text.push('…');
}

fn login_markup(app_url: &str) -> Value {
    json!({"inline_keyboard":[[{"text":"🎮 Log in to the game","login_url":{"url": format!("{app_url}/auth/callback/telegram")}}]]})
}

fn plans_markup(mock_stars_payments: bool, ton_wallet_address: &str) -> Value {
    let mut rows = Vec::new();
    for p in PLANS {
        let stars_label = if mock_stars_payments {
            format!("{} · free (mock)", p.label)
        } else {
            format!("{} · ⭐ {}", p.label, p.stars)
        };
        let mut buttons =
            vec![json!({"text": stars_label, "callback_data": format!("prem_stars_{}", p.id)})];
        if !ton_wallet_address.is_empty() {
            buttons.push(json!({"text": format!("💎 {} TON", trim_f64(p.ton)), "callback_data": format!("prem_ton_{}", p.id)}));
        }
        rows.push(Value::Array(buttons));
    }
    json!({"inline_keyboard": rows})
}

#[derive(Clone, Debug)]
struct PendingTon {
    plan_id: String,
    account_id: String,
    chat_id: i64,
    user_id: i64,
    nano: i64,
    created: u64,
}
struct Bot {
    cfg: Config,
    api: String,
    http: reqwest::Client,
    db: tokio_postgres::Client,
    ton_pending: Mutex<HashMap<String, PendingTon>>,
}

fn db_needs_ssl(url: &str) -> bool {
    db_needs_ssl_with(url, env_bool("GAME_DB_SSL", false))
}

fn db_needs_ssl_with(url: &str, force_ssl: bool) -> bool {
    if force_ssl {
        return true;
    }
    let lower = url.to_lowercase();
    lower.contains("sslmode=require")
        || lower.contains("sslmode=verify-ca")
        || lower.contains("sslmode=verify-full")
        || lower.contains("sslmode=prefer")
}

impl Bot {
    async fn new(cfg: Config) -> Result<Arc<Self>> {
        let http = reqwest::Client::builder()
            .timeout(Duration::from_secs(40))
            .connect_timeout(Duration::from_secs(10))
            .build()?;
        let db = if db_needs_ssl(&cfg.game_database_url) {
            let connector = native_tls::TlsConnector::builder()
                .build()
                .context("build tls connector")?;
            let tls = MakeTlsConnector::new(connector);
            let (db, connection) = tokio_postgres::connect(&cfg.game_database_url, tls)
                .await
                .context("connect GAME_DATABASE_URL")?;
            tokio::spawn(async move {
                if let Err(e) = connection.await {
                    tracing::error!(error = %e, "postgres connection error");
                }
            });
            db
        } else {
            let (db, connection) = tokio_postgres::connect(&cfg.game_database_url, NoTls)
                .await
                .context("connect GAME_DATABASE_URL")?;
            tokio::spawn(async move {
                if let Err(e) = connection.await {
                    tracing::error!(error = %e, "postgres connection error");
                }
            });
            db
        };
        Ok(Arc::new(Self {
            api: format!("https://api.telegram.org/bot{}", cfg.token),
            http,
            db,
            ton_pending: Mutex::new(HashMap::new()),
            cfg,
        }))
    }
    async fn call(&self, method: &str, body: &Value) -> Result<Value> {
        call_api(&self.http, &self.api, method, body).await
    }
    async fn send_message(&self, chat_id: i64, text: &str, markup: Option<Value>) -> Result<()> {
        let mut body = json!({"chat_id": chat_id, "text": text, "parse_mode": "HTML", "disable_web_page_preview": true});
        if let Some(m) = markup {
            body["reply_markup"] = m;
        }
        self.call("sendMessage", &body).await?;
        Ok(())
    }
    async fn answer_callback(&self, id: &str, text: Option<&str>, alert: bool) -> Result<()> {
        let mut body = json!({"callback_query_id": id, "show_alert": alert});
        if let Some(t) = text {
            body["text"] = json!(t);
        }
        self.call("answerCallbackQuery", &body).await?;
        Ok(())
    }
    fn login_markup(&self) -> Value {
        login_markup(&self.cfg.app_url)
    }
    fn plans_markup(&self) -> Value {
        plans_markup(self.cfg.mock_stars_payments, &self.cfg.ton_wallet_address)
    }
    fn emit(&self, event: &str, mut attrs: serde_json::Map<String, Value>) {
        attrs.insert("timestamp".into(), json!(Utc::now().to_rfc3339()));
        attrs.insert("event".into(), json!(event));
        attrs.insert("source".into(), json!("telegram_bot"));
        attrs.insert("service.name".into(), json!("psyops-sv-telegram-bot"));
        let payload = Value::Object(attrs).to_string();
        tracing::info!("{payload}");
        if !self.cfg.telemetry_endpoint.is_empty() {
            let endpoint = self.cfg.telemetry_endpoint.clone();
            let http = self.http.clone();
            tokio::spawn(async move {
                let _ = http
                    .post(endpoint)
                    .header("Content-Type", "application/json")
                    .body(payload)
                    .send()
                    .await;
            });
        }
    }
    async fn find_account_by_telegram_id(&self, telegram_id: i64) -> Result<Option<String>> {
        let row = self
            .db
            .query_opt(
                "select account_id from user_profiles where telegram_id = $1",
                &[&telegram_id],
            )
            .await?;
        Ok(row.map(|r| r.get::<_, String>(0)))
    }
    async fn is_game_admin(&self, telegram_id: i64) -> Result<bool> {
        let row = self.db.query_opt("select exists(select 1 from account a join user_profiles p on p.account_id = a.id where p.telegram_id = $1 and a.role = 'admin')", &[&telegram_id]).await?;
        Ok(row.map(|r| r.get::<_, bool>(0)).unwrap_or(false))
    }
    async fn grant_premium(&self, account_id: &str, days: i32) -> Result<Option<DateTime<Utc>>> {
        let row = self.db.query_opt("update user_profiles set premium_until = greatest(coalesce(premium_until, now()), now()) + make_interval(days => $2), updated_at = now() where account_id = $1 returning premium_until", &[&account_id, &days]).await?;
        Ok(row.map(|r| r.get::<_, DateTime<Utc>>(0)))
    }
    async fn handle_start(&self, chat_id: i64, user_id: i64, arg: Option<&str>) -> Result<()> {
        match arg {
            Some("login") => { self.emit("telegram.command", serde_json::Map::from_iter([("command".into(), json!("/start login")), ("telegram_id".into(), json!(user_id))])); self.send_message(chat_id, "Welcome back. Tap below to securely sign in to PsyOps with your Telegram account.", Some(self.login_markup())).await }
            Some("premium") => self.handle_premium(chat_id, user_id).await,
            _ => self.send_message(chat_id, "Welcome to the PsyOps bot.\n\nUse /login to sign in to the game, or /premium to manage a membership.", None).await,
        }
    }
    async fn handle_login(&self, chat_id: i64, user_id: i64) -> Result<()> {
        self.emit(
            "telegram.command",
            serde_json::Map::from_iter([
                ("command".into(), json!("/login")),
                ("telegram_id".into(), json!(user_id)),
            ]),
        );
        self.send_message(chat_id, "Tap below to securely log in to the game with your Telegram account.\n\nAfter logging in you can buy a <b>Premium membership</b> here with /premium.", Some(self.login_markup())).await
    }
    async fn handle_premium(&self, chat_id: i64, user_id: i64) -> Result<()> {
        let account = self.find_account_by_telegram_id(user_id).await?;
        self.emit(
            "telegram.command",
            serde_json::Map::from_iter([
                ("command".into(), json!("/premium")),
                ("telegram_id".into(), json!(user_id)),
                ("linked".into(), json!(account.is_some())),
            ]),
        );
        if account.is_none() {
            return self.send_message(chat_id, "You need to link your Telegram account first. Log in to the game with the button below, then run /premium again.", Some(self.login_markup())).await;
        }
        let intro = if self.cfg.mock_stars_payments {
            "Premium is currently <b>free</b> — just pick a plan:"
        } else if self.cfg.ton_wallet_address.is_empty() {
            "Choose a plan and pay with Telegram Stars:"
        } else {
            "Choose a plan and pay with Telegram Stars or TON:"
        };
        self.send_message(chat_id, &format!("With a <b>Premium membership</b> the game automatically runs production, military training and factory work for you.\n\n{intro}"), Some(self.plans_markup())).await
    }
    async fn handle_set_cmd(&self, chat_id: i64, user_id: i64) -> Result<()> {
        let is_admin = self.cfg.admins.contains(&user_id)
            || self.is_game_admin(user_id).await.unwrap_or(false);
        if !is_admin {
            self.emit(
                "telegram.command.denied",
                serde_json::Map::from_iter([
                    ("command".into(), json!("/set_cmd")),
                    ("telegram_id".into(), json!(user_id)),
                ]),
            );
            return self
                .send_message(
                    chat_id,
                    "Only administrators can change the bot's profile.",
                    None,
                )
                .await;
        }
        self.emit(
            "telegram.command",
            serde_json::Map::from_iter([
                ("command".into(), json!("/set_cmd")),
                ("telegram_id".into(), json!(user_id)),
            ]),
        );
        let (done, failed) = self.apply_profile(Some(chat_id)).await;
        let mut summary = if done.is_empty() {
            "Nothing was updated.".to_string()
        } else {
            format!("Bot profile updated: {}.", done.join(", "))
        };
        if !failed.is_empty() {
            summary.push_str(&format!(
                "\nCould not update: {} (see bot logs).",
                failed.join(", ")
            ));
        }
        self.send_message(chat_id, &summary, None).await
    }
    async fn apply_profile(&self, admin_chat_id: Option<i64>) -> (Vec<String>, Vec<String>) {
        let mut done = Vec::new();
        let mut failed = Vec::new();
        let public = json!([{"command":"start","description":"Open the PsyOps help desk"},{"command":"login","description":"Sign in to the game"},{"command":"premium","description":"Manage your membership"}]);
        let mut admin = public.as_array().cloned().unwrap_or_default();
        admin.push(
            json!({"command":"set_cmd","description":"Refresh the bot name, photo and commands"}),
        );
        let _ = self.call("deleteMyCommands", &json!({})).await;
        match self
            .call("setMyCommands", &json!({"commands": public}))
            .await
        {
            Ok(_) => {
                if let Some(chat) = admin_chat_id {
                    let _ = self
                        .call(
                            "setMyCommands",
                            &json!({"commands": admin, "scope": {"type":"chat","chat_id":chat}}),
                        )
                        .await;
                }
                done.push("commands".into());
            }
            Err(_) => failed.push("commands".into()),
        }
        match self
            .call("setMyName", &json!({"name": self.cfg.bot_display_name}))
            .await
        {
            Ok(_) => done.push("name".into()),
            Err(_) => failed.push("name".into()),
        }
        match tokio::fs::read(&self.cfg.profile_photo).await {
            Ok(bytes) => {
                let part = reqwest::multipart::Part::bytes(bytes)
                    .file_name("profile.png")
                    .mime_str("image/png")
                    .unwrap();
                let form = reqwest::multipart::Form::new().part("photo", part);
                match self
                    .http
                    .post(format!("{}/setMyProfilePhoto", self.api))
                    .multipart(form)
                    .send()
                    .await
                {
                    Ok(_) => done.push("photo".into()),
                    Err(_) => failed.push("photo".into()),
                }
            }
            Err(_) => failed.push("photo".into()),
        }
        (done, failed)
    }
    async fn handle_callback(&self, q: &Value) -> Result<()> {
        let id = q.get("id").and_then(Value::as_str).unwrap_or_default();
        let from_id = q
            .pointer("/from/id")
            .and_then(Value::as_i64)
            .unwrap_or_default();
        let chat_id = q
            .pointer("/message/chat/id")
            .and_then(Value::as_i64)
            .unwrap_or_default();
        let data = q.get("data").and_then(Value::as_str).unwrap_or_default();
        match callback_action(data) {
            CallbackAction::BuyStars(plan_id) => {
                self.buy_with_stars(id, from_id, chat_id, plan_id).await
            }
            CallbackAction::BuyTon(plan_id) => {
                self.buy_with_ton(id, from_id, chat_id, plan_id).await
            }
            CallbackAction::CheckTon(reference) => {
                self.check_ton_now(id, chat_id, from_id, reference).await
            }
            CallbackAction::Ignore => self.answer_callback(id, None, false).await,
        }
    }
    async fn buy_with_stars(
        &self,
        cb_id: &str,
        user_id: i64,
        chat_id: i64,
        plan_id: &str,
    ) -> Result<()> {
        let Some(plan) = plan(plan_id) else {
            self.answer_callback(cb_id, Some("Unknown plan."), true)
                .await?;
            return Ok(());
        };
        let Some(account_id) = self.find_account_by_telegram_id(user_id).await? else {
            self.emit(
                "premium.checkout.failed",
                serde_json::Map::from_iter([
                    ("telegram_id".into(), json!(user_id)),
                    ("plan".into(), json!(plan_id)),
                    ("method".into(), json!("stars")),
                    ("reason".into(), json!("not_linked")),
                ]),
            );
            self.answer_callback(cb_id, None, false).await?;
            self.send_message(
                chat_id,
                "Please log in to the game first.",
                Some(self.login_markup()),
            )
            .await?;
            return Ok(());
        };
        self.answer_callback(cb_id, None, false).await?;
        let method = if self.cfg.mock_stars_payments {
            "mock_stars"
        } else {
            "stars"
        };
        self.emit(
            "premium.checkout.started",
            serde_json::Map::from_iter([
                ("account_id".into(), json!(account_id)),
                ("telegram_id".into(), json!(user_id)),
                ("plan".into(), json!(plan_id)),
                ("method".into(), json!(method)),
            ]),
        );
        if self.cfg.mock_stars_payments {
            let Some(until) = self.grant_premium(&account_id, plan.days).await? else {
                self.emit(
                    "premium.grant.failed",
                    serde_json::Map::from_iter([
                        ("account_id".into(), json!(account_id)),
                        ("telegram_id".into(), json!(user_id)),
                        ("plan".into(), json!(plan_id)),
                        ("method".into(), json!("mock_stars")),
                        ("reason".into(), json!("db_update_failed")),
                    ]),
                );
                self.send_message(
                    chat_id,
                    "⚠️ Something went wrong updating your account. Please try again.",
                    None,
                )
                .await?;
                return Ok(());
            };
            self.emit(
                "premium.granted",
                serde_json::Map::from_iter([
                    ("account_id".into(), json!(account_id)),
                    ("telegram_id".into(), json!(user_id)),
                    ("plan".into(), json!(plan_id)),
                    ("days".into(), json!(plan.days)),
                    ("method".into(), json!("mock_stars")),
                ]),
            );
            self.send_message(chat_id, &format!("✅ Your <b>{}</b> premium (currently free) is active until {}. Automation is now working for you.", plan.label, dtg_clean(until)), None).await?;
            return Ok(());
        }
        self.call("sendInvoice", &json!({"chat_id": chat_id, "title": format!("{} Premium", plan.label), "description": format!("{} days of premium: automatic production, military training and factory work.", plan.days), "payload": payload(plan.id, &account_id), "provider_token":"", "currency":"XTR", "prices":[{"label":format!("{} Premium", plan.label), "amount": plan.stars}]})).await?;
        Ok(())
    }
    async fn handle_pre_checkout(&self, q: &Value) -> Result<()> {
        let id = q.get("id").and_then(Value::as_str).unwrap_or_default();
        let user_id = q
            .pointer("/from/id")
            .and_then(Value::as_i64)
            .unwrap_or_default();
        let invoice_payload = q
            .get("invoice_payload")
            .and_then(Value::as_str)
            .unwrap_or_default();
        if let Some((plan_id, account_id)) = parse_payload(invoice_payload) {
            self.emit(
                "premium.checkout.validated",
                serde_json::Map::from_iter([
                    ("account_id".into(), json!(account_id)),
                    ("telegram_id".into(), json!(user_id)),
                    ("plan".into(), json!(plan_id)),
                ]),
            );
            self.call(
                "answerPreCheckoutQuery",
                &json!({"pre_checkout_query_id": id, "ok": true}),
            )
            .await?;
        } else {
            self.emit(
                "premium.checkout.failed",
                serde_json::Map::from_iter([
                    ("telegram_id".into(), json!(user_id)),
                    ("reason".into(), json!("invalid_payload")),
                ]),
            );
            self.call("answerPreCheckoutQuery", &json!({"pre_checkout_query_id": id, "ok": false, "error_message": "This purchase is no longer valid."})).await?;
        }
        Ok(())
    }
    async fn handle_successful_payment(&self, msg: &Value) -> Result<()> {
        let user_id = msg
            .pointer("/from/id")
            .and_then(Value::as_i64)
            .unwrap_or_default();
        let chat_id = msg
            .pointer("/chat/id")
            .and_then(Value::as_i64)
            .unwrap_or_default();
        let p = msg
            .get("successful_payment")
            .cloned()
            .unwrap_or(Value::Null);
        let invoice_payload = p
            .get("invoice_payload")
            .and_then(Value::as_str)
            .unwrap_or_default();
        let Some((plan_id, account_id)) = parse_payload(invoice_payload) else {
            self.emit(
                "premium.payment.invalid",
                serde_json::Map::from_iter([
                    ("telegram_id".into(), json!(user_id)),
                    ("method".into(), json!("stars")),
                ]),
            );
            tracing::error!(invoice_payload, "Successful payment with invalid payload");
            return Ok(());
        };
        let Some(plan) = plan(&plan_id) else {
            return Ok(());
        };
        self.emit(
            "premium.payment.success",
            serde_json::Map::from_iter([
                ("account_id".into(), json!(account_id)),
                ("telegram_id".into(), json!(user_id)),
                ("plan".into(), json!(plan_id)),
                ("method".into(), json!("stars")),
            ]),
        );
        let Some(until) = self.grant_premium(&account_id, plan.days).await? else {
            self.emit(
                "premium.grant.failed",
                serde_json::Map::from_iter([
                    ("account_id".into(), json!(account_id)),
                    ("telegram_id".into(), json!(user_id)),
                    ("plan".into(), json!(plan_id)),
                    ("method".into(), json!("stars")),
                    ("reason".into(), json!("db_update_failed")),
                ]),
            );
            self.send_message(chat_id, "⚠️ Payment received but your account could not be updated. Please contact support with your payment reference.", None).await?;
            return Ok(());
        };
        self.emit(
            "premium.granted",
            serde_json::Map::from_iter([
                ("account_id".into(), json!(account_id)),
                ("telegram_id".into(), json!(user_id)),
                ("plan".into(), json!(plan_id)),
                ("days".into(), json!(plan.days)),
                ("method".into(), json!("stars")),
            ]),
        );
        self.send_message(chat_id, &format!("✅ Thank you! Your <b>{}</b> premium is active until {} UTC. Automation is now working for you.", plan.label, dtg_clean(until)), None).await
    }
    async fn buy_with_ton(
        &self,
        cb_id: &str,
        user_id: i64,
        chat_id: i64,
        plan_id: &str,
    ) -> Result<()> {
        let Some(plan) = plan(plan_id) else {
            self.answer_callback(cb_id, Some("Unknown plan."), true)
                .await?;
            return Ok(());
        };
        if self.cfg.ton_wallet_address.is_empty() {
            self.answer_callback(cb_id, Some("TON payments are not available."), true)
                .await?;
            return Ok(());
        }
        let Some(account_id) = self.find_account_by_telegram_id(user_id).await? else {
            self.emit(
                "premium.checkout.failed",
                serde_json::Map::from_iter([
                    ("telegram_id".into(), json!(user_id)),
                    ("plan".into(), json!(plan_id)),
                    ("method".into(), json!("ton")),
                    ("reason".into(), json!("not_linked")),
                ]),
            );
            self.answer_callback(cb_id, None, false).await?;
            self.send_message(
                chat_id,
                "Please log in to the game first.",
                Some(self.login_markup()),
            )
            .await?;
            return Ok(());
        };
        self.answer_callback(cb_id, None, false).await?;
        let comment = format!("MNP-{:08x}", now_unix() ^ (user_id as u64));
        self.emit(
            "premium.checkout.started",
            serde_json::Map::from_iter([
                ("account_id".into(), json!(account_id)),
                ("telegram_id".into(), json!(user_id)),
                ("plan".into(), json!(plan_id)),
                ("method".into(), json!("ton")),
                ("reference".into(), json!(comment)),
            ]),
        );
        let nano = (plan.ton * 1_000_000_000.0).round() as i64;
        {
            self.ton_pending.lock().unwrap().insert(
                comment.clone(),
                PendingTon {
                    plan_id: plan.id.to_string(),
                    account_id: account_id.clone(),
                    chat_id,
                    user_id,
                    nano,
                    created: now_unix(),
                },
            );
        }
        let transfer_url = format!(
            "ton://transfer/{}?amount={}&text={}",
            self.cfg.ton_wallet_address,
            nano,
            urlencoding::encode(&comment)
        );
        let keyboard = json!({"inline_keyboard":[[{"text": format!("💎 Pay {} TON", trim_f64(plan.ton)), "url": transfer_url}], [{"text":"✅ I've paid — check now", "callback_data": format!("prem_toncheck_{comment}")}]]});
        self.send_message(chat_id, &format!("To activate <b>{}</b> premium, send exactly <b>{} TON</b> to:\n<code>{}</code>\n\nYou <b>must</b> include this comment so we can match your payment:\n<code>{}</code>\n\nUse the button below to pay from your wallet, then tap \"I've paid\". Verification can take a minute after the transaction is confirmed on-chain.", plan.label, trim_f64(plan.ton), self.cfg.ton_wallet_address, comment), Some(keyboard)).await
    }
    async fn fetch_ton_transactions(&self) -> Result<HashMap<String, i64>> {
        let mut req = self
            .http
            .get(format!("{}/transactions", self.cfg.toncenter_api_url))
            .query(&[
                ("account", self.cfg.ton_wallet_address.as_str()),
                ("limit", "100"),
                ("sort", "desc"),
            ]);
        if !self.cfg.ton_api_key.is_empty() {
            req = req.header("X-API-Key", &self.cfg.ton_api_key);
        }
        let data: Value = req.send().await?.json().await?;
        Ok(parse_ton_transactions(&data))
    }
    async fn settle_ton_payments(&self) -> Result<()> {
        if self.cfg.ton_wallet_address.is_empty() {
            return Ok(());
        }
        let pending: Vec<(String, PendingTon)> = {
            let mut map = self.ton_pending.lock().unwrap();
            let now = now_unix();
            map.retain(|_, p| now.saturating_sub(p.created) <= 3600);
            if map.is_empty() {
                return Ok(());
            }
            map.iter().map(|(k, v)| (k.clone(), v.clone())).collect()
        };
        let received = match self.fetch_ton_transactions().await {
            Ok(v) => v,
            Err(e) => {
                self.emit(
                    "ton.verification.failed",
                    serde_json::Map::from_iter([("error_type".into(), json!(e.to_string()))]),
                );
                tracing::warn!(error=%e, "TON verification failed");
                return Ok(());
            }
        };
        for (comment, payment) in pending {
            let Some(value) = received.get(&comment).copied() else {
                continue;
            };
            if value < payment.nano {
                continue;
            }
            let Some(plan) = plan(&payment.plan_id) else {
                continue;
            };
            self.emit(
                "premium.payment.success",
                serde_json::Map::from_iter([
                    ("account_id".into(), json!(payment.account_id)),
                    ("telegram_id".into(), json!(payment.user_id)),
                    ("plan".into(), json!(plan.id)),
                    ("method".into(), json!("ton")),
                    ("reference".into(), json!(comment)),
                ]),
            );
            let Some(until) = self.grant_premium(&payment.account_id, plan.days).await? else {
                self.emit(
                    "premium.grant.failed",
                    serde_json::Map::from_iter([
                        ("account_id".into(), json!(payment.account_id)),
                        ("telegram_id".into(), json!(payment.user_id)),
                        ("plan".into(), json!(plan.id)),
                        ("method".into(), json!("ton")),
                        ("reason".into(), json!("db_update_failed")),
                    ]),
                );
                continue;
            };
            {
                self.ton_pending.lock().unwrap().remove(&comment);
            }
            self.emit(
                "premium.granted",
                serde_json::Map::from_iter([
                    ("account_id".into(), json!(payment.account_id)),
                    ("telegram_id".into(), json!(payment.user_id)),
                    ("plan".into(), json!(plan.id)),
                    ("days".into(), json!(plan.days)),
                    ("method".into(), json!("ton")),
                ]),
            );
            let _ = self.send_message(payment.chat_id, &format!("✅ TON payment received! Your <b>{}</b> premium is active until {}. Automation is now working for you.", plan.label, dtg_clean(until)), None).await;
        }
        Ok(())
    }
    async fn check_ton_now(
        &self,
        cb_id: &str,
        chat_id: i64,
        user_id: i64,
        comment: &str,
    ) -> Result<()> {
        self.emit(
            "ton.check.requested",
            serde_json::Map::from_iter([
                ("telegram_id".into(), json!(user_id)),
                ("reference".into(), json!(comment)),
            ]),
        );
        let exists = { self.ton_pending.lock().unwrap().contains_key(comment) };
        if !exists {
            self.answer_callback(
                cb_id,
                Some("This payment was already processed or has expired."),
                true,
            )
            .await?;
            return Ok(());
        }
        self.answer_callback(cb_id, Some("Checking the TON blockchain…"), false)
            .await?;
        self.settle_ton_payments().await?;
        let still_pending = { self.ton_pending.lock().unwrap().contains_key(comment) };
        if still_pending {
            self.send_message(chat_id, "We couldn't find your payment yet. If you just sent it, wait for on-chain confirmation and tap the button again.", None).await?;
        }
        Ok(())
    }
    async fn handle_update(&self, update: &Value) -> Result<()> {
        if let Some(q) = update.get("pre_checkout_query") {
            return self.handle_pre_checkout(q).await;
        }
        if let Some(q) = update.get("callback_query") {
            return self.handle_callback(q).await;
        }
        if let Some(msg) = update.get("message") {
            if msg.get("successful_payment").is_some() {
                return self.handle_successful_payment(msg).await;
            }
            let chat_id = msg
                .pointer("/chat/id")
                .and_then(Value::as_i64)
                .unwrap_or_default();
            let user_id = msg
                .pointer("/from/id")
                .and_then(Value::as_i64)
                .unwrap_or_default();
            let text = msg.get("text").and_then(Value::as_str).unwrap_or_default();
            if let Some((command, arg)) = parse_command(text) {
                match command {
                    "start" => self.handle_start(chat_id, user_id, arg).await?,
                    "login" => self.handle_login(chat_id, user_id).await?,
                    "premium" => self.handle_premium(chat_id, user_id).await?,
                    "set_cmd" => self.handle_set_cmd(chat_id, user_id).await?,
                    _ => {}
                }
            }
        }
        Ok(())
    }
    async fn log_error(&self, context: &str, err: &anyhow::Error) {
        if self.cfg.log_group_id == 0 {
            return;
        }
        let mut text = format!(
            "🚨 <b>Bot Error</b>\n\n<b>Context:</b> {}\n<b>Message:</b> <code>{}</code>",
            html_escape(context),
            html_escape(&err.to_string())
        );
        truncate_with_ellipsis(&mut text, 3900);
        let mut body =
            json!({"chat_id": self.cfg.log_group_id, "text": text, "parse_mode": "HTML"});
        if self.cfg.thread_id != 0 {
            body["message_thread_id"] = json!(self.cfg.thread_id);
        }
        let _ = self.call("sendMessage", &body).await;
    }

    async fn run(self: Arc<Self>) -> Result<()> {
        self.emit("app.started", serde_json::Map::new());
        let _ = self.apply_profile(None).await;
        let mut offset: i64 = 0;
        let mut ton_tick = tokio::time::interval(Duration::from_secs(60));
        ton_tick.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
        let mut first = true;
        loop {
            tokio::select! {
                _ = tokio::signal::ctrl_c() => { tracing::info!("shutdown"); break; }
                _ = ton_tick.tick() => {
                    if !self.cfg.ton_wallet_address.is_empty() {
                        if first { first = false; } else if let Err(e) = self.settle_ton_payments().await { tracing::warn!(error=%e, "ton settle failed"); self.log_error("settle_ton_payments", &e).await; }
                    }
                }
                updates = async {
                    let body = json!({"offset": offset, "timeout": 25, "allowed_updates": ["message","callback_query","pre_checkout_query"]});
                    self.call("getUpdates", &body).await
                } => {
                    match updates {
                        Ok(v) => {
                            if let Some(arr) = v.get("result").and_then(Value::as_array) {
                                for u in arr {
                                    if let Some(id) = u.get("update_id").and_then(Value::as_i64) { offset = id + 1; }
                                    if let Err(e) = self.handle_update(u).await {
                                        tracing::error!(error=%e, "update handler error");
                                        self.emit("app.error", serde_json::Map::from_iter([("error_type".into(), json!(e.to_string()))]));
                                        self.log_error("handle_update", &e).await;
                                    }
                                }
                            }
                        }
                        Err(e) => { tracing::warn!(error=%e, "getUpdates failed"); tokio::time::sleep(Duration::from_secs(2)).await; }
                    }
                }
            }
        }
        Ok(())
    }
}

fn html_escape(s: &str) -> String {
    s.replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
}

#[tokio::main]
async fn main() -> Result<()> {
    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::from_default_env().add_directive("info".parse()?),
        )
        .init();
    let cfg = Config::from_env()?;
    let bot = Bot::new(cfg).await?;
    tracing::info!("### PTB-PSYOPS (Auth + Premium Purchases) RUNNING (Rust) ###");
    bot.run().await
}

#[cfg(test)]
mod tests {
    use super::*;
    use chrono::TimeZone;
    use std::io::{BufRead, Read, Write};
    use std::net::TcpListener;

    // ---- unit: parsing and formatting helpers ----

    #[test]
    fn parses_admin_ids() {
        assert_eq!(parse_admin_ids("[1, 2,3]"), vec![1, 2, 3]);
        assert_eq!(parse_admin_ids(" 42 "), vec![42]);
        // Brackets, blanks, invalid entries and negatives are tolerated.
        assert_eq!(parse_admin_ids("[10,,abc,-5]"), vec![10, -5]);
        assert_eq!(parse_admin_ids("[ 4 ]"), vec![4]);
        assert_eq!(parse_admin_ids("1,,2"), vec![1, 2]);
        assert_eq!(parse_admin_ids("abc,3"), vec![3]);
        assert_eq!(parse_admin_ids(""), Vec::<i64>::new());
        assert_eq!(parse_admin_ids("[]"), Vec::<i64>::new());
    }

    #[test]
    fn parses_payloads() {
        assert_eq!(
            parse_payload("premium:monthly:abc"),
            Some(("monthly".into(), "abc".into()))
        );
        assert_eq!(parse_payload("premium:nope:abc"), None);
        assert_eq!(parse_payload("not-a-payload"), None);
        assert_eq!(parse_payload("premium:monthly"), None);
        assert_eq!(parse_payload("premium:starter:a:b"), None);
        assert_eq!(
            parse_payload("premium:starter:"),
            Some(("starter".into(), "".into()))
        );
    }

    #[test]
    fn payload_roundtrip_all_plans() {
        for p in PLANS {
            let built = payload(p.id, "acc_123");
            assert_eq!(
                parse_payload(&built),
                Some((p.id.to_string(), "acc_123".to_string()))
            );
        }
    }

    #[test]
    fn parses_commands_with_mentions_and_args() {
        assert_eq!(parse_command("/premium"), Some(("premium", None)));
        assert_eq!(
            parse_command("/start@PsyOpsBot login"),
            Some(("start", Some("login")))
        );
        assert_eq!(parse_command("/start   "), Some(("start", None)));
        assert_eq!(parse_command("/start"), Some(("start", None)));
        assert_eq!(
            parse_command("/start   premium  "),
            Some(("start", Some("premium")))
        );
        assert_eq!(
            parse_command("/premium@psyops_bot monthly"),
            Some(("premium", Some("monthly")))
        );
        assert_eq!(parse_command("hello"), None);
        assert_eq!(parse_command(""), None);
        assert_eq!(parse_command("/"), Some(("", None)));
    }

    #[test]
    fn looks_up_plans() {
        assert_eq!(plan("monthly").unwrap().days, 30);
        assert!(plan("unknown").is_none());
    }

    #[test]
    fn routes_callback_data() {
        assert_eq!(
            callback_action("prem_stars_monthly"),
            CallbackAction::BuyStars("monthly")
        );
        assert_eq!(
            callback_action("prem_ton_starter"),
            CallbackAction::BuyTon("starter")
        );
        assert_eq!(
            callback_action("prem_ton_check_MNP-1"),
            CallbackAction::CheckTon("MNP-1")
        );
        assert_eq!(
            callback_action("prem_toncheck_MNP-2"),
            CallbackAction::CheckTon("MNP-2")
        );
        assert_eq!(callback_action("something-else"), CallbackAction::Ignore);
        assert_eq!(callback_action(""), CallbackAction::Ignore);
    }

    #[test]
    fn parses_ton_transactions() {
        let data = json!({"transactions": [
            {"in_msg": {"message_content": {"decoded": {"comment": "MNP-1"}}, "value": "500000000"}},
            {"in_msg": {"message_content": {"decoded": {"comment": "MNP-1"}}, "value": "900000000"}},
            {"in_msg": {"message_content": {"decoded": {"comment": "MNP-2"}}, "value": 150}},
            {"in_msg": {"value": "1"}},
            {"in_msg": {"message_content": {"decoded": {"comment": "MNP-3"}}}}
        ]});
        let parsed = parse_ton_transactions(&data);
        assert_eq!(parsed.len(), 3);
        // Keep the largest payment seen for a comment, not the last one.
        assert_eq!(parsed["MNP-1"], 900_000_000);
        assert_eq!(parsed["MNP-2"], 150);
        assert_eq!(parsed["MNP-3"], 0);
        assert!(parse_ton_transactions(&json!({})).is_empty());
    }

    #[test]
    fn db_ssl_follows_the_url_and_the_override() {
        assert!(!db_needs_ssl_with("postgres://u:p@h/db", false));
        assert!(db_needs_ssl_with(
            "postgres://u:p@h/db?sslmode=require",
            false
        ));
        assert!(db_needs_ssl_with(
            "postgres://u:p@h/db?SSLMODE=VERIFY-FULL",
            false
        ));
        assert!(db_needs_ssl_with(
            "postgres://u:p@h/db?sslmode=prefer",
            false
        ));
        assert!(db_needs_ssl_with("postgres://u:p@h/db", true));
        for url in [
            "postgres://u:p@h/db?sslmode=require",
            "postgres://u:p@h/db?sslmode=verify-ca",
            "postgres://u:p@h/db?sslmode=verify-full",
            "postgres://u:p@h/db?sslmode=prefer",
            "postgres://u:p@h/db?SSLMODE=REQUIRE",
        ] {
            assert!(db_needs_ssl_with(url, false), "{url}");
        }
        assert!(!db_needs_ssl_with(
            "postgres://u:p@h/db?sslmode=disable",
            false
        ));
    }

    #[test]
    fn starter_bundle_is_cheapest() {
        let starter = plan("starter").unwrap();
        assert_eq!(starter.days, 7);
        assert!(
            PLANS
                .iter()
                .all(|p| p.id == "starter" || starter.stars < p.stars)
        );
        assert!(plan("nope").is_none());
    }

    #[test]
    fn formats_dtg() {
        let dt = Utc.with_ymd_and_hms(2026, 11, 12, 13, 44, 0).unwrap();
        assert_eq!(dtg_clean(dt), "12 NOV 2026, 13:44");
        let dt = Utc.with_ymd_and_hms(2025, 1, 2, 3, 4, 0).unwrap();
        assert_eq!(dtg_clean(dt), "02 JAN 2025, 03:04");
        let dt = Utc.with_ymd_and_hms(2026, 1, 2, 3, 4, 0).unwrap();
        assert_eq!(dtg_clean(dt), "02 JAN 2026, 03:04");
    }

    #[test]
    fn trim_f64_drops_trailing_zeroes() {
        assert_eq!(trim_f64(1.5), "1.5");
        assert_eq!(trim_f64(7.0), "7");
        assert_eq!(trim_f64(0.5), "0.5");
        assert_eq!(trim_f64(0.0), "0");
        assert_eq!(trim_f64(-1.25), "-1.25");
        assert_eq!(trim_f64(10.0), "10");
        assert_eq!(trim_f64(1.25), "1.25");
        assert_eq!(trim_f64(-2.5), "-2.5");
    }

    #[test]
    fn html_escape_escapes_markup_characters() {
        assert_eq!(html_escape("<b>&</b>"), "&lt;b&gt;&amp;&lt;/b&gt;");
        assert_eq!(html_escape("a & b <c>"), "a &amp; b &lt;c&gt;");
        assert_eq!(html_escape("plain"), "plain");
    }

    #[test]
    fn truncates_long_text_on_a_char_boundary() {
        let mut text = "a".repeat(10);
        truncate_with_ellipsis(&mut text, 4);
        assert_eq!(text, "aaaa…");

        // Byte 5 falls inside the 4-byte emoji; truncation must back off to 4.
        let mut text = "aaaa😀".to_string();
        truncate_with_ellipsis(&mut text, 5);
        assert_eq!(text, "aaaa…");

        // Short text and exactly-max text are untouched.
        let mut short = "short".to_string();
        truncate_with_ellipsis(&mut short, 3900);
        assert_eq!(short, "short");
        let mut exact = "abcd".to_string();
        truncate_with_ellipsis(&mut exact, 4);
        assert_eq!(exact, "abcd");
    }

    // ---- unit: keyboard markup ----

    #[test]
    fn login_markup_points_at_the_callback() {
        let markup = login_markup("https://game.example");
        assert_eq!(
            markup["inline_keyboard"][0][0]["login_url"]["url"],
            "https://game.example/auth/callback/telegram"
        );
    }

    #[test]
    fn plans_markup_lists_every_plan() {
        let markup = plans_markup(true, "");
        let rows = markup["inline_keyboard"].as_array().unwrap();
        assert_eq!(rows.len(), PLANS.len());
        assert_eq!(rows[0][0]["callback_data"], "prem_stars_starter");
        assert!(rows[0][0]["text"].as_str().unwrap().contains("free (mock)"));
        // No TON wallet configured -> only the Stars button.
        assert_eq!(rows[0].as_array().unwrap().len(), 1);
    }

    #[test]
    fn plans_markup_adds_ton_buttons_when_configured() {
        let markup = plans_markup(false, "wallet");
        let rows = markup["inline_keyboard"].as_array().unwrap();
        assert_eq!(rows[0][0]["text"], "Starter Bundle · ⭐ 150");
        assert_eq!(rows[0][1]["callback_data"], "prem_ton_starter");
        assert_eq!(rows[0][1]["text"], "💎 0.5 TON");
    }

    // ---- e2e: Telegram API over HTTP against a local mock server ----

    struct CapturedRequest {
        request_line: String,
        body: String,
    }

    /// Minimal one-shot HTTP server: accepts one request, records it and
    /// answers with `response`. Keeps the tests dependency-free.
    fn mock_telegram(response: &'static str) -> (String, std::thread::JoinHandle<CapturedRequest>) {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let addr = listener.local_addr().unwrap();
        let handle = std::thread::spawn(move || {
            let (mut stream, _) = listener.accept().unwrap();
            stream
                .set_read_timeout(Some(Duration::from_secs(10)))
                .unwrap();
            let mut reader = std::io::BufReader::new(stream.try_clone().unwrap());
            let mut request_line = String::new();
            reader.read_line(&mut request_line).unwrap();
            let mut content_length = 0;
            loop {
                let mut header = String::new();
                reader.read_line(&mut header).unwrap();
                if header.trim().is_empty() {
                    break;
                }
                if let Some((name, value)) = header.split_once(':')
                    && name.eq_ignore_ascii_case("content-length")
                {
                    content_length = value.trim().parse().unwrap();
                }
            }
            let mut body = vec![0u8; content_length];
            reader.read_exact(&mut body).unwrap();
            write!(
                stream,
                "HTTP/1.1 200 OK\r\ncontent-type: application/json\r\ncontent-length: {}\r\nconnection: close\r\n\r\n{}",
                response.len(),
                response
            )
            .unwrap();
            CapturedRequest {
                request_line: request_line.trim_end().to_string(),
                body: String::from_utf8(body).unwrap(),
            }
        });
        (format!("http://{addr}/botTEST"), handle)
    }

    #[tokio::test]
    async fn posts_to_the_telegram_api_and_parses_the_response() {
        let (api, server) = mock_telegram(r#"{"ok":true,"result":{"message_id":7}}"#);
        let http = reqwest::Client::new();
        let value = call_api(
            &http,
            &api,
            "sendMessage",
            &json!({"chat_id": 1, "text": "hi"}),
        )
        .await
        .unwrap();
        assert_eq!(value["result"]["message_id"], 7);

        let request = server.join().unwrap();
        assert_eq!(request.request_line, "POST /botTEST/sendMessage HTTP/1.1");
        let body: Value = serde_json::from_str(&request.body).unwrap();
        assert_eq!(body["chat_id"], 1);
        assert_eq!(body["text"], "hi");
    }

    #[tokio::test]
    async fn surfaces_api_level_failures_too() {
        let (api, server) = mock_telegram(r#"{"ok":false,"description":"Unauthorized"}"#);
        let http = reqwest::Client::new();
        let value = call_api(&http, &api, "getMe", &json!({})).await.unwrap();
        assert_eq!(value["ok"], false);
        assert_eq!(value["description"], "Unauthorized");
        server.join().unwrap();
    }
}
