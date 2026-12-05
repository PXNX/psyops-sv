# PTB-PSYOPS: Auth & Premium Purchase Bot (Rust)

Lives in the psyops-sv repository under `bot/`. It is a long-polling Telegram bot
(Rust, direct Bot API calls via `reqwest`) that handles account linking and premium
purchases for psyops-sv.

It talks directly to psyops-sv's Postgres database (`account` / `user_profiles` tables) — it does
not own its own schema.

## Funktionen

- **`/start login` / `/login`** — schickt einen nativen Telegram-Login-Button (`LoginUrl`), der den Nutzer direkt
  über `psyops-sv`s `/auth/callback/telegram`-Endpoint einloggt.
- **`/start premium` / `/premium`** — kauft/verlängert die Premium-Mitgliedschaft (`starter` 7 Tage, `monthly` 30 Tage, `semiannual` 180 Tage).
  Solange `MOCK_STARS_PAYMENTS=true` (Default) ist, wird Premium kostenlos gewährt. Bei `false` wird
  über **Telegram Stars** (native Invoice) oder, falls `TON_WALLET_ADDRESS` gesetzt ist, über **TON**
  (On-Chain-Überweisung, verifiziert per toncenter-API) abgerechnet.
- Prüft vor jedem Kauf, ob der Telegram-Account bereits über `/login` mit einem psyops-sv-Account verknüpft ist.
- **`/set_cmd`** (nur Admins / Game-Admins) — setzt Bot-Commands, Bot-Namen und Profilbild.

## Layout

| Path                         | What                                                                 |
| ---------------------------- | -------------------------------------------------------------------- |
| `psyops-bot-rs/`             | Rust bot source (tokio + reqwest + tokio-postgres).                 |
| `res/profile.png`            | Bot profile photo used by `/set_cmd`.                                |
| `Dockerfile`, `compose.yaml` | Local container build (multi-stage Rust build).                      |
| `ptb-psyops.container`       | Quadlet unit for the deployment host (builds/runs the Rust binary).  |

## Run locally

```sh
cp .env.example .env   # fill in TELEGRAM, GAME_DATABASE_URL, APP_URL
cd psyops-bot-rs
cargo run
```

Run tests:

```sh
cargo test --manifest-path bot/psyops-bot-rs/Cargo.toml
```

## Deployment

Deployed as a quadlet container on the deployment host, same as the other in-repo bots:

```sh
# on the host, from a checkout of this repository
cp ptb-psyops.container ~/.config/containers/systemd/

# .env at bot/.env next to this README (see .env.example). The bot needs the
# same Postgres database the app uses and the same bot token the app's
# TELEGRAM_BOT_TOKEN uses (BotFather /setdomain must point to APP_URL).

systemctl --user daemon-reload
systemctl --user start ptb-psyops
systemctl --user status ptb-psyops
journalctl --user -u ptb-psyops -f
```

The unit uses `rust:1-slim`, builds the release binary from the mounted checkout, and runs it.
No custom image has to be published.

**Wichtig:** Für `/login` muss dieser Bot mit demselben Bot-Token laufen, das psyops-sv als
`TELEGRAM_BOT_TOKEN` verwendet — Telegram prüft die über BotFather (`/setdomain`) hinterlegte
Domain gegen `APP_URL`.

## Konfiguration

| Variable              | Beschreibung                                                                          |
| --------------------- | ------------------------------------------------------------------------------------- |
| `TELEGRAM`            | Telegram Bot Token (identical with psyops-sv's `TELEGRAM_BOT_TOKEN`)                  |
| `GAME_DATABASE_URL`   | Postgres-Verbindungs-URL (dieselbe DB wie psyops-sv); fallback: `DATABASE_URL`       |
| `APP_URL`             | Öffentliche Basis-URL von psyops-sv, für den `/login`-Button                          |
| `MOCK_STARS_PAYMENTS` | `true` (Default) = Premium kostenlos gewähren, `false` = echt via Stars/TON abrechnen |
| `TON_WALLET_ADDRESS`  | Optional: Wallet für TON-Zahlungen; leer = nur Telegram Stars                         |
| `TONCENTER_API_URL`   | Optional: toncenter-kompatible API zum Verifizieren von TON-Zahlungen                 |
| `TON_API_KEY`         | Optional: API-Key für toncenter                                                       |
| `LOG_GROUP_ID`        | Optional: Telegram-Gruppe für Fehler-Reports                                          |
| `THREAD_ID`           | Optional: Thema/Topic in der Fehler-Report-Gruppe                                     |
| `TELEMETRY_ENDPOINT`  | Optional: HTTP-Endpunkt, an den jede Telemetrie-Veranstaltung als JSON gesendet wird  |
| `ADMINS`              | Admin-Telegram-IDs für `/set_cmd` (kommagetrennt oder `[1,2]`)                       |
| `BOT_DISPLAY_NAME`    | Anzeigename für `/set_cmd` (Default: `PsyOps Support`)                                |
| `PROFILE_PHOTO`       | Pfad zum Profilbild für `/set_cmd`                                                    |
| `RUST_LOG`            | Log-Level (`info` empfohlen)                                                          |

## Telemetry

Der Bot schreibt strukturierte JSON-Ereignisse (`source: "telegram_bot"`, `service.name: "psyops-sv-telegram-bot"`) in die Logs.
Mit `TELEMETRY_ENDPOINT` wird zusätzlich per HTTP-POST gesendet (best effort). Ereignisnamen/Attribute sind an die Web-App-Telemetrie angelehnt.
Keine E-Mails, Usernames oder Zahlungsdaten werden exportiert.

Die Premium-Pläne in `psyops-bot-rs/src/main.rs` spiegeln `PREMIUM_PLANS` in
`src/lib/config/features/premium.config.ts`; die Gewährungslogik spiegelt `grantPremium` in
`src/lib/server/service/premium.ts` (verbleibende Premium-Zeit stapelt sich). Bei Planänderungen synchron halten.
