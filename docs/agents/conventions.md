# Conventions

Repo-wide rules live in [`AGENTS.md`](../../AGENTS.md). This file explains the
how and why for the ones that bite most often.

## Svelte 5 runes

- `let { data } = $props();` for inputs, `$state` for local mutable state,
  `$derived` / `$derived.by` for computed values, `$effect` only for side effects.
- Destructuring `$props()` is fine, but a plain `const x = data.foo` captures the
  initial value only. If it should update, use `$derived`.
- New components use runes; the compiler runs in runes mode for this repo.

## Styling

- Tailwind v4 with semantic tokens from `src/app.css`: `text-fg`, `text-fg-muted`,
  `bg-surface-1..4`, `border-line/15`, `text-primary-fg`, `bg-primary/12`,
  `text-positive-fg`, `text-warning`, `text-red-300`, `text-friendly-fg`, ...
  Prefer tokens over raw Tailwind colours so theming keeps working.
- Shared building blocks live in `src/lib/component/ui/` (Button, Badge,
  SearchSelect, ...) and `src/lib/component/` (SectionCard, PageContainer, ...).
  Reuse them instead of re-implementing.
- Keep animations subtle and purposeful: `animate-rise-in`, `animate-pop-in`,
  `animate-stamp`, `press-spring`, `soft-lift`, `panel-interactive` already exist.

## Icons

- Import Fluent icons as `~icons/fluent/<name>`. A name that does not exist in
  `@iconify-json/fluent` passes dev but fails the production build - check the
  icon set (e.g. `node -e` over `node_modules/@iconify-json/fluent/icons.json`)
  when adding one.
- unplugin-icons also serves mdi, game-icons, logos and fluent-emoji.

## IDs in forms

Never ask a player to type a state or region ID into a free-text or number
field. Use `SearchSelect`, which shows the name followed by `(#id)` (e.g.
`Lower Austria (#4)`). This applies to new forms and when replacing existing
numeric inputs.

## Prerendered pages

Everything under `(legal)/` is prerendered (`prerender = true` in its layout).
Any relative or non-http(s) `href` there turns into a build-time 404 and fails
the build, so normalize external URLs to absolute ones before rendering them.

## Formatting and code style

- Run `bun --smol fmt <changed files>` before committing; the
  repo uses tabs and a wide print width (`bunfig.toml`).
- Comments explain intent (why), not mechanics (what) - many files open with a
  short paragraph describing the system.
- Types over `any`; share interfaces from the module that owns the concept.

## Repository etiquette

- Commit when a task is finished. Do not push on your own: a push to `main`
  deploys the web app. Push only when the user explicitly asks.
- The repo is public: never commit host names, credentials, `.env` files or
  private infrastructure details.
- Changelog entries are grouped by UTC day (`## [YYYY-MM-DD]`) with `### Added`
  and `### Fixed` sections; no SemVer or build-numbered release sections.
