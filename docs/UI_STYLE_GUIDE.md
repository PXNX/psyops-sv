# UI Style Guide — Field Ledger

One visual language for every PsyOps screen: a **dark tactical field ledger** with warm serif mastheads, flat steel panels, signal-colour accents and **printed paper documents** for things that model real paperwork (newspapers, bills, ballots, certificates, dossiers, passports, field manuals).

- **Console surfaces** (`panel`, `panel-muted`) are for working screens, dashboards, lists, forms and instruments.
- **Paper sheets** (`.paper`) are for documents: a state dossier cover, a newspaper front page, a bill, a certificate, a service record. Paper is not a card colour; it is a different substrate that redefines the text/line tokens inside it so ordinary markup prints as ink.
- Tokens live in `src/app.css`. Shared primitives live in `src/lib/component/ui/` and `src/lib/component/`.

The old “night-blue glass” note described a retired look. Use the tokens and patterns below, not hard-coded hex colours.

---

## Shell and navigation

The dock shell (`src/routes/(authenticated)/(dock)/+layout.svelte`) is the only place that owns global navigation:

| Viewport     | Navigation                                                                                           |
| ------------ | ---------------------------------------------------------------------------------------------------- |
| `< 768px`    | Top menu button + bottom bar (Overview, Map, Posts, Forces, Production, More)                        |
| `768–1279px` | Compact icon rail (72px) with tooltips                                                               |
| `≥ 1280px`   | Expanded grouped sidebar (208px): Command, Forces, Economy, State, Press & reference, Account, Staff |

- Every destination is defined once in `src/lib/config/sections.ts` (`APP_NAV_GROUPS`, `APP_SECTIONS`, `APP_STAFF_NAV`). The sidebar, phone sheet, command palette and dashboard directory read from it. Do not add a second hand-rolled navigation list to a page.
- The phone bottom bar has five primary destinations plus **More**. More opens the full grouped sheet with a search entry that opens the command palette.
- **Search**: `⌘K` / `Ctrl+K` opens the grouped command palette. The desktop top bar has a visible Search button; the phone sheet has a search row.
- The top bar carries the brand, the current destination breadcrumb (`PSYOPS / FORCES`), the live UTC clock (DTG), career chip, Aide-de-Camp and Inbox.
- The footer status bar (tablet and desktop) carries the live link, online stack, AO and the world wire.
- Staff destinations (Moderation, Admin) appear automatically for moderator/admin accounts.
- A page must never render its own `<main>` or global top bar; the shell owns `<main>`, the header and the footer. On special full-height pages (map, chat, chronicle, battle console), integrate with the shell’s main scroll area rather than fighting it.

---

## Page structure

Every standard page uses `PageContainer` + `PageHeader`:

```svelte
<PageContainer maxWidth="6xl">
	<PageHeader
		title="All States"
		subtitle="42 states available"
		kicker="State almanac"
		backHref="/state/1"
		backLabel="State"
	>
		{#snippet actions()}
			<Button variant="secondary" href="/fallen">Memorial</Button>
		{/snippet}
	</PageHeader>
	…
</PageContainer>
```

| Page type                       | `maxWidth`  |
| ------------------------------- | ----------- |
| Lists, grids, dashboards        | `6xl`/`7xl` |
| Entity detail pages             | `5xl`       |
| Single-column content, settings | `4xl`       |
| Create/edit forms               | `3xl`       |

- Put the primary action in the page header’s `actions` snippet (one primary action per screen; secondary actions beside it). Wrap actions on narrow screens.
- A page should have **one `h1`**. `PageHeader` renders it and sets `<title>… · PsyOps</title>`; pages without `PageHeader` (fullscreen editors, special shells, documents) must render their own `h1` and `<title>`.
- `PageHeader` provides a compact masthead: optional kicker, icon tile, serif title, subtitle, actions slot, presence stack and a drawn rule. Use `kicker` for the section/domain label and `subtitle` for one factual sentence, not marketing copy.
- Entity detail pages (state, company, user, party, bloc, battle, war, region, factory) may use a paper/dossier hero instead of the default masthead, but keep spacing, action placement and typography consistent with the rest of the app.
- Organize content in a predictable scan order:
  1. masthead/hero and primary actions;
  2. status/summary strip (key figures, tabs, filters);
  3. primary workspace — main column plus a side rail on `lg` where a secondary rail helps;
  4. secondary lists, history, references and directories.
- Avoid long single-column stacks of full-width panels on desktop. Use responsive grids (`grid gap-4 md:grid-cols-2 xl:grid-cols-3`) and side rails (`grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]`) where content allows, while keeping DOM order readable on phones.
- Do not add explainer boxes (“How it works”, “About…”). Say a rule in a few words where it bites (disabled reason, validation message). Full explanations belong in `/docs` or the glossary.

---

## Colour and tokens

Use semantic tokens from `src/app.css`; both dark and light themes are supported. Never hard-code hex colours in new markup. Raw `red-*` is allowed for destructive/hostile signal tones; illustration/paper hexes inside existing art are fine.

| Role             | Token / class                                                        |
| ---------------- | -------------------------------------------------------------------- |
| Primary text     | `text-fg`                                                            |
| Strong/body text | `text-fg-body`, `text-fg-soft`                                       |
| Secondary/muted  | `text-fg-dim`, `text-fg-muted`, `text-fg-faint`                      |
| Page title       | `text-heading` (warm cream in dark, ink in light)                    |
| Body             | `text-sm text-fg-soft` / `text-fg-body`                              |
| Rule / border    | `border-line/15` (`/10` subtle, `/20` controls, `/35` hover)         |
| Inset surface    | `bg-surface-2`, `panel-muted`                                        |
| Card surface     | `panel` (`bg-surface-4` + hairline border)                           |
| Interactive card | `panel-interactive` (hover line + press spring)                      |
| Signal accent    | `text-primary-fg`, `bg-primary`, `border-primary/35`                 |
| Positive / money | `text-positive`, `text-positive-fg`                                  |
| Friendly / info  | `text-friendly`, `text-friendly-fg`                                  |
| Politics         | `text-politics`, `text-politics-fg`                                  |
| Hostile / danger | `text-red-400`, `text-red-300`, `bg-red-600/10`, `border-red-500/30` |

- Use the semantic signal tokens (`positive`, `friendly`, `politics`, `hostile`) rather than raw blue/green/purple/amber/slate Tailwind hues.
- Inside `.paper`, the same classes print as ink on cream automatically (`--color-fg`, `--color-line`, surfaces and accents are remapped). Do not override paper text with fixed light colours.
- Minimal tinted callouts use a low-opacity background, a matching border and a signal text tone, e.g. `bg-positive-bg/18 border border-positive/30 text-positive-fg rounded-sm p-4`.
- User-chosen state/party/bloc colours via inline `style` are exempt.

---

## Surface and shape

- `rounded-sm` for panels, cards, buttons, inputs, chips, stat cells, alerts and modals.
- `rounded-full` only for avatars, status dots, progress tracks/fills and circular icon buttons.
- No `rounded-lg` / `rounded-xl` / `rounded-2xl` in new page markup; no ad-hoc glow halos or `hover:scale-*`.
- Shadows are restrained: `panel` uses the existing flat console edge; `soft-lift` is available for clickable cards.
- `panel-muted` is the inner surface; never nest `panel` inside `panel`.

| Need                    | Class / component                              |
| ----------------------- | ---------------------------------------------- |
| Content section         | `panel rounded-sm p-4 sm:p-5` or `SectionCard` |
| Clickable card / row    | `panel-interactive rounded-sm p-4`             |
| Inset block / stat cell | `panel-muted rounded-sm p-3`                   |
| Empty state             | `EmptyState`                                   |
| Document sheet          | `paper` (plus deliberate print layout)         |

---

## Typography

| Element         | Classes                                                                 |
| --------------- | ----------------------------------------------------------------------- |
| Page title      | `PageHeader` (`font-serif text-3xl sm:text-4xl font-bold text-heading`) |
| Section heading | `section-title` or `h2` with `font-semibold text-fg`                    |
| Card title      | `font-semibold text-fg`, hover `group-hover:text-primary-hover`         |
| Stat label      | `text-[10px] text-fg-muted uppercase tracking-wide`                     |
| Stat value      | `data text-lg`–`text-2xl font-bold text-fg`                             |
| Body            | `text-sm text-fg-soft`                                                  |
| Metadata        | `text-xs text-fg-muted`                                                 |
| Eyebrow/kicker  | `font-mono text-[10px] uppercase tracking-[0.2em] text-fg-faint`        |

`data` / `font-mono` is for numbers that tick, IDs, coordinates, prices and ledger figures — not for ordinary labels or headings. Serif titles are for page mastheads and paper documents; UI headings stay sans.

---

## Controls

- Buttons: `<Button>` / `<IconButton>` from `#lib/component/ui` (or `buttonClass` only when a component cannot be used). One `primary` per screen; `secondary`/`subtle` for the rest; `soft-*` for tinted secondary actions; `danger`/`soft-red` for destructive. A link that looks like a button is `<Button href=…>`.
- Raw `btn` plus hand-picked colours is legacy; replace it with `Button` when touching a page, except dense specialty toolbars (e.g. Chronicle controls) where consistent `btn btn-*` sizing is acceptable.
- Inputs / selects / textareas: `field-control` (`rounded-sm px-3 py-2.5 w-full`), labels `field-label`, hints `field-hint`, errors `field-error`.
- Status chips: `<Badge tone=… size=…>`; tones are `neutral`, `purple`, `blue`, `green`, `amber`, `orange`, `red`, `cyan`, `pink`.
- State/region IDs are always chosen with `SearchSelect` showing `Name (#id)`. Never ask for an ID in a free-text or number field.
- Every cost must be shown in full before an action commits, using `ResourceRequirements`.
- Long-running work shows visible progress: percentage/bar with `aria-valuenow` and ETA where one exists.
- Icon-only buttons need `aria-label` (and `title` when helpful).

### Feedback and confirmation

- Toasts, never `alert()`: `toast.success/error/info/warning` from `#lib/ui/toast.svelte.js`; `toastResult(result)` in `use:enhance`.
- Confirm sheets, never `confirm()`: `use:confirmSubmit` on `<form>` or `await confirmAction({...})`.
- Refresh data with `invalidateAll()` / `update()` after writes, not `location.reload()`.
- Pages without `PageHeader` set their own `<title>… · PsyOps</title>`.

---

## Responsive and accessibility checklist

- Design mobile-first; test at **390px** and **1280px** (the expanded sidebar takes 208px at xl, so 1280px content is narrower than before).
- Wrap action rows and filter strips (`flex-wrap`, `min-w-0`), let long names break (`break-words`, `min-w-0`), and put wide tables in an `overflow-x-auto` wrapper. No page-level horizontal overflow.
- Tap targets ≥ 40px on touch; shared buttons carry `tap-target`. Compact `btn-sm` controls should keep a `min-h-10` hit area on mobile.
- Do not nest links. Do not add a page-level `<main>`.
- One `h1`; no duplicate identical `h2`/`h3` labels; use heading levels in order. Label icon buttons; keep alt text on images.
- Honour `prefers-reduced-motion` for ambient animation (the shared motion utilities already do).

---

## Motion

Quick, springy and off under `prefers-reduced-motion`. Entrance animations use `fill-mode: backwards` so hover/press transforms are never overwritten.

| Need                           | Utility                                          |
| ------------------------------ | ------------------------------------------------ |
| Page sections arriving         | automatic `rise-stagger` in `PageContainer`      |
| A single block arriving        | `animate-rise-in`, `animate-pop-in`              |
| Pressable surface              | `press-spring` (buttons and `panel-interactive`) |
| Quiet idle artwork             | `animate-idle-float`                             |
| Dialog / sheet                 | `Modal` and `BottomSheet` animate themselves     |
| Success moment                 | `celebrate(element)` + `.animate-celebrate`      |
| Stamped paper document         | `animate-stamp`                                  |
| Tick glow for a changed number | `animate-tick`                                   |

Hover lift is `soft-lift`; keep it subtle. No confetti.

---

## Players and documents

- Every time a player is named, use `UserLink` from `#lib/component/UserLink.svelte` (avatar + name + optional party tag, links to `/user/[id]`). `size="xs"` in running text, `sm` in lists, `md` on cards; `plain` drops the avatar.
- Documents should read like the real thing: a newspaper is a front page, a bill is a printed bill with a stamp and enacting clause, a ballot is a ballot paper, a state/company/profile is a dossier or personnel file, a field manual has a running head and folio. Reorganize their grids to fit the 390–1280px range, but keep the print metaphor.

---

## Reference implementations

- **Shell / navigation**: `src/routes/(authenticated)/(dock)/+layout.svelte`, `src/lib/component/shell/AppNav.svelte`, `NavSheet.svelte`, `src/lib/component/CommandPalette.svelte`, `src/lib/config/sections.ts`.
- **Masthead / page frame**: `src/lib/component/PageHeader.svelte`, `PageContainer.svelte`.
- **Console list / grid**: `src/routes/(authenticated)/(dock)/state/+page.svelte`, `bloc/+page.svelte`.
- **Dossier paper hero**: `src/routes/(authenticated)/(dock)/state/[id]/+page.svelte`.
- **Press front page**: `src/routes/(authenticated)/(dock)/posts/+page.svelte`.
- **Operator settings**: `src/routes/(authenticated)/(dock)/settings/+page.svelte`.
