<script lang="ts">
	import { page } from "$app/state";
	import { goto } from "$app/navigation";
	import { onMount, untrack } from "svelte";
	import CalendarIcon from "~icons/fluent/calendar-24-regular";
	import PlayIcon from "~icons/fluent/play-24-regular";
	import PauseIcon from "~icons/fluent/pause-24-regular";
	import ResetIcon from "~icons/fluent/arrow-reset-24-regular";
	import DownloadIcon from "~icons/fluent/arrow-download-24-regular";
	import UploadIcon from "~icons/fluent/arrow-upload-24-regular";
	import LinkIcon from "~icons/fluent/link-24-regular";
	import BankIcon from "~icons/fluent/building-bank-24-regular";
	import PeopleIcon from "~icons/fluent/people-24-regular";
	import ShieldIcon from "~icons/fluent/shield-24-regular";
	import BookIcon from "~icons/fluent/book-24-regular";
	import HistoryIcon from "~icons/fluent/chat-history-24-regular";
	import GlobeIcon from "~icons/fluent/globe-24-regular";
	import GavelIcon from "~icons/fluent/gavel-24-regular";
	import HandIcon from "~icons/fluent/hand-left-24-regular";
	import FoodIcon from "~icons/fluent/food-24-regular";
	import HandshakeIcon from "~icons/fluent/handshake-24-regular";
	import LeafIcon from "~icons/fluent/earth-leaf-24-regular";
	import ScaleIcon from "~icons/fluent/scale-fill-24-regular";
	import BeakerIcon from "~icons/fluent/beaker-24-regular";
	import NewsIcon from "~icons/fluent/news-24-regular";
	import CommanderPortrait from "#lib/component/CommanderPortrait.svelte";
	import PlayerCourt from "#lib/component/chronicle/PlayerCourt.svelte";
	import PresenceStack from "#lib/component/live/PresenceStack.svelte";
	import { liveTopic } from "#lib/config/index.js";
	import { live, onLive } from "#lib/live.svelte.js";
	import ExplainNumber from "#lib/component/ExplainNumber.svelte";
	import DismissIcon from "~icons/fluent/dismiss-24-regular";
	import FactoryIcon from "~icons/fluent/building-factory-24-regular";
	import { toast } from "#lib/ui/toast.svelte.js";
	import { Button, IconButton, buttonClass } from "#lib/component/ui/index.js";
	import { lockPageScroll, trapFocus } from "#lib/utils/overlay.js";
	import {
		brokerPeace,
		companiesOwnedBy,
		companyById,
		createWorld,
		daysToInfluence,
		decreeEdict,
		deserializeWorld,
		INFLUENCE_MAX,
		patronizeResearch,
		sendRelief,
		holdFestival,
		commissionMonument,
		explainPersonDecision,
		explainWarTension,
		factionOf,
		FACTION_BLURB,
		FACTION_LABEL,
		formatDate,
		formatDateShort,
		hasHumanSeats,
		isAtWar,
		LAW_DEFS,
		leadersByPolity,
		masteredTechCount,
		militaryPower,
		outstandingOf,
		personById,
		polityById,
		polityPeople,
		politySettlements,
		portraitSeed,
		seasonAt,
		seasonYield,
		seniorLeaders,
		serializeWorld,
		seatByAccount,
		settlementById,
		applyPlayerAction,
		joinWorld,
		leaveWorld,
		settlementPeople,
		stateHash,
		temperamentOf,
		TEMPERAMENT_BLURB,
		TEMPERAMENT_LABEL,
		stepDays,
		TECH_DEFS,
		TECH_ORDER,
		techLevel,
		totalPopulation,
		warsInvolving,
		type Edict,
		type EventCategory,
		type JoinOptions,
		type Loan,
		type Person,
		type PlayerAction,
		type ActionResult,
		type TechId,
		type SeniorLeader,
		type World
	} from "#lib/sim";

	const DEFAULT_SEED = "first-chronicle";
	const SAVE_KEY = "chronicle-world-v1";
	const SEED_KEY = "chronicle-seed-v1";
	const PLAY_KEY = "chronicle-playing-v1";
	const SPEED_KEY = "chronicle-speed-v1";
	/** Days advanced per 140 ms step; the watcher may change it at any time. */
	const SPEED_OPTIONS = [1, 7, 30, 90];

	// One screen per concern instead of one endless scroll; the tab lives in
	// the URL so a view can be linked and reloaded.
	const TABS = [
		{ id: "world", label: "World" },
		{ id: "powers", label: "Powers" },
		{ id: "economy", label: "Economy" },
		{ id: "people", label: "People" },
		{ id: "court", label: "Court" },
		{ id: "history", label: "History" },
		{ id: "chronicle", label: "Chronicle" }
	] as const;
	type TabId = (typeof TABS)[number]["id"];
	const tab = $derived<TabId>((TABS.find((t) => t.id === page.url.searchParams.get("tab"))?.id ?? "world") as TabId);

	const initialWorld = createWorld(DEFAULT_SEED);
	// Raw, not deep $state: the simulation mutates the world thousands of
	// times per step, and Svelte's deep proxy would turn every mutation into
	// a reactive write (~20x the cost of the simulation itself). The world is
	// published as a fresh snapshot after each advance instead (see publish),
	// so the interface still updates, just once per step rather than per field.
	let world = $state.raw<World>(initialWorld);
	let hash = $state(stateHash(initialWorld));
	let ready = $state(false);
	// Watching is the point: the world starts playing itself as soon as it
	// has loaded, and the choice survives a reload (see onMount).
	let playing = $state(true);
	let speed = $state(1);
	let interventionPolityId = $state(initialWorld.polities[0].id);
	let interventionEdict = $state<Edict>("balanced");
	let interventionTech = $state<TechId>("agronomy");
	let selectedSettlementId = $state(initialWorld.settlements[0].id);
	let selectedPersonId = $state<string | null>(null);
	let seedInput = $state(DEFAULT_SEED);
	let personSearch = $state("");
	let historyFilter = $state<"all" | EventCategory>("all");
	let historySearch = $state("");
	/** Canonical order and labels for the chronicle's event categories. */
	const EVENT_CATEGORIES: { id: EventCategory; label: string }[] = [
		{ id: "environment", label: "Environment" },
		{ id: "economy", label: "Economy" },
		{ id: "politics", label: "Politics" },
		{ id: "war", label: "War" },
		{ id: "migration", label: "Migration" },
		{ id: "population", label: "Population" },
		{ id: "oligarch", label: "Oligarchs" },
		{ id: "science", label: "Science" },
		{ id: "media", label: "Press" }
	];
	/** Every keyboard shortcut the watcher can use, for the help dialog. */
	const SHORTCUTS: { keys: string; label: string }[] = [
		{ keys: "space", label: "Play / pause the world" },
		{ keys: "→", label: "Advance one day" },
		{ keys: "m", label: "Advance one month" },
		{ keys: "y", label: "Advance one year" },
		{ keys: "+ / -", label: "Faster / slower" },
		{ keys: "1 - 7", label: "Jump to a section" },
		{ keys: "?", label: "Open this help" },
		{ keys: "esc", label: "Close this help" }
	];
	/** null = viewing live (world.tick); otherwise the replay date. */
	let scrubTick = $state<number | null>(null);
	let replaying = $state(false);
	let replayTimer: ReturnType<typeof setInterval> | undefined;
	let error = $state<string | null>(null);
	/** True for a moment after the seed link lands on the clipboard. */
	let copied = $state(false);
	/** The keyboard-shortcut help dialog, and the element focus moves into. */
	let shortcutsOpen = $state(false);
	let shortcutBox = $state<HTMLElement | null>(null);
	/** The tab is in the background: the autoplay ticker waits until it returns. */
	let tabHidden = $state(false);
	let serverState = $state<"checking" | "server" | "local">("checking");
	let lastLocalSave = 0;
	let lastServerSave = 0;
	let saveInFlight = false;
	/** The signed-in account, for the court's seat and shared-world calls. */
	const accountId = $derived(page.data.account?.id ?? null);
	/**
	 * True once the world has player seats: the server owns it, the browser
	 * only mirrors it, and every action goes through the player API.
	 */
	let shared = $state(false);
	/** Play state for a shared world: advancing happens on the server. */
	let sharedRunning = $state(false);
	let sharedAdvancing = false;
	const isRunning = $derived(shared ? sharedRunning : playing);

	/**
	 * Local saves every 2 s (cheap, survives a tab crash); the server mirror
	 * every 15 s, because each mirror uploads the whole world. Loading prefers
	 * whichever copy is fresher by tick (see onMount), so the slower mirror
	 * can never roll the world back.
	 */
	function saveThrottled(force = false) {
		const now = Date.now();
		if (!force && now - lastLocalSave < 2000) return;
		lastLocalSave = now;
		const serialized = serializeWorld(world);
		try {
			localStorage.setItem(SAVE_KEY, serialized);
			localStorage.setItem(SEED_KEY, world.seed);
		} catch {
			// Storage full or unavailable: the world lives in memory.
		}
		if (shared) return; // shared worlds are written by the server, never overwritten from here
		if (saveInFlight || (!force && now - lastServerSave < 15_000)) return;
		lastServerSave = now;
		// Mirror to the server database (best effort; localStorage is the fallback).
		saveInFlight = true;
		void fetch("/api/worlds", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ seed: world.seed, tick: world.tick, state: serialized })
		})
			.then((res) => {
				if (res.ok) serverState = "server";
			})
			.catch(() => undefined)
			.finally(() => {
				saveInFlight = false;
			});
	}

	function adoptWorld(next: World) {
		playing = false;
		sharedRunning = false;
		error = null;
		world = next;
		shared = hasHumanSeats(next);
		selectedSettlementId = next.settlements[0]?.id ?? selectedSettlementId;
		selectedPersonId = null;
		historyFilter = "all";
		historySearch = "";
		stopReplay();
		scrubTick = null;
		seedInput = next.seed;
		hash = stateHash(next);
		lastLocalSave = 0;
		lastServerSave = 0;
		saveThrottled();
	}

	async function fetchServerWorld(seed: string): Promise<World | null> {
		try {
			const res = await fetch(`/api/worlds/${encodeURIComponent(seed)}`);
			if (!res.ok) return null;
			const data = (await res.json()) as { state?: string };
			if (typeof data.state !== "string") return null;
			serverState = "server";
			return deserializeWorld(data.state);
		} catch {
			return null;
		}
	}

	// Resume the server's world for a seed if it has one; otherwise grow a fresh one.
	async function loadOrCreate(seedText: string) {
		const seed = seedText.trim() || DEFAULT_SEED;
		const fromServer = await fetchServerWorld(seed);
		if (fromServer) {
			adoptWorld(fromServer);
			return;
		}
		adoptWorld(createWorld(seed));
	}

	function advance(days: number, forceHash = false) {
		if (shared) {
			// The server owns a shared world; the browser only mirrors it.
			void advanceShared(days);
			return;
		}
		stepDays(world, days);
		if (forceHash || world.tick % 30 === 0) hash = stateHash(world);
		publish();
		saveThrottled();
	}

	/**
	 * Pull the authoritative copy of a shared world (the server owns it).
	 * `force` is for right after one of our own mutations: the local mirror
	 * may be a few ticks ahead of the row, and the server still wins.
	 */
	async function refreshFromServer(seed = world.seed, force = false) {
		try {
			const res = await fetch(`/api/worlds/${encodeURIComponent(seed)}`);
			if (!res.ok) return;
			const data = (await res.json()) as { state?: string };
			if (typeof data.state !== "string") return;
			const next = deserializeWorld(data.state);
			if (!force && next.tick < world.tick) return; // never roll the mirror back while polling
			world = next;
			hash = stateHash(next);
			shared = hasHumanSeats(next);
			if (!next.settlements.some((s) => s.id === selectedSettlementId)) {
				selectedSettlementId = next.settlements[0]?.id ?? selectedSettlementId;
			}
			if (!next.people.some((p) => p.id === selectedPersonId)) selectedPersonId = null;
		} catch {
			// Offline: the local copy stays.
		}
	}

	let following = false;
	let followAgain = false;
	/** Mirror the server's world; changes that arrive meanwhile cost one more read, not one each. */
	async function followWorld(force = false) {
		if (following) {
			followAgain = true;
			return;
		}
		following = true;
		do {
			followAgain = false;
			await refreshFromServer(world.seed, force);
		} while (followAgain);
		following = false;
	}

	/** Advance a shared world on the server, then mirror the new state. */
	async function advanceShared(days: number) {
		if (sharedAdvancing) return;
		sharedAdvancing = true;
		const seed = world.seed;
		try {
			const res = await fetch(`/api/worlds/${encodeURIComponent(seed)}/tick`, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ days })
			});
			if (!res.ok) {
				const data = (await res.json().catch(() => ({}))) as { error?: string };
				error = data.error ?? "Could not advance the shared world.";
				sharedRunning = false;
				return;
			}
			await refreshFromServer(seed);
		} finally {
			sharedAdvancing = false;
		}
	}

	/** Play/pause; pausing is a checkpoint, so it mirrors to the server at once. */
	function togglePlaying() {
		if (shared) {
			sharedRunning = !sharedRunning;
			return;
		}
		playing = !playing;
		if (!playing) saveThrottled(true);
	}

	/**
	 * Hand the interface a new snapshot of the mutated world. The world is raw
	 * state, so nothing below its root updates by itself: copy the root, every
	 * list and every listed record (and the nested lists the template iterates)
	 * so each reactive expression re-reads current values.
	 */
	function publish() {
		world = {
			...world,
			settlements: world.settlements.map((s) => ({ ...s })),
			polities: world.polities.map((p) => ({ ...p })),
			people: world.people.map((p) => ({ ...p })),
			wars: world.wars.map((w) => ({ ...w })),
			companies: world.companies.map((c) => ({ ...c, newspapers: [...c.newspapers] })),
			loans: world.loans.map((l) => ({ ...l })),
			relations: Object.fromEntries(Object.entries(world.relations).map(([k, r]) => [k, { ...r }])),
			history: [...world.history],
			stats: [...world.stats],
			settlementStats: [...world.settlementStats],
			lastTrades: [...world.lastTrades],
			players: world.players.map((seat) => ({ ...seat })),
			counters: { ...world.counters }
		};
	}

	function newWorld(seedText: string) {
		adoptWorld(createWorld(seedText.trim() || DEFAULT_SEED));
	}

	function exportWorld() {
		const blob = new Blob([serializeWorld(world)], { type: "application/json" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `chronicle-${world.seed.replace(/[^a-z0-9-_]+/gi, "-")}-tick${world.tick}.json`;
		a.click();
		URL.revokeObjectURL(url);
	}

	/** Copy a link that reopens this exact world (the seed is in the URL). */
	async function copySeedLink() {
		const link = `${location.origin}/chronicle?seed=${encodeURIComponent(world.seed)}`;
		let ok = false;
		try {
			await navigator.clipboard.writeText(link);
			ok = true;
		} catch {
			// The async clipboard needs a secure context; the plain HTTP test
			// deployment falls back to a hidden selection and execCommand.
			const field = document.createElement("textarea");
			field.value = link;
			field.setAttribute("readonly", "");
			field.style.position = "fixed";
			field.style.opacity = "0";
			document.body.appendChild(field);
			field.select();
			ok = document.execCommand("copy");
			field.remove();
		}
		if (!ok) {
			error = "Could not copy the link - copy it from the address bar instead.";
			return;
		}
		copied = true;
		toast.success("Seed link copied to the clipboard.");
		setTimeout(() => (copied = false), 1600);
	}

	/** One CSV download for the audit tables the page shows. */
	function downloadCsv(name: string, header: string[], rows: (string | number)[][]) {
		const cell = (value: string | number) => {
			const text = String(value);
			return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
		};
		const csv = [header, ...rows].map((row) => row.map(cell).join(",")).join("\n");
		const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
		const a = document.createElement("a");
		a.href = url;
		a.download = name;
		a.click();
		URL.revokeObjectURL(url);
	}

	function exportLedgerCsv() {
		downloadCsv(
			`chronicle-${world.seed.replace(/[^a-z0-9-_]+/gi, "-")}-settlements.csv`,
			["settlement", "polity", "population", "food", "goods", "stability", "unrest", "education", "fertility"],
			world.settlements.map((s) => [
				s.name,
				polityById(world, s.polityId)?.name ?? s.polityId,
				Math.round(s.population),
				Math.round(s.food),
				Math.round(s.goods),
				s.stability.toFixed(3),
				s.unrest.toFixed(3),
				s.education.toFixed(3),
				s.fertility.toFixed(3)
			])
		);
	}

	function exportHistoryCsv() {
		downloadCsv(
			`chronicle-${world.seed.replace(/[^a-z0-9-_]+/gi, "-")}-history.csv`,
			["tick", "date", "category", "title", "summary"],
			world.history.map((e) => [e.tick, e.date, e.category, e.title, e.summary])
		);
	}

	/**
	 * Keyboard control for the watcher: space plays/pauses, the arrows and
	 * m/y step, +/- change speed, ? shows the shortcut help. Typing in a
	 * field always wins.
	 */
	function onKeydown(event: KeyboardEvent) {
		if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
		// While the help dialog is open it owns the keyboard: only Escape acts,
		// even if focus is still on a field behind it.
		if (shortcutsOpen) {
			if (event.key === "Escape") {
				event.preventDefault();
				shortcutsOpen = false;
			} else if (event.key === "Tab") {
				trapFocus(event, shortcutBox);
			}
			return;
		}
		const target = event.target;
		if (target instanceof HTMLElement && target.closest("input, textarea, select, [contenteditable='true']")) return;
		if (event.key === "?") {
			event.preventDefault();
			shortcutsOpen = true;
		} else if (event.key === " ") {
			event.preventDefault();
			togglePlaying();
		} else if (event.key === "ArrowRight") {
			event.preventDefault();
			advance(1, true);
		} else if (event.key === "m") {
			advance(30, true);
		} else if (event.key === "y") {
			advance(360, true);
		} else if (event.key === "+" || event.key === "=") {
			stepSpeed(1);
		} else if (event.key === "-") {
			stepSpeed(-1);
		} else if (/^[1-7]$/.test(event.key)) {
			// Digits jump between the six sections, matching their order.
			const target = TABS[Number(event.key) - 1];
			if (target) void goto(tabHref(target.id));
		}
	}

	function tabHref(tabId: string): string {
		const params = new URLSearchParams(page.url.searchParams);
		params.set("tab", tabId);
		return `${page.url.pathname}?${params.toString()}`;
	}

	function stepSpeed(direction: 1 | -1) {
		const index = SPEED_OPTIONS.indexOf(speed);
		speed = SPEED_OPTIONS[Math.min(SPEED_OPTIONS.length - 1, Math.max(0, index + direction))];
	}

	async function importWorld(event: Event) {
		const file = (event.target as HTMLInputElement).files?.[0];
		if (!file) return;
		try {
			const parsed = deserializeWorld(await file.text());
			adoptWorld(parsed);
		} catch (e) {
			error = e instanceof Error ? e.message : "Could not import that world.";
		}
	}

	function stopReplay() {
		if (replayTimer) clearInterval(replayTimer);
		replayTimer = undefined;
		replaying = false;
	}

	/** Play the recorded months back at a stately pace, then go live. */
	function toggleReplay() {
		if (replaying) {
			stopReplay();
			return;
		}
		if (scrubTick === null || scrubTick >= world.tick) scrubTick = 0;
		replaying = true;
		replayTimer = setInterval(() => {
			const next = (scrubTick ?? 0) + 30;
			if (next >= world.tick) {
				scrubTick = null;
				stopReplay();
			} else {
				scrubTick = next;
			}
		}, 700);
	}

	function selectSettlement(id: string) {
		selectedSettlementId = id;
	}

	function selectPerson(id: string) {
		selectedPersonId = id;
		const person = personById(world, id);
		if (person) selectedSettlementId = person.settlementId;
	}

	/** Restore the watcher's habits: autoplay on unless paused last time. */
	function restoreWatchPrefs() {
		const savedSpeed = Number(localStorage.getItem(SPEED_KEY));
		if (SPEED_OPTIONS.includes(savedSpeed)) speed = savedSpeed;
		playing = localStorage.getItem(PLAY_KEY) !== "paused";
	}

	/** An influence intervention as the shared-world API takes it. */
	type SharedIntervention =
		| { kind: "edict"; polityId: string; edict: Edict }
		| { kind: "patronize"; polityId: string; tech: TechId }
		| { kind: "peace"; warId: string }
		| { kind: "relief"; settlementId: string }
		| { kind: "festival"; settlementId: string }
		| { kind: "monument"; settlementId: string };

	/** Spend the chronicler's hand in a shared world (pooled influence). */
	async function postInfluence(intervention: SharedIntervention) {
		const seed = world.seed;
		try {
			const res = await fetch(`/api/worlds/${encodeURIComponent(seed)}/influence`, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ intervention })
			});
			const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
			if (!res.ok) {
				error = data.error ?? "That intervention could not be made.";
				return;
			}
			toast.success(data.message ?? "The hand of the chronicler moves.");
			await refreshFromServer(seed, true);
		} catch {
			error = "Network error: the intervention did not land.";
		}
	}

	/**
	 * Apply one intervention and fold its effects into the tracked state.
	 * In a shared world the hand belongs to the server, so the same gesture
	 * travels through the player API instead of mutating the local mirror.
	 */
	function intervene(apply: () => boolean, sharedAction?: SharedIntervention) {
		if (shared) {
			if (sharedAction) void postInfluence(sharedAction);
			return;
		}
		if (!apply()) return;
		publish();
		hash = stateHash(world);
		saveThrottled();
	}

	function decreeNow() {
		intervene(() => decreeEdict(world, interventionPolity.id, interventionEdict), {
			kind: "edict",
			polityId: interventionPolity.id,
			edict: interventionEdict
		});
	}

	function endowNow() {
		intervene(() => patronizeResearch(world, interventionPolity.id, interventionTech), {
			kind: "patronize",
			polityId: interventionPolity.id,
			tech: interventionTech
		});
	}

	function peaceNow(warId: string) {
		intervene(() => brokerPeace(world, warId), { kind: "peace", warId });
	}

	function reliefNow() {
		intervene(() => sendRelief(world, selectedSettlement.id), {
			kind: "relief",
			settlementId: selectedSettlement.id
		});
	}

	function festivalNow() {
		intervene(() => holdFestival(world, selectedSettlement.id), {
			kind: "festival",
			settlementId: selectedSettlement.id
		});
	}
	function monumentNow() {
		intervene(() => commissionMonument(world, selectedSettlement.id), {
			kind: "monument",
			settlementId: selectedSettlement.id
		});
	}

	// --- The court: a human seat inside the world ----------------------
	// In a database-backed world the seat, the orders and the ticking all go
	// through the server so several players share one state; when the server
	// is unavailable, the same functions run on the local copy instead.

	/** Take a seat. Returns an error message, or null on success. */
	async function courtJoin(opts: JoinOptions): Promise<string | null> {
		const seed = world.seed;
		const post = (): Promise<Response> =>
			fetch(`/api/worlds/${encodeURIComponent(seed)}/join`, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify(opts)
			});
		try {
			let res = await post();
			// First visit to a seed: the server has no row yet. Mirror the local
			// world once (it has no seats, so the save is allowed), then join.
			if (res.status === 404) {
				const saved = await fetch("/api/worlds", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({ seed: world.seed, tick: world.tick, state: serializeWorld(world) })
				});
				if (!saved.ok) return localJoin(opts);
				res = await post();
			}
			const data = (await res.json().catch(() => ({}))) as { error?: string };
			if (!res.ok) {
				if (res.status === 503) return localJoin(opts);
				return data.error ?? "Could not take a seat.";
			}
			await refreshFromServer(seed, true);
			shared = true;
			playing = false;
			toast.success("Seat taken. The bots keep every other office.");
			return null;
		} catch {
			return localJoin(opts);
		}
	}

	/** Offline fallback: the same join, on the browser's copy. */
	function localJoin(opts: JoinOptions): string | null {
		const result = joinWorld(world, opts);
		if (!result.ok) return result.error;
		publish();
		hash = stateHash(world);
		saveThrottled();
		toast.success("Seat taken in the local world.");
		return null;
	}

	/** One player action; returns the outcome for the court's feedback line. */
	async function courtAction(action: PlayerAction): Promise<ActionResult | null> {
		const seed = world.seed;
		try {
			const res = await fetch(`/api/worlds/${encodeURIComponent(seed)}/orders`, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ action })
			});
			const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
			if (!res.ok) {
				if (res.status === 503) return localAction(action);
				return { ok: false, message: data.error ?? "That order failed." };
			}
			await refreshFromServer(seed, true);
			return { ok: true, message: data.message ?? "Done." };
		} catch {
			return localAction(action);
		}
	}

	function localAction(action: PlayerAction): ActionResult {
		const result = applyPlayerAction(world, accountId ?? "", action);
		if (result.ok) {
			publish();
			hash = stateHash(world);
			saveThrottled();
		}
		return result;
	}

	async function courtLeave(): Promise<void> {
		const seed = world.seed;
		try {
			const res = await fetch(`/api/worlds/${encodeURIComponent(seed)}/leave`, { method: "POST" });
			if (!res.ok && res.status !== 503) {
				const data = (await res.json().catch(() => ({}))) as { error?: string };
				toast.error(data.error ?? "Could not leave the seat.");
				return;
			}
			if (res.status === 503) {
				leaveWorld(world, accountId ?? "");
				publish();
				saveThrottled();
			} else {
				await refreshFromServer(seed, true);
			}
			toast.success("Seat given up. The bots resume your house.");
		} catch {
			leaveWorld(world, accountId ?? "");
			publish();
		}
	}

	onMount(() => {
		window.addEventListener("keydown", onKeydown);
		const onVisibilityChange = () => (tabHidden = document.hidden);
		onVisibilityChange();
		document.addEventListener("visibilitychange", onVisibilityChange);
		void (async () => {
			const urlSeed = page.url.searchParams.get("seed");
			const savedSeed = localStorage.getItem(SEED_KEY);
			const targetSeed = urlSeed ?? savedSeed ?? DEFAULT_SEED;
			const fromServer = await fetchServerWorld(targetSeed);
			// The fresher copy wins: the browser saves locally every 2 s but
			// only mirrors to the server every 15 s, so the server row can lag.
			let saved: World | null = null;
			try {
				const raw = localStorage.getItem(SAVE_KEY);
				if (raw) saved = deserializeWorld(raw);
			} catch {
				// Corrupt save: fall back to the server copy or the seed world.
			}
			// A world with player seats is owned by the server: its copy wins
			// even when the browser's local mirror has run a few ticks ahead.
			const serverOwns =
				!!fromServer &&
				(hasHumanSeats(fromServer) || !saved || saved.seed !== targetSeed || fromServer.tick >= saved.tick);
			if (fromServer && serverOwns) {
				adoptWorld(fromServer);
			} else if (saved && saved.seed === targetSeed) {
				world = saved;
				selectedSettlementId = world.settlements[0]?.id ?? selectedSettlementId;
				seedInput = world.seed;
				hash = stateHash(world);
			} else if (urlSeed && urlSeed !== savedSeed) {
				newWorld(urlSeed);
			}
			if (!fromServer && serverState === "checking") serverState = "local";
			shared = hasHumanSeats(world);
			restoreWatchPrefs();
			ready = true;
		})();
		return () => {
			window.removeEventListener("keydown", onKeydown);
			document.removeEventListener("visibilitychange", onVisibilityChange);
		};
	});

	$effect(() => {
		if (!ready) return;
		void world.tick;
		saveThrottled();
	});

	$effect(() => {
		// Remember the watcher's choice across reloads.
		if (!ready) return;
		try {
			localStorage.setItem(PLAY_KEY, playing ? "playing" : "paused");
			localStorage.setItem(SPEED_KEY, String(speed));
		} catch {
			// Storage unavailable: the choice simply lasts this session.
		}
	});

	$effect(() => {
		// Only the loaded world plays; the seed world in memory waits, and a
		// hidden tab stops the ticker (the playing preference itself is kept,
		// so the world resumes by itself when the tab comes back).
		if (!ready || !playing || tabHidden || shared) return;
		const id = setInterval(() => advance(speed), 140);
		return () => clearInterval(id);
	});

	$effect(() => {
		// A shared world is advanced on the server: the browser asks it to
		// step and mirrors the answer. Slower than the local ticker because
		// every step is a write to one row other players also write.
		if (!ready || !shared || !sharedRunning || tabHidden) return;
		const id = setInterval(() => void advanceShared(speed), 1800);
		return () => clearInterval(id);
	});

	// Another player's order, seat or step of the clock shows here at once, also
	// for somebody who only watches the world.
	const worldTopic = $derived(ready ? liveTopic.chronicle(world.seed) : null);
	onLive(
		() => worldTopic,
		(event) => {
			if (event.kind !== "changed" || event.actorId === accountId) return;
			const { what, who } = event.data;
			if (what === "joined") toast.info(`${typeof who === "string" ? who : "Someone"} takes a seat in this world`);
			if (what === "left") toast.info("A player gave up their seat");
			// The first seat hands the world to the server, whose copy may be older.
			void followWorld(what === "joined");
		}
	);

	$effect(() => {
		// The background tick makes no news, and a blocked live link hears
		// nothing: look now and then as well. The seed is read untracked so a
		// world update does not restart the interval.
		if (!ready || !shared) return;
		const seed = untrack(() => world.seed);
		const id = setInterval(() => void refreshFromServer(seed), live.status === "live" ? 30_000 : 6_000);
		return () => clearInterval(id);
	});

	$effect(() => {
		// The shortcut help takes focus and locks the page behind it, like a
		// modal; closing hands focus back to whatever opened it.
		if (!shortcutsOpen) return;
		const opener = document.activeElement as HTMLElement | null;
		const unlock = lockPageScroll();
		queueMicrotask(() => shortcutBox?.focus({ preventScroll: true }));
		return () => {
			unlock();
			opener?.focus?.({ preventScroll: true });
		};
	});

	$effect(() => {
		// A newly adopted world may not contain the selected polity.
		if (world.polities.length > 0 && !world.polities.some((p) => p.id === interventionPolityId)) {
			interventionPolityId = world.polities[0].id;
		}
	});

	const population = $derived(totalPopulation(world));
	const foodTotal = $derived(Math.round(world.settlements.reduce((sum, s) => sum + s.food, 0)));
	const avgStability = $derived(
		world.settlements.reduce((sum, s) => sum + s.stability * s.population, 0) /
			Math.max(
				1,
				world.settlements.reduce((sum, s) => sum + s.population, 0)
			)
	);
	const activeWars = $derived(world.wars.filter((w) => w.status === "active"));
	const interventionPolity = $derived(world.polities.find((p) => p.id === interventionPolityId) ?? world.polities[0]);
	const influenceNext = $derived(daysToInfluence(world));
	const edictOptions: Edict[] = [
		"balanced",
		"release_grain",
		"raise_taxes",
		"cut_taxes",
		"levy_militia",
		"fortify",
		"invest",
		"amnesty"
	];
	const selectedSettlement = $derived(
		world.settlements.find((s) => s.id === selectedSettlementId) ?? world.settlements[0]
	);
	const selectedPolity = $derived(selectedSettlement ? polityById(world, selectedSettlement.polityId) : undefined);
	const selectedRuler = $derived(selectedPolity?.rulerId ? personById(world, selectedPolity.rulerId) : undefined);
	const residents = $derived(selectedSettlement ? settlementPeople(world, selectedSettlement.id) : []);
	const residentDrivers = $derived(
		residents.map((person) => {
			const options = explainPersonDecision(world, person);
			const homeScore = options.find((o) => o.settlementId === person.settlementId);
			const best = options[0];
			const dest = best ? settlementById(world, best.settlementId) : undefined;
			return {
				person,
				bestName: dest?.name ?? "—",
				gap: best && homeScore ? best.total - homeScore.total : 0,
				leaving:
					!!best && !!homeScore && best.settlementId !== person.settlementId && best.total - homeScore.total > 0.12
			};
		})
	);
	const oligarchs = $derived(
		world.people.filter((p) => p.alive && p.isOligarch).sort((a, b) => b.influence - a.influence)
	);
	// Senior political leaders (president + cabinet) as their own roster of
	// users, like the oligarchs: same people who decide the laws.
	const allLeaders = $derived(seniorLeaders(world));
	const leaderTitleByPerson = $derived(new Map(allLeaders.map((l) => [l.person.id, l.title])));
	const leaderGroups = $derived(leadersByPolity(world));
	const selectedPerson: Person | undefined = $derived(
		selectedPersonId ? personById(world, selectedPersonId) : undefined
	);
	const personOptions = $derived(selectedPerson ? explainPersonDecision(world, selectedPerson) : []);
	const filteredPeople = $derived(
		world.people
			.filter((p) => p.alive)
			.filter((p) => personSearch.trim() === "" || p.name.toLowerCase().includes(personSearch.trim().toLowerCase()))
			.sort((a, b) => a.name.localeCompare(b.name))
			.slice(0, 40)
	);
	/** Categories that actually appear in the recorded history, in canonical order. */
	const categoriesPresent = $derived.by(() => {
		const present = new Set(world.history.map((e) => e.category));
		return EVENT_CATEGORIES.filter((c) => present.has(c.id));
	});
	const historyFiltered = $derived(
		world.history
			.toReversed()
			.filter((e) => historyFilter === "all" || e.category === historyFilter)
			.filter(
				(e) =>
					historySearch.trim() === "" ||
					`${e.title} ${e.summary}`.toLowerCase().includes(historySearch.trim().toLowerCase())
			)
			.slice(0, 80)
	);
	const tensionPairs = $derived(
		world.polities
			.flatMap((a, i) =>
				world.polities.slice(i + 1).map((b) => {
					const { total, factors } = explainWarTension(world, a.id, b.id);
					return { a, b, total, factors: factors.toSorted((x, y) => y.value - x.value) };
				})
			)
			.sort((x, y) => y.total - x.total)
	);
	const warLines = $derived(
		activeWars.flatMap((war) => {
			const aList = politySettlements(world, war.attackerId);
			const bList = politySettlements(world, war.defenderId);
			let best: { ax: number; ay: number; bx: number; by: number } | undefined;
			let bestDist = Infinity;
			for (const sa of aList) {
				for (const sb of bList) {
					const d = Math.hypot(sa.x - sb.x, sa.y - sb.y);
					if (d < bestDist) {
						bestDist = d;
						best = { ax: sa.x, ay: sa.y, bx: sb.x, by: sb.y };
					}
				}
			}
			return best ? [best] : [];
		})
	);

	function fmt(n: number): string {
		return Math.round(n).toLocaleString("en-US");
	}
	function capitalise(text: string): string {
		return text.length === 0 ? text : text[0].toUpperCase() + text.slice(1);
	}
	function pct(v: number): string {
		return `${Math.max(0, Math.min(100, v * 100)).toFixed(1)}%`;
	}
	/** Roman numerals for the masthead: volume and year of the annal. */
	const ROMAN_VALUES: [number, string][] = [
		[1000, "M"],
		[900, "CM"],
		[500, "D"],
		[400, "CD"],
		[100, "C"],
		[90, "XC"],
		[50, "L"],
		[40, "XL"],
		[10, "X"],
		[9, "IX"],
		[5, "V"],
		[4, "IV"],
		[1, "I"]
	];
	function toRoman(n: number): string {
		let left = Math.max(1, Math.floor(n));
		let out = "";
		for (const [value, numeral] of ROMAN_VALUES) {
			while (left >= value) {
				out += numeral;
				left -= value;
			}
		}
		return out;
	}
	const worldYear = $derived(Math.floor(world.tick / 360) + 1);
	/** The year an event belongs to, for the annal's year headings. */
	function eventYear(tick: number): number {
		return Math.floor(tick / 360) + 1;
	}
	function sparkline(values: number[]): string {
		if (values.length < 2) return "";
		const min = Math.min(...values);
		const max = Math.max(...values);
		const span = Math.max(1, max - min);
		return values
			.map(
				(v, i) => `${((i / (values.length - 1)) * 100).toFixed(1)},${(100 - ((v - min) / span) * 92 - 4).toFixed(1)}`
			)
			.join(" ");
	}
	const popSpark = $derived(sparkline(world.stats.map((s) => s.population)));
	const priceSpark = $derived(sparkline(world.stats.map((s) => s.avgPrice)));
	const stabilitySpark = $derived(sparkline(world.stats.map((s) => s.stability)));

	// --- History replay derivations -------------------------------------
	const viewTick = $derived(scrubTick ?? world.tick);
	const chartStats = $derived(world.stats.filter((s) => s.tick <= viewTick));
	const popChart = $derived(sparkline(chartStats.map((s) => s.population)));
	const foodChart = $derived(sparkline(chartStats.map((s) => s.food)));
	const birthsChart = $derived(sparkline(chartStats.map((s) => s.births)));
	const deathsChart = $derived(sparkline(chartStats.map((s) => s.deaths)));
	const unrestChart = $derived(sparkline(chartStats.map((s) => s.unrest * 100)));
	const educationChart = $derived(sparkline(chartStats.map((s) => s.education * 100)));
	const treasuryChart = $derived(sparkline(chartStats.map((s) => s.treasury)));
	const lastChartStat = $derived(chartStats.at(-1));

	/** Settlement state at viewTick: latest snapshot at or before it, else today's values. */
	const viewSettlements = $derived(
		world.settlements.map((settlement) => {
			let stat: { population: number; polityId: string; unrest: number; education: number } | undefined;
			for (const snap of world.settlementStats) {
				if (snap.settlementId === settlement.id && snap.tick <= viewTick) stat = snap;
			}
			return {
				settlement,
				population: stat?.population ?? settlement.population,
				polityId: stat?.polityId ?? settlement.polityId,
				unrest: stat?.unrest ?? settlement.unrest,
				education: stat?.education ?? settlement.education
			};
		})
	);

	/** War fronts as they stood at viewTick, from each victim town toward an attacker town then. */
	const viewWarLines = $derived(
		world.wars
			.filter((w) => w.startedTick <= viewTick && (w.endedTick === null || w.endedTick > viewTick))
			.flatMap((war) => {
				const target = viewSettlements.find((v) => v.settlement.id === war.targetSettlementId)?.settlement;
				const attackers = viewSettlements.filter((v) => v.polityId === war.attackerId).map((v) => v.settlement);
				if (!target || attackers.length === 0) return [];
				let best = attackers[0];
				let bestDist = Infinity;
				for (const a of attackers) {
					const d = Math.hypot(a.x - target.x, a.y - target.y);
					if (d < bestDist) {
						bestDist = d;
						best = a;
					}
				}
				return [{ ax: best.x, ay: best.y, bx: target.x, by: target.y }];
			})
	);

	/** Events in the quarter ending at viewTick, counted per settlement for map rings. */
	const viewEventCounts = $derived.by(() => {
		const counts = new Map<string, number>();
		for (const e of world.history) {
			if (e.settlementId && e.tick <= viewTick && e.tick > viewTick - 90) {
				counts.set(e.settlementId, (counts.get(e.settlementId) ?? 0) + 1);
			}
		}
		return counts;
	});

	const categoryHex: Record<EventCategory, string> = {
		environment: "#2f7d4f",
		economy: "#b07d2b",
		politics: "#7c5cbf",
		war: "#b23b3b",
		migration: "#3d7ea6",
		population: "#6b7280",
		oligarch: "#c29a2d",
		science: "#2a9d8f",
		media: "#b04a6d"
	};

	/** Events per year, coloured by the year's dominant category. */
	const eventsPerYear = $derived.by(() => {
		const byYear = new Map<number, Map<EventCategory, number>>();
		for (const e of world.history) {
			const year = Math.floor(e.tick / 360);
			const bucket = byYear.get(year) ?? new Map<EventCategory, number>();
			bucket.set(e.category, (bucket.get(e.category) ?? 0) + 1);
			byYear.set(year, bucket);
		}
		return [...byYear.entries()]
			.sort((a, b) => a[0] - b[0])
			.map(([year, bucket]) => {
				let total = 0;
				let dominant: EventCategory = "population";
				let dominantCount = -1;
				for (const [cat, count] of bucket) {
					total += count;
					if (count > dominantCount) {
						dominantCount = count;
						dominant = cat;
					}
				}
				return { year, total, dominant };
			});
	});
	const maxEventsPerYear = $derived(Math.max(1, ...eventsPerYear.map((y) => y.total)));

	const totalMastered = $derived(masteredTechCount(world));
	const liveCompanies = $derived(
		[...world.companies]
			.filter((c) => !c.dissolved)
			.sort((a, b) => {
				const rank = (k: string) => (k === "bank" ? 0 : k === "news" ? 1 : 2);
				return rank(a.kind) - rank(b.kind) || a.name.localeCompare(b.name);
			})
	);
	const activeLoans = $derived(world.loans.filter((l) => l.status === "active"));

	function borrowerLabel(loan: Loan): string {
		if (loan.borrowerKind === "polity") return polityById(world, loan.borrowerId)?.name ?? "a polity";
		return personById(world, loan.borrowerId)?.name ?? "an oligarch";
	}
	function biasLabel(bias: number): string {
		return bias > 0.25 ? "Pro-council" : bias < -0.25 ? "Opposition" : "Independent";
	}
</script>

{#snippet meter(label: string, value: number, display: string)}
	<div>
		<div class="mb-1 flex items-baseline justify-between gap-2 text-xs">
			<span class="text-fg-muted">{label}</span>
			<span class="data2 text-fg-body">{display}</span>
		</div>
		<div class="h-1.5 overflow-hidden rounded-full bg-surface-2">
			<div class="h-full rounded-full bg-primary" style="width: {pct(value)}"></div>
		</div>
	</div>
{/snippet}

{#snippet stat(label: string, value: string, hint?: string, explain?: string)}
	<div class="min-w-0 bg-surface-2 px-3 py-2">
		<div class="mb-1 border-b border-line/10 pb-1 text-[10px] tracking-[0.2em] text-fg-faint uppercase">{label}</div>
		{#if explain}
			<ExplainNumber {label} {value} summary={explain} class="data block text-lg leading-tight text-fg" />
		{:else}
			<div class="data text-lg leading-tight text-fg">{value}</div>
		{/if}
		{#if hint}<div class="truncate text-[11px] text-fg-faint">{hint}</div>{/if}
	</div>
{/snippet}

{#snippet polityStat(label: string, value: string, explain: string)}
	<div class="flex justify-between gap-3">
		<dt class="text-fg-muted">{label}</dt>
		<dd class="data2"><ExplainNumber {label} {value} summary={explain} /></dd>
	</div>
{/snippet}

<svelte:head><title>Chronicle · PsyOps</title></svelte:head>

<!-- A div, not <main>: this page now renders inside the psyops dock shell's
     own <main> (see (dock)/+layout.svelte), so nested landmarks would stack. -->
<div class="mx-auto w-full max-w-[1500px] px-3 py-4 sm:px-5">
	<header class="panel px-4 py-4 sm:px-6">
		<!-- Volume title page: masthead, motto, Anno, roman volume number. -->
		<div class="flex flex-wrap items-start justify-between gap-4 border-b-[3px] border-double border-line/25 pb-4">
			<div class="min-w-0">
				<p class="font-mono text-[10px] tracking-[0.32em] text-fg-faint uppercase">
					Annales · Vol. {toRoman(worldYear)}
				</p>
				<h1 class="mt-1 font-serif text-4xl leading-none text-heading sm:text-5xl">Chronicle</h1>
				<p class="mt-2 hidden max-w-2xl font-serif text-base text-fg-muted italic sm:block">
					A deterministic civilization of oligarchs, granaries and grudges.
				</p>
				<p class="mt-1 hidden max-w-2xl text-xs text-fg-faint sm:block">
					No storyteller, no player required: needs, prices, beliefs and spears carry the world forward on their own -
					and you can take a seat inside it.
				</p>
			</div>
			<div class="text-right">
				<p class="font-mono text-[10px] tracking-[0.28em] text-fg-faint uppercase">Anno</p>
				<p class="font-serif text-2xl leading-none text-heading sm:text-3xl">{toRoman(worldYear)}</p>
				<div class="mt-2 flex items-center justify-end gap-2 text-fg-muted">
					<CalendarIcon class="h-4 w-4" aria-hidden="true" />
					<span class="text-xs">{seasonAt(world.tick)} · tick {fmt(world.tick)}</span>
				</div>
				<div class="font-serif text-lg text-heading sm:text-xl">{formatDate(world.tick)}</div>
				<PresenceStack topic={worldTopic} label="in this world" selfId={accountId} class="justify-end" />
				<div
					class="data mt-1 hidden text-xs text-fg-faint sm:block"
					title="Hash of the full world state. Same seed + same ticks = same hash."
				>
					seed “{world.seed}” · state {hash} ·
					{serverState === "server"
						? "saved on server"
						: serverState === "local"
							? "local save only"
							: "checking server…"}
				</div>
			</div>
		</div>

		<!-- Ruled ledger strip of the volume's running figures. -->
		<div
			class="mt-4 grid grid-cols-3 gap-px overflow-hidden rounded-sm border border-line/20 bg-line/15 lg:grid-cols-6"
		>
			{@render stat("Population", fmt(population))}
			{@render stat("Grain stored", fmt(foodTotal), "units")}
			{@render stat("Avg. stability", `${Math.round(avgStability * 100)}%`)}
			{@render stat(
				"Active wars",
				String(activeWars.length),
				activeWars.length
					? activeWars
							.map((w) => w.cause)
							.slice(0, 1)
							.join("")
					: "the borders are quiet"
			)}
			{@render stat(
				"Notable people",
				String(world.people.filter((p) => p.alive).length),
				`${oligarchs.length} oligarchs`
			)}
			{@render stat("Events chronicled", fmt(world.history.length), "recorded history")}
		</div>

		{#if error}
			<p class="mt-3 rounded-sm border border-error/50 bg-error/10 px-3 py-2 text-sm text-error" role="alert">
				{error}
			</p>
		{/if}

		<div class="mt-4 flex flex-wrap items-end gap-x-4 gap-y-3 border-t border-line/15 pt-3">
			<div class="flex flex-wrap items-center gap-2" role="group" aria-label="Simulation controls">
				<Button
					type="button"
					variant="primary"
					size="sm"
					class="min-h-10"
					icon={isRunning ? PauseIcon : PlayIcon}
					aria-label={isRunning ? "Pause the simulation" : "Play the simulation"}
					onclick={togglePlaying}
				>
					{isRunning ? "Pause" : "Run"}
				</Button>
				<label class="field-label !mb-0" for="speed"
					>Speed
					<select id="speed" class="field-control ml-1 inline-block min-h-10 w-28 px-2 py-1 text-sm" bind:value={speed}>
						<option value={1}>1 day / step</option>
						<option value={7}>1 week / step</option>
						<option value={30}>1 month / step</option>
						<option value={90}>1 season / step</option>
					</select>
				</label>
				<Button
					type="button"
					variant="ghost"
					size="sm"
					class="min-h-10 px-2"
					aria-label="Keyboard shortcuts"
					title="Keyboard shortcuts (?)"
					onclick={() => (shortcutsOpen = true)}
				>
					<kbd class="kbd kbd-sm" aria-hidden="true">?</kbd>
				</Button>
				<span class="hidden h-5 w-px bg-line/15 sm:block" aria-hidden="true"></span>
				<Button type="button" variant="secondary" size="sm" class="min-h-10" onclick={() => advance(1, true)}>
					+1 day
				</Button>
				<Button type="button" variant="secondary" size="sm" class="min-h-10" onclick={() => advance(30, true)}>
					+1 month
				</Button>
				<Button type="button" variant="secondary" size="sm" class="min-h-10" onclick={() => advance(360, true)}>
					+1 year
				</Button>
				<Button type="button" variant="secondary" size="sm" class="min-h-10" onclick={() => advance(3600, true)}>
					+10 years
				</Button>
			</div>
			<form
				class="flex min-w-0 flex-wrap items-end gap-2"
				onsubmit={(e) => {
					e.preventDefault();
					void loadOrCreate(seedInput);
				}}
			>
				<label class="field-label !mb-0 min-w-0" for="seed"
					>New world seed
					<input
						id="seed"
						class="field-control ml-1 min-h-10 w-36 px-2 py-1 font-mono text-sm sm:w-40"
						bind:value={seedInput}
						autocomplete="off"
					/>
				</label>
				<Button type="submit" variant="secondary" size="sm" class="min-h-10" icon={ResetIcon}>Found</Button>
				<Button type="button" variant="ghost" size="sm" class="min-h-10" icon={LinkIcon} onclick={copySeedLink}>
					{copied ? "Copied!" : "Copy link"}
				</Button>
			</form>
			<div class="flex flex-wrap gap-2 sm:ml-auto" role="group" aria-label="Save and export">
				<Button type="button" variant="ghost" size="sm" class="min-h-10" icon={DownloadIcon} onclick={exportWorld}>
					Export save
				</Button>
				<Button type="button" variant="ghost" size="sm" class="min-h-10" icon={DownloadIcon} onclick={exportLedgerCsv}>
					Ledger CSV
				</Button>
				<label class={buttonClass({ variant: "ghost", size: "sm", class: "min-h-10 cursor-pointer" })}>
					<UploadIcon class="h-4 w-4" aria-hidden="true" /> Import save
					<input
						type="file"
						accept="application/json,.json"
						class="hidden"
						onchange={importWorld}
						aria-label="Import a Chronicle save file"
					/>
				</label>
			</div>
		</div>
		<p class="mt-2 hidden text-xs text-fg-faint sm:block">
			The world saves itself here and on the server (one world per seed). Export a save before clearing site data;
			re-importing it resumes the exact same history.
		</p>
	</header>
	<nav class="mt-4 flex flex-wrap self-start border-b border-line/20" aria-label="Chronicle sections">
		{#each TABS as t, i (t.id)}
			<a
				href={tabHref(t.id)}
				aria-current={tab === t.id ? "page" : undefined}
				class="tap-target -mb-px inline-flex min-h-10 shrink-0 items-center border-b-2 px-3 py-2 font-mono text-[11px] font-semibold tracking-[0.12em] whitespace-nowrap uppercase transition-colors sm:px-4 {tab ===
				t.id
					? 'border-primary bg-surface-4 text-fg'
					: 'border-transparent text-fg-muted hover:border-line/40 hover:text-fg'}"
			>
				<span class="mr-1.5 text-[9px] text-fg-faint">{String(i + 1).padStart(2, "0")}</span>{t.label}
			</a>
		{/each}
	</nav>
	<section class="panel mt-4 p-4">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<h2 class="section-title"><HandIcon class="h-4 w-4" aria-hidden="true" /> The chronicler's hand</h2>
			<div class="flex flex-wrap items-center gap-2 text-sm">
				<span class="flex items-center gap-1" aria-label="{world.influence} of {INFLUENCE_MAX} influence left">
					{#each Array(INFLUENCE_MAX) as _, i}
						<span
							class="h-2.5 w-2.5 rounded-full {i < world.influence
								? 'bg-primary'
								: 'border border-line/30 bg-surface-3'}"
						></span>
					{/each}
				</span>
				<span class="data2"
					><ExplainNumber
						label="Influence"
						value="{world.influence} / {INFLUENCE_MAX}"
						summary="The chronicler's hold on the world: one point is earned per season of simulated time, and each intervention spends one."
					/></span
				>
				{#if influenceNext === null}
					<span class="text-xs text-fg-faint">full hand</span>
				{:else if influenceNext === 0}
					<span class="text-xs text-positive-fg">next influence ready</span>
				{:else}
					<span class="text-xs text-fg-faint">next in {influenceNext} days</span>
				{/if}
			</div>
		</div>
		<p class="mt-1 text-sm text-fg-muted">
			The world plays itself. Influence is earned once a season and spent here and there: whisper an edict, endow a
			chair, open a granary, or broker a peace.
		</p>
		<div class="mt-3 grid gap-3 lg:grid-cols-2">
			<div class="panel-muted p-3">
				<h3 class="section-title"><GavelIcon class="h-4 w-4" aria-hidden="true" /> The council ear</h3>
				<label class="field-label mt-2 block" for="intervene-polity">
					Polity
					<select id="intervene-polity" class="field-control mt-1 w-full" bind:value={interventionPolityId}>
						{#each world.polities as polity}
							<option value={polity.id}>{polity.name}</option>
						{/each}
					</select>
				</label>
				<div class="mt-2 flex flex-wrap items-end gap-2">
					<label class="field-label !mb-0" for="intervene-edict">
						Edict
						<select
							id="intervene-edict"
							class="field-control ml-1 min-h-10 px-2 py-1 text-sm"
							bind:value={interventionEdict}
						>
							{#each edictOptions as edict}
								<option value={edict}>{edict.replace("_", " ")}</option>
							{/each}
						</select>
					</label>
					<Button
						type="button"
						variant="secondary"
						size="sm"
						class="min-h-10"
						disabled={world.influence <= 0 || interventionPolity?.edict === interventionEdict}
						onclick={decreeNow}
					>
						Decree
					</Button>
				</div>
				<div class="mt-2 flex flex-wrap items-end gap-2">
					<label class="field-label !mb-0" for="intervene-tech">
						Art
						<select
							id="intervene-tech"
							class="field-control ml-1 min-h-10 px-2 py-1 text-sm"
							bind:value={interventionTech}
						>
							{#each TECH_ORDER as tech}
								<option value={tech} disabled={techLevel(interventionPolity, tech) >= 1}>
									{TECH_DEFS[tech].name}{techLevel(interventionPolity, tech) >= 1 ? " (mastered)" : ""}
								</option>
							{/each}
						</select>
					</label>
					<Button
						type="button"
						variant="secondary"
						size="sm"
						class="min-h-10"
						disabled={world.influence <= 0 || techLevel(interventionPolity, interventionTech) >= 1}
						onclick={endowNow}
					>
						Endow a chair
					</Button>
				</div>
			</div>
			<div class="panel-muted p-3">
				<h3 class="section-title"><HandIcon class="h-4 w-4" aria-hidden="true" /> Relief &amp; peace</h3>
				<Button
					type="button"
					variant="secondary"
					size="sm"
					class="mt-2 min-h-10"
					disabled={world.influence <= 0}
					onclick={reliefNow}
				>
					Send relief to {selectedSettlement.name}
				</Button>
				<Button
					type="button"
					variant="secondary"
					size="sm"
					class="mt-2 min-h-10"
					disabled={world.influence <= 0}
					onclick={festivalNow}
				>
					Hold a festival in {selectedSettlement.name}
				</Button>
				<Button
					type="button"
					variant="secondary"
					size="sm"
					class="mt-2 min-h-10"
					disabled={world.influence <= 0}
					onclick={monumentNow}
				>
					Commission a monument in {selectedSettlement.name}
				</Button>
				<h4 class="section-title mt-3"><ShieldIcon class="h-4 w-4" aria-hidden="true" /> Wars</h4>
				{#if activeWars.length === 0}
					<p class="text-sm text-fg-muted">No war burns to broker.</p>
				{:else}
					<ul class="space-y-2">
						{#each activeWars as war}
							{const atk = $derived(polityById(world, war.attackerId))}
							{const def = $derived(polityById(world, war.defenderId))}
							<li class="flex flex-wrap items-center justify-between gap-2 text-sm">
								<span>
									<span style="color: {atk?.color}">{atk?.name}</span> vs
									<span style="color: {def?.color}">{def?.name}</span>
								</span>
								<Button
									type="button"
									variant="secondary"
									size="sm"
									class="min-h-10"
									disabled={world.influence <= 0}
									onclick={() => peaceNow(war.id)}
								>
									Broker peace
								</Button>
							</li>
						{/each}
					</ul>
				{/if}
			</div>
		</div>
	</section>
	{#snippet leaderButton(leader: SeniorLeader, portrait: number)}
		{const person = $derived(leader.person)}
		{const home = $derived(settlementById(world, person.settlementId))}
		<button
			type="button"
			class="panel-interactive flex w-full items-center gap-3 p-2.5 text-left"
			onclick={() => selectPerson(person.id)}
			aria-pressed={person.id === selectedPersonId}
			aria-label={`${leader.title}: ${person.name}`}
		>
			<span aria-hidden="true" class="shrink-0 overflow-hidden rounded-sm ring-1 ring-line/20">
				<CommanderPortrait seed={portraitSeed(person.id)} alive={person.alive} size={portrait} />
			</span>
			<span class="min-w-0">
				<span class="block truncate font-medium text-fg"
					>{person.name}{#if person.isOligarch}<span class="text-primary"> ◆</span>{/if}</span
				>
				<span class="block truncate text-xs text-fg-muted">{leader.title}</span>
				<span class="block truncate text-xs capitalize text-fg-faint"
					>{person.role} · age {person.age}{#if home}
						· {home.name}{/if}</span
				>
			</span>
		</button>
	{/snippet}

	{#snippet chartCard(
		title: string,
		now: string,
		pointsA: string,
		colorA: string,
		legendA: string,
		pointsB: string,
		colorB: string,
		legendB: string,
		sub: string
	)}
		<div class="panel-muted p-3">
			<div class="flex items-baseline justify-between gap-2">
				<span class="section-title">{title}</span>
				<span class="data2 text-sm">{now}</span>
			</div>
			{#if pointsA || pointsB}
				<svg viewBox="0 0 100 100" preserveAspectRatio="none" class="mt-1 h-20 w-full" aria-hidden="true">
					{#if pointsA}<polyline
							points={pointsA}
							fill="none"
							stroke={colorA}
							stroke-width="2"
							vector-effect="non-scaling-stroke"
						/>{/if}
					{#if pointsB}<polyline
							points={pointsB}
							fill="none"
							stroke={colorB}
							stroke-width="2"
							vector-effect="non-scaling-stroke"
						/>{/if}
				</svg>
				<div class="mt-1 flex flex-wrap gap-x-3 text-[11px] text-fg-muted">
					<span class="flex items-center gap-1">
						<span class="inline-block h-2 w-2 rounded-full" style="background: {colorA}"></span>{legendA}
					</span>
					{#if legendB}
						<span class="flex items-center gap-1">
							<span class="inline-block h-2 w-2 rounded-full" style="background: {colorB}"></span>{legendB}
						</span>
					{/if}
				</div>
			{:else}
				<p class="mt-2 text-xs text-fg-faint">Not enough months recorded yet — let the world run.</p>
			{/if}
			<p class="mt-1 text-xs text-fg-faint">{sub}</p>
		</div>
	{/snippet}

	{#if tab === "world"}
		<section class="mt-4 grid gap-4 lg:grid-cols-12">
			<div class="panel min-w-0 p-4 lg:col-span-7">
				<div class="mb-3 flex flex-wrap items-center justify-between gap-2">
					<h2 class="section-title"><LeafIcon class="h-4 w-4" aria-hidden="true" /> The marches</h2>
					<div class="flex flex-wrap gap-3 text-xs text-fg-muted">
						{#each world.polities as polity}
							<span class="flex items-center gap-1.5">
								<span class="inline-block h-2.5 w-2.5 rounded-full" style="background: {polity.color}"></span>
								{polity.name}{#if isAtWar(world, polity.id)}
									<span class="text-error">(at war)</span>{/if}
							</span>
						{/each}
					</div>
				</div>
				<div
					class="relative aspect-[10/8] w-full overflow-hidden rounded-sm border border-line/15 bg-surface-2 sm:aspect-[10/7]"
				>
					<svg
						class="absolute inset-0 h-full w-full"
						viewBox="0 0 100 100"
						preserveAspectRatio="none"
						aria-hidden="true"
					>
						{#each world.lastTrades as trade}
							{const from = $derived(settlementById(world, trade.fromId))}
							{const to = $derived(settlementById(world, trade.toId))}
							{#if from && to}
								<line
									x1={from.x}
									y1={from.y}
									x2={to.x}
									y2={to.y}
									stroke="#c08a2d"
									stroke-opacity="0.35"
									stroke-width="0.35"
									stroke-dasharray="1.6 1.2"
								/>
							{/if}
						{/each}
						{#each warLines as line}
							<line
								x1={line.ax}
								y1={line.ay}
								x2={line.bx}
								y2={line.by}
								stroke="#e0655a"
								stroke-opacity="0.85"
								stroke-width="0.7"
							/>
						{/each}
					</svg>
					{#each world.settlements as settlement}
						{const polity = $derived(polityById(world, settlement.polityId))}
						<button
							type="button"
							class="group absolute z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-0.5 rounded-sm px-1 py-0.5 focus:ring-2 focus:ring-primary focus:outline-none"
							style="left: {settlement.x}%; top: {settlement.y}%"
							aria-label={`Inspect ${settlement.name}, population ${fmt(settlement.population)}`}
							aria-pressed={settlement.id === selectedSettlementId}
							onclick={() => selectSettlement(settlement.id)}
						>
							<span
								class="block rounded-full border-2 shadow {settlement.id === selectedSettlementId
									? 'border-white'
									: 'border-black/40'}"
								style="background: {polity?.color ?? '#888'}; width: {Math.max(
									10,
									Math.min(26, 8 + settlement.population / 320)
								)}px; height: {Math.max(10, Math.min(26, 8 + settlement.population / 320))}px"
							></span>
							<span
								class="max-w-24 truncate text-[11px] leading-tight font-medium text-fg-body drop-shadow sm:max-w-none sm:text-xs {settlement.id ===
								selectedSettlementId
									? 'text-heading underline'
									: ''}"
							>
								{settlement.name}
							</span>
							{#if settlement.disaster}
								<span class="rounded-sm bg-error/85 px-1 text-[10px] leading-tight font-semibold text-white"
									>{settlement.disaster.kind}</span
								>
							{/if}
						</button>
					{/each}
				</div>
				<p class="mt-2 text-xs text-fg-faint">
					Dotted bronze lines are last month's grain routes; red lines are active war fronts. Dot size follows
					population. Click a settlement to audit it.
				</p>

				<div class="mt-4 grid gap-3 sm:grid-cols-3">
					<div class="panel-muted p-3">
						<div class="section-title mb-1"><PeopleIcon class="h-4 w-4" aria-hidden="true" /> Population</div>
						<div class="data2 text-xl">{fmt(population)}</div>
						<svg viewBox="0 0 100 100" preserveAspectRatio="none" class="mt-1 h-14 w-full" aria-hidden="true">
							{#if popSpark}<polyline
									points={popSpark}
									fill="none"
									stroke="#c08a2d"
									stroke-width="2.5"
									vector-effect="non-scaling-stroke"
								/>{/if}
						</svg>
						<div class="text-xs text-fg-faint">Monthly reckoning since the founding.</div>
					</div>
					<div class="panel-muted p-3">
						<div class="section-title mb-1"><FoodIcon class="h-4 w-4" aria-hidden="true" /> Grain price</div>
						<div class="data2 text-xl">
							{world.stats.at(-1) ? `${world.stats.at(-1)?.avgPrice.toFixed(1)} coin` : "—"}
						</div>
						<svg viewBox="0 0 100 100" preserveAspectRatio="none" class="mt-1 h-14 w-full" aria-hidden="true">
							{#if priceSpark}<polyline
									points={priceSpark}
									fill="none"
									stroke="#7fa3c0"
									stroke-width="2.5"
									vector-effect="non-scaling-stroke"
								/>{/if}
						</svg>
						<div class="text-xs text-fg-faint">Population-weighted mean across the marches.</div>
					</div>
					<div class="panel-muted p-3">
						<div class="section-title mb-1"><ScaleIcon class="h-4 w-4" aria-hidden="true" /> Stability</div>
						<div class="data2 text-xl">{Math.round(avgStability * 100)}%</div>
						<svg viewBox="0 0 100 100" preserveAspectRatio="none" class="mt-1 h-14 w-full" aria-hidden="true">
							{#if stabilitySpark}<polyline
									points={stabilitySpark}
									fill="none"
									stroke="#7fb069"
									stroke-width="2.5"
									vector-effect="non-scaling-stroke"
								/>{/if}
						</svg>
						<div class="text-xs text-fg-faint">Fed, taxed and uninvaded towns hold together.</div>
					</div>
				</div>
			</div>

			{#if selectedSettlement}
				<aside class="panel min-w-0 p-4 lg:col-span-5" aria-live="polite">
					<div class="flex flex-wrap items-start justify-between gap-2">
						<div>
							<h2 class="text-2xl text-heading">{selectedSettlement.name}</h2>
							<p class="text-sm text-fg-muted capitalize">
								{selectedSettlement.biome} settlement of
								{#if selectedPolity}<span class="font-medium" style="color: {selectedPolity.color}"
										>{selectedPolity.name}</span
									>{/if}
							</p>
							<span
								class="mt-2 inline-flex items-center gap-1 rounded-sm border border-line/20 bg-surface-3 px-2 py-1 text-xs text-fg-body"
								title="Crop growth this season - the harvest multiplier on grain and goods"
							>
								<LeafIcon class="h-3.5 w-3.5 text-positive" aria-hidden="true" />
								{seasonAt(world.tick)} · ×{seasonYield(world.tick).toFixed(2)} harvest
							</span>
						</div>
						{#if selectedSettlement.disaster}
							<span class="rounded-sm bg-error/80 px-2 py-1 text-xs font-semibold text-white">
								{capitalise(selectedSettlement.disaster.kind)} · {Math.round(
									selectedSettlement.disaster.severity * 100
								)}% · {Math.max(0, selectedSettlement.disaster.endsTick - world.tick)}d left
							</span>
						{/if}
					</div>

					<div class="mt-3 grid grid-cols-3 gap-2">
						{@render stat(
							"Population",
							fmt(selectedSettlement.population),
							undefined,
							"The people living here. Births and migrants arriving raise it; deaths, famine, epidemics, war and disasters lower it."
						)}
						{@render stat(
							"Grain",
							`${selectedSettlement.monthsOfFood.toFixed(1)} mo`,
							`${selectedSettlement.priceFood.toFixed(1)} coin/unit`,
							"Months of food on hand: stored grain divided by what the town eats. Under one month, people go hungry and the grain price climbs."
						)}
						{@render stat(
							"Militia",
							fmt(selectedSettlement.militia),
							`${selectedSettlement.fortification >= 0.5 ? "fortified" : "open fields"}`,
							"The town's armed citizens, raised by council levies and armed by manufactories. They fight in wars and revolts."
						)}
					</div>

					<div class="mt-4 grid gap-3 sm:grid-cols-2">
						{@render meter(
							"Food security",
							selectedSettlement.foodSecurity,
							`${Math.round(selectedSettlement.foodSecurity * 100)}%`
						)}
						{@render meter(
							"Stability",
							selectedSettlement.stability,
							`${Math.round(selectedSettlement.stability * 100)}%`
						)}
						{@render meter("Unrest", selectedSettlement.unrest, `${Math.round(selectedSettlement.unrest * 100)}%`)}
						{@render meter(
							"Infrastructure",
							selectedSettlement.infrastructure,
							`${Math.round(selectedSettlement.infrastructure * 100)}%`
						)}
						{@render meter(
							"Fortification",
							selectedSettlement.fortification,
							`${Math.round(selectedSettlement.fortification * 100)}%`
						)}
						{@render meter(
							"Fertility × water",
							Math.min(1, (selectedSettlement.fertility * selectedSettlement.water) / 1.6),
							`${selectedSettlement.fertility.toFixed(2)} × ${selectedSettlement.water.toFixed(2)}`
						)}
					</div>

					<div class="mt-4 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
						<div class="panel-muted px-2 py-1.5">
							<span class="text-fg-faint">Timber</span>
							<span class="data2 float-right">{fmt(selectedSettlement.timber)}</span>
						</div>
						<div class="panel-muted px-2 py-1.5">
							<span class="text-fg-faint">Stone</span>
							<span class="data2 float-right">{fmt(selectedSettlement.stone)}</span>
						</div>
						<div class="panel-muted px-2 py-1.5">
							<span class="text-fg-faint">Ore</span>
							<span class="data2 float-right">{fmt(selectedSettlement.ore)}</span>
						</div>
						<div class="panel-muted px-2 py-1.5">
							<span class="text-fg-faint">Goods</span>
							<span class="data2 float-right">{fmt(selectedSettlement.goods)}</span>
						</div>
					</div>

					<div class="mt-4">
						<h3 class="section-title"><FoodIcon class="h-4 w-4" aria-hidden="true" /> Last month's ledger</h3>
						<dl class="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
							<div class="flex justify-between">
								<dt class="text-fg-muted">Harvested</dt>
								<dd class="data2">{fmt(selectedSettlement.lastFlow.foodProduced)}</dd>
							</div>
							<div class="flex justify-between">
								<dt class="text-fg-muted">Eaten</dt>
								<dd class="data2">{fmt(selectedSettlement.lastFlow.foodConsumed)}</dd>
							</div>
							<div class="flex justify-between">
								<dt class="text-fg-muted">Births</dt>
								<dd class="data2">{fmt(selectedSettlement.lastFlow.births)}</dd>
							</div>
							<div class="flex justify-between">
								<dt class="text-fg-muted">Deaths</dt>
								<dd class="data2">{fmt(selectedSettlement.lastFlow.deaths)}</dd>
							</div>
							<div class="flex justify-between">
								<dt class="text-fg-muted">Net migration</dt>
								<dd class="data2">
									{selectedSettlement.lastFlow.netMigration > 0 ? "+" : ""}{fmt(
										selectedSettlement.lastFlow.netMigration
									)}
								</dd>
							</div>
							<div class="flex justify-between">
								<dt class="text-fg-muted">Imported</dt>
								<dd class="data2">{fmt(selectedSettlement.lastFlow.foodImported)}</dd>
							</div>
							<div class="flex justify-between">
								<dt class="text-fg-muted">Exported</dt>
								<dd class="data2">{fmt(selectedSettlement.lastFlow.foodExported)}</dd>
							</div>
							<div class="flex justify-between">
								<dt class="text-fg-muted">Taxes paid</dt>
								<dd class="data2">{fmt(selectedSettlement.lastFlow.taxPaid)}</dd>
							</div>
						</dl>
					</div>

					{#if selectedPolity}
						<div class="panel-muted mt-4 p-3 text-sm">
							<div class="flex flex-wrap items-baseline justify-between gap-2">
								<span class="font-medium" style="color: {selectedPolity.color}">{selectedPolity.name} council</span>
								<span class="data2 text-xs text-fg-faint"
									>treasury {fmt(selectedPolity.treasury)} · tax {Math.round(selectedPolity.taxRate * 100)}% · reserve {fmt(
										selectedPolity.grainReserve
									)}</span
								>
							</div>
							<p class="mt-1 text-fg-body">
								Edict: <strong>{capitalise(selectedPolity.edict.replace("_", " "))}</strong> — {selectedPolity.edictReason}
							</p>
							<p class="mt-1 text-xs text-fg-muted">
								Laws in force ({selectedPolity.laws.length}):
								{#if selectedPolity.laws.length > 0}
									{selectedPolity.laws.map((id) => LAW_DEFS[id].name).join(" · ")}
								{:else}
									none yet — the president, ministers and parliament have passed nothing
								{/if}
							</p>
							<p class="mt-1 text-xs text-fg-muted">{selectedPolity.lawReason}</p>
							{#if selectedRuler}
								{const ruler = $derived(selectedRuler)}
								<p class="mt-1 text-xs text-fg-muted">
									Council head:
									<button
										type="button"
										class="font-medium text-primary underline-offset-2 hover:underline"
										onclick={() => selectPerson(ruler.id)}>{ruler.name}</button
									>
									(influence {ruler.influence.toFixed(1)})
								</p>
							{/if}
						</div>
					{/if}

					<div class="mt-4">
						<h3 class="section-title">
							<PeopleIcon class="h-4 w-4" aria-hidden="true" /> Why residents stay or look away
						</h3>
						<ul class="mt-2 space-y-1.5 text-sm">
							{#each residentDrivers as driver}
								<li class="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/10 pb-1.5">
									<button
										type="button"
										class="font-medium text-fg-body underline-offset-2 hover:text-primary hover:underline"
										onclick={() => selectPerson(driver.person.id)}
									>
										{driver.person.name}
										<span class="font-normal text-fg-faint"
											>· {driver.person.role}{driver.person.isOligarch ? " · oligarch" : ""}</span
										>
									</button>
									<span class={driver.leaving ? "text-warning" : "text-fg-muted"}>
										{#if driver.leaving}
											eyeing {driver.bestName} (+{driver.gap.toFixed(2)})
										{:else}
											settled (best elsewhere +{driver.gap.toFixed(2)})
										{/if}
									</span>
								</li>
							{:else}
								<li class="text-fg-faint">No notable residents remain.</li>
							{/each}
						</ul>
						<p class="mt-1 text-xs text-fg-faint">
							Scores come from each person's beliefs about prices and safety elsewhere, weighted by caution, greed and
							ambition.
						</p>
					</div>
				</aside>
			{/if}
		</section>
	{:else if tab === "powers"}
		<section class="panel mt-4 p-4">
			<h2 class="section-title">
				<GavelIcon class="h-4 w-4" aria-hidden="true" /> Senior leaders — presidents &amp; ministers
			</h2>
			<p class="mt-1 text-xs text-fg-faint">
				The people who hold office in each polity — the same president and ministers who decree, propose and vote the
				standing laws. Listed like the oligarchs below, with portrait and name; click one to audit their mind. A ◆ marks
				a leader who is also an oligarch.
			</p>
			<div class="mt-4 grid gap-4 md:grid-cols-3">
				{#each leaderGroups as group}
					<div class="panel-muted min-w-0 p-3">
						<div class="flex items-center gap-2">
							<span class="h-3 w-3 shrink-0 rounded-full" style="background: {group.polity.color}"></span>
							<span class="truncate font-medium text-fg">{group.polity.name}</span>
						</div>
						{#if group.president}
							<div class="mt-2">{@render leaderButton(group.president, 56)}</div>
						{/if}
						<ul class="mt-2 space-y-2">
							{#each group.ministers as leader}
								<li>{@render leaderButton(leader, 40)}</li>
							{/each}
						</ul>
						{#if !group.president && group.ministers.length === 0}
							<p class="mt-2 text-sm text-fg-faint">
								{politySettlements(world, group.polity.id).length === 0
									? "No towns left - the council is dissolved."
									: "No living leadership - the council governs by custom."}
							</p>
						{/if}
					</div>
				{/each}
			</div>
		</section>

		<section class="mt-4 grid gap-4 lg:grid-cols-12">
			<div class="panel min-w-0 p-4 lg:col-span-7">
				<h2 class="section-title"><BankIcon class="h-4 w-4" aria-hidden="true" /> Polities &amp; their councils</h2>
				<div class="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
					{#each world.polities as polity}
						{const settlements = $derived(politySettlements(world, polity.id))}
						{const ruler = $derived(polity.rulerId ? personById(world, polity.rulerId) : undefined)}
						{const wars = $derived(warsInvolving(world, polity.id))}
						<article class="panel-muted min-w-0 p-3">
							<h3 class="flex items-center gap-2 text-base" style="color: {polity.color}">
								<span class="inline-block h-2.5 w-2.5 rounded-full" style="background: {polity.color}"
								></span>{polity.name}
							</h3>
							<dl class="mt-2 space-y-1 text-sm">
								{@render polityStat(
									"Treasury",
									fmt(polity.treasury),
									"Coin the council holds. Taxes and loans fill it; war, relief and public works drain it."
								)}
								{@render polityStat(
									"Tax rate",
									`${Math.round(polity.taxRate * 100)}%`,
									"The share of harvest and trade the council takes. High taxes fund the state but feed unrest."
								)}
								{@render polityStat(
									"Grain reserve",
									fmt(polity.grainReserve),
									"Grain held by the council for hungry months, war, and the release-grain edict."
								)}
								{@render polityStat(
									"Military power",
									fmt(militaryPower(world, polity.id)),
									"Numbers × skill × food logistics × fortification. It decides how wars go."
								)}
								{@render polityStat(
									"Legitimacy",
									`${Math.round(polity.legitimacy * 100)}%`,
									"How much the governed accept the council's rule. Good edicts and victories raise it; taxes, defaults and defeat lower it."
								)}
							</dl>
							<p class="mt-2 text-sm text-fg-body">
								<strong>{capitalise(polity.edict.replace("_", " "))}</strong>
								<span class="text-fg-muted">— {polity.edictReason}</span>
							</p>
							<p class="mt-1 text-xs text-fg-muted">
								{polity.laws.length} laws in force{#if polity.laws.length > 0}: {polity.laws
										.map((id) => LAW_DEFS[id].name)
										.join(" · ")}{/if}
							</p>
							<p class="mt-1 text-xs text-fg-faint">{polity.lawReason}</p>
							{#if settlements.length === 0}
								<p class="mt-1 text-xs font-medium text-error">
									Every town has been lost - the council holds no state.
								</p>
							{/if}
							{#if ruler}
								<p class="mt-1 text-xs text-fg-muted">
									Head:
									<button
										type="button"
										class="text-primary underline-offset-2 hover:underline"
										onclick={() => selectPerson(ruler.id)}>{ruler.name}</button
									>
								</p>
							{/if}
							{#if wars.length > 0}
								<p class="mt-1 text-xs font-medium text-error">At war: {wars.map((w) => w.cause).join("; ")}</p>
							{/if}
							<div class="mt-2 flex flex-wrap gap-1">
								{#each settlements as s}
									<button
										type="button"
										class="rounded-sm border border-line/20 bg-surface-3 px-1.5 py-0.5 text-xs text-fg-body hover:border-primary/60"
										onclick={() => selectSettlement(s.id)}
										aria-label={`Inspect ${s.name}`}>{s.name}</button
									>
								{:else}
									<span class="text-xs text-error">No territory remains.</span>
								{/each}
							</div>
							<p class="mt-2 text-xs text-fg-faint">
								{polityPeople(world, polity.id).filter((p) => p.isOligarch).length} oligarchs · {fmt(
									settlements.reduce((sum, s) => sum + s.population, 0)
								)} people
							</p>
						</article>
					{/each}
				</div>

				<h3 class="section-title mt-5"><ShieldIcon class="h-4 w-4" aria-hidden="true" /> Wars, live and recent</h3>
				{#if activeWars.length === 0 && world.wars.length === 0}
					<p class="mt-2 text-sm text-fg-muted">
						No wars yet. Hunger, rivalry and ambitious council heads are still deciding whether that holds.
					</p>
				{/if}
				<ul class="mt-2 space-y-2">
					{#each [...world.wars].sort((a, b) => b.startedTick - a.startedTick).slice(0, 4) as war}
						{const atk = $derived(polityById(world, war.attackerId))}
						{const def = $derived(polityById(world, war.defenderId))}
						{const target = $derived(settlementById(world, war.targetSettlementId))}
						<li class="panel-muted p-3 text-sm">
							<div class="flex flex-wrap items-baseline justify-between gap-2">
								<strong class="text-fg">
									<span style="color: {atk?.color}">{atk?.name}</span> vs
									<span style="color: {def?.color}">{def?.name}</span>
									<span
										class="ml-1 rounded-sm px-1.5 py-0.5 text-[11px] font-semibold {war.status === 'active'
											? 'bg-error/80 text-white'
											: 'bg-surface-3 text-fg-muted'}"
									>
										{war.status === "active" ? `battle ${war.battles + 1}` : "ended"}
									</span>
								</strong>
								<span class="data2 text-xs text-fg-faint"
									>{formatDate(war.startedTick)}{war.endedTick ? ` → ${formatDate(war.endedTick)}` : ""}</span
								>
							</div>
							<p class="mt-1 text-fg-muted">
								Cause: {war.cause}. Target: {target?.name ?? "—"}. Losses {fmt(war.attackerLosses)} to {fmt(
									war.defenderLosses
								)}.
								{#if war.status === "ended"}{war.outcome}{/if}
							</p>
							<div class="mt-2 grid gap-2 sm:grid-cols-2">
								{@render meter(
									`${atk?.name ?? "Attacker"} exhaustion`,
									war.attackerExhaustion / 0.18,
									`${Math.round(war.attackerExhaustion * 100)}%`
								)}
								{@render meter(
									`${def?.name ?? "Defender"} exhaustion`,
									war.defenderExhaustion / 0.18,
									`${Math.round(war.defenderExhaustion * 100)}%`
								)}
							</div>
						</li>
					{/each}
				</ul>

				<h3 class="section-title mt-5">
					<GavelIcon class="h-4 w-4" aria-hidden="true" /> Why wars are looming — tension audit
				</h3>
				<ul class="mt-2 space-y-3">
					{#each tensionPairs as pair}
						<li class="panel-muted p-3 text-sm">
							<div class="flex flex-wrap items-baseline justify-between gap-2">
								<span
									><span style="color: {pair.a.color}">{pair.a.name}</span> ↔
									<span style="color: {pair.b.color}">{pair.b.name}</span></span
								>
								<span class="data2 {pair.total >= 0.6 ? 'font-semibold text-error' : 'text-fg-muted'}"
									>tension {pair.total.toFixed(2)} / 0.60</span
								>
							</div>
							<div class="mt-2 space-y-1">
								{#each pair.factors.slice(0, 3) as factor}
									{#if factor.value > 0.001}
										<div class="flex items-center gap-2 text-xs">
											<span class="w-36 shrink-0 text-fg-muted sm:w-64 line-clamp-2 break-words" title={factor.label}
												>{factor.label}</span
											>
											<span class="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2"
												><span class="block h-full bg-accent" style="width: {pct(factor.value / 0.4)}"></span></span
											>
											<span class="data2 w-10 text-right text-fg-body">+{factor.value.toFixed(2)}</span>
										</div>
									{/if}
								{/each}
							</div>
						</li>
					{/each}
				</ul>
			</div>

			<div class="panel min-w-0 p-4 lg:col-span-5">
				<h2 class="section-title"><BankIcon class="h-4 w-4" aria-hidden="true" /> The oligarchs</h2>
				<p class="mt-1 text-xs text-fg-faint">
					Land, grain, guild shares and loyal spears, ranked by influence. Click one to read their mind.
				</p>
				<ol class="mt-3 space-y-2">
					{#each oligarchs as person}
						{const home = $derived(settlementById(world, person.settlementId))}
						{const polity = $derived(home ? polityById(world, home.polityId) : undefined)}
						<li>
							<button
								type="button"
								class="panel-interactive flex w-full gap-3 p-3 text-left"
								onclick={() => selectPerson(person.id)}
								aria-pressed={person.id === selectedPersonId}
							>
								<span aria-hidden="true" class="shrink-0 overflow-hidden rounded-sm ring-1 ring-line/20">
									<CommanderPortrait seed={portraitSeed(person.id)} alive={person.alive} size={44} />
								</span>
								<span class="min-w-0 flex-1">
									<div class="flex flex-wrap items-baseline justify-between gap-2">
										<span class="font-medium text-fg">
											{person.name}
											<span class="text-xs font-normal text-fg-faint"
												>· {home?.name ?? "?"} · {polity?.name ?? "none"}</span
											>
										</span>
										<span class="data2 text-xs text-primary">influence {person.influence.toFixed(1)}</span>
									</div>
									<div class="data2 mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-fg-muted">
										<span>wealth {fmt(person.wealth)}</span>
										<span>land {Math.round((person.estate?.land ?? 0) * 100)}%</span>
										<span>granary {fmt(person.estate?.granary ?? 0)}</span>
										<span>spears {fmt(person.estate?.loyalMilitia ?? 0)}</span>
										<span>popularity {Math.round(person.popularity * 100)}%</span>
									</div>
									<p class="mt-1 line-clamp-2 text-xs text-fg-faint italic">“{person.lastDecision}”</p>
								</span>
							</button>
						</li>
					{:else}
						<li class="text-sm text-fg-muted">
							Every oligarch is dead. The councils will find new ones; the chronicle will note it.
						</li>
					{/each}
				</ol>
			</div>
		</section>
	{:else if tab === "economy"}
		<section class="mt-4 grid gap-4 lg:grid-cols-12">
			<div class="panel min-w-0 p-4 lg:col-span-5">
				<h2 class="section-title"><BeakerIcon class="h-4 w-4" aria-hidden="true" /> Science — the race in arts</h2>
				<p class="mt-1 text-xs text-fg-faint">
					{totalMastered} technologies mastered world-wide. Councils fund scribes and priests into one focus at a time; partial
					progress already pays — agronomy feeds, metallurgy arms, irrigation blunts drought.
				</p>
				<div class="mt-3 space-y-4">
					{#each world.polities as polity}
						<div>
							<div class="flex flex-wrap items-baseline justify-between gap-2">
								<span class="font-medium text-fg">
									<span
										class="mr-1 inline-block h-2.5 w-2.5 rounded-full align-baseline"
										style="background: {polity.color}"
									></span>{polity.name}
								</span>
								<span class="data2 text-xs text-fg-muted">
									{TECH_ORDER.filter((t) => techLevel(polity, t) >= 1).length}/{TECH_ORDER.length} mastered
								</span>
							</div>
							<p class="mt-0.5 text-xs text-fg-faint">
								Researching <strong class="text-fg-body">{TECH_DEFS[polity.researchFocus].name}</strong> —
								<em>{polity.researchReason}</em>
							</p>
							<div class="mt-2 space-y-2">
								{#each TECH_ORDER.filter((t) => techLevel(polity, t) > 0 || t === polity.researchFocus).sort((a, b) => techLevel(polity, b) - techLevel(polity, a)) as tech}
									<div title={TECH_DEFS[tech].blurb}>
										{@render meter(
											TECH_DEFS[tech].name + (tech === polity.researchFocus ? " ★" : ""),
											techLevel(polity, tech),
											`${Math.round(techLevel(polity, tech) * 100)}%${techLevel(polity, tech) >= 1 ? " mastered" : ""}`
										)}
									</div>
								{/each}
							</div>
							<p class="mt-1 text-[11px] text-fg-faint">
								Unstarted: {TECH_ORDER.filter((t) => techLevel(polity, t) === 0 && t !== polity.researchFocus)
									.map((t) => TECH_DEFS[t].name)
									.join(", ") || "none"}
							</p>
						</div>
					{/each}
				</div>
			</div>

			<div class="panel min-w-0 p-4 lg:col-span-7">
				<h2 class="section-title"><BankIcon class="h-4 w-4" aria-hidden="true" /> Banks, press &amp; works</h2>
				<p class="mt-1 text-xs text-fg-faint">
					Oligarch-owned companies. Banks lend coin to councils and rivals at monthly interest; newspapers report the
					month through an editorial bias and move opinion where they are read; manufactories turn ore and timber into
					goods — and spears in wartime once metallurgy is known.
				</p>
				<ul class="mt-3 space-y-3">
					{#each liveCompanies as company}
						{const owner = $derived(personById(world, company.ownerId))}
						{const home = $derived(settlementById(world, company.homeSettlementId))}
						{const polity = $derived(polityById(world, company.polityId))}
						{const bankLoans = $derived(
							company.kind === "bank" ? world.loans.filter((l) => l.bankId === company.id) : []
						)}
						<li class="panel-muted p-3">
							<div class="flex flex-wrap items-baseline justify-between gap-2">
								<span class="font-medium text-fg">
									{#if company.kind === "bank"}
										<BankIcon class="mr-1 inline h-4 w-4 align-text-bottom" aria-hidden="true" />
									{:else if company.kind === "news"}
										<NewsIcon class="mr-1 inline h-4 w-4 align-text-bottom" aria-hidden="true" />
									{:else}
										<FactoryIcon class="mr-1 inline h-4 w-4 align-text-bottom" aria-hidden="true" />
									{/if}
									{company.name}
									<span class="text-xs font-normal text-fg-faint">
										· {company.kind === "bank" ? "bank" : company.kind === "news" ? "news outlet" : "manufactory"}
										· {home?.name ?? "?"} · {polity?.name ?? "none"}
									</span>
								</span>
								<span class="data2 text-xs text-fg-muted">coin {fmt(company.cash)}</span>
							</div>
							<div class="data2 mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-fg-muted">
								<span>owner {owner?.name ?? "?"}</span>
								{#if company.kind === "bank"}
									<span>{bankLoans.filter((l) => l.status === "active").length} active loans</span>
									<span>{fmt(bankLoans.reduce((s, l) => s + outstandingOf(l), 0))} outstanding</span>
								{:else if company.kind === "news"}
									<span>{company.newspapers.length} newspaper{company.newspapers.length === 1 ? "" : "s"}</span>
								{:else if polity}
									<span>metallurgy {Math.round(techLevel(polity, "metallurgy") * 100)}%</span>
									<span>manufacturing {Math.round(techLevel(polity, "manufacturing") * 100)}%</span>
								{/if}
							</div>
							<p class="mt-1 line-clamp-2 text-xs text-fg-faint italic">“{company.lastDecision}”</p>

							{#if company.kind === "bank" && bankLoans.length > 0}
								<ul class="mt-2 space-y-1 text-xs">
									{#each [...bankLoans].sort((a, b) => b.issuedTick - a.issuedTick).slice(0, 4) as loan}
										<li class="flex flex-wrap items-baseline justify-between gap-2">
											<span class="text-fg-body">
												{borrowerLabel(loan)} — {loan.purpose}
											</span>
											<span class="data2 text-fg-muted">
												{fmt(outstandingOf(loan))} of {fmt(loan.principal)} · {(loan.rate * 100).toFixed(1)}%/mo · {loan.status}
											</span>
										</li>
									{/each}
								</ul>
							{:else if company.kind === "bank"}
								<p class="mt-1 text-xs text-fg-faint">No loans on the books yet — it lends when a council is short.</p>
							{/if}

							{#if company.kind === "news"}
								<ul class="mt-2 space-y-2 text-xs">
									{#each company.newspapers as paper}
										<li>
											<span class="font-medium text-fg-body">{paper.name}</span>
											<span class="data2 text-fg-muted">
												· reach {Math.round(paper.reach * 100)}% · credibility {Math.round(paper.credibility * 100)}% · {biasLabel(
													paper.bias
												)} · sentiment {paper.lastSentiment >= 0 ? "+" : ""}{paper.lastSentiment.toFixed(2)}
												· {settlementById(world, paper.settlementId)?.name ?? ""}
											</span>
											{#if paper.lastHeadline}
												<p class="mt-0.5 line-clamp-2 text-fg-faint italic">{paper.lastHeadline}</p>
											{/if}
											{#if paper.ads.length > 0}
												<p class="mt-0.5 text-[11px] text-fg-muted">
													Advertisements:
													{#each paper.ads as ad, i (ad.companyId)}
														{#if i > 0}<span class="px-1 text-fg-faint" aria-hidden="true">·</span>{/if}
														<span class="text-primary-fg"
															>{companyById(world, ad.companyId)?.name ?? "a closed firm"}</span
														>
														<span class="data2 text-fg-faint">{fmt(ad.paid)}/mo</span>
													{/each}
												</p>
											{/if}
										</li>
									{/each}
								</ul>
							{/if}
						</li>
					{:else}
						<li class="text-sm text-fg-muted">No companies survive. Heirs will refound them in time.</li>
					{/each}
				</ul>
				<p class="mt-2 text-[11px] text-fg-faint">
					{activeLoans.length} active loans world-wide · {world.companies.filter((c) => c.dissolved).length} wound up · on
					an owner's death a company passes to a local heir or falls to the treasury.
				</p>
			</div>
		</section>
	{:else if tab === "people"}
		<section class="mt-4 grid gap-4 lg:grid-cols-12">
			<div class="panel min-w-0 p-4 lg:col-span-4">
				<h2 class="section-title"><PeopleIcon class="h-4 w-4" aria-hidden="true" /> Notable inhabitants</h2>
				<label class="field-label mt-3" for="person-search"
					>Search the living
					<input
						id="person-search"
						class="field-control mt-1 min-h-10 w-full px-2 py-1 text-sm"
						type="search"
						placeholder="Name…"
						bind:value={personSearch}
						autocomplete="off"
					/>
				</label>
				<ul class="mt-2 max-h-[420px] space-y-1 overflow-y-auto pr-1">
					{#each filteredPeople as person}
						{const home = $derived(settlementById(world, person.settlementId))}
						<li>
							<button
								type="button"
								class="flex w-full items-baseline justify-between gap-2 rounded-sm border border-transparent px-2 py-1.5 text-left text-sm hover:border-line/20 hover:bg-surface-3 {person.id ===
								selectedPersonId
									? 'border-primary/60 bg-surface-3'
									: ''}"
								onclick={() => selectPerson(person.id)}
								aria-pressed={person.id === selectedPersonId}
							>
								<span class="font-medium text-fg-body"
									>{person.name}{#if person.isOligarch}
										<span class="text-primary">◆</span>{/if}</span
								>
								<span class="text-xs text-fg-faint">{person.role} · {home?.name ?? ""} · {person.age}</span>
							</button>
						</li>
					{:else}
						<li class="px-2 py-1 text-sm text-fg-faint">Nobody living matches that name.</li>
					{/each}
				</ul>
				{#if personSearch.trim() !== ""}
					<p class="mt-1 text-xs text-fg-faint">
						Showing matches among the living; the dead remain in the chronicle below.
					</p>
				{/if}
			</div>

			<div class="panel min-w-0 p-4 lg:col-span-8">
				<h2 class="section-title"><BookIcon class="h-4 w-4" aria-hidden="true" /> A mind, audited</h2>
				{#if selectedPerson}
					{const person = $derived(selectedPerson)}
					{const home = $derived(settlementById(world, person.settlementId))}
					{const mood = $derived(temperamentOf(person))}
					{const faction = $derived(factionOf(person))}
					<div class="mt-3 flex flex-wrap items-start justify-between gap-3">
						<span aria-hidden="true" class="shrink-0 overflow-hidden rounded-sm ring-1 ring-line/20">
							<CommanderPortrait seed={portraitSeed(person.id)} alive={person.alive} size={72} />
						</span>
						<div class="min-w-0 flex-1">
							<h3 class="text-xl text-heading">
								{person.name}
								{#if person.isOligarch}<span class="text-sm text-primary">◆ oligarch</span>{/if}
							</h3>
							{#if leaderTitleByPerson.has(person.id)}
								<p class="text-sm font-medium text-primary">{leaderTitleByPerson.get(person.id)}</p>
							{/if}
							<p class="text-sm text-fg-muted capitalize">
								{person.role} · age {person.age} · {#if home}<button
										type="button"
										class="text-primary underline-offset-2 hover:underline"
										onclick={() => selectSettlement(home.id)}>{home.name}</button
									>{/if}
							</p>
							<p class="mt-2 max-w-xl text-sm text-fg-body"><strong>Goal:</strong> {person.lastGoal}</p>
							<p class="mt-1 max-w-xl text-sm text-fg-muted italic">“{person.lastDecision}”</p>
						</div>
						<div class="grid grid-cols-3 gap-2 text-center">
							{@render stat("Wealth", fmt(person.wealth))}
							{@render stat("Health", `${Math.round(person.health * 100)}%`)}
							{@render stat("Popularity", `${Math.round(person.popularity * 100)}%`)}
						</div>
					</div>

					<div class="mt-4 grid gap-4 md:grid-cols-3">
						<div class="space-y-2.5">
							<h4 class="section-title">Needs</h4>
							{@render meter("Food", person.needs.food, `${Math.round(person.needs.food * 100)}%`)}
							{@render meter("Safety", person.needs.safety, `${Math.round(person.needs.safety * 100)}%`)}
							{@render meter("Income", person.needs.income, `${Math.round(person.needs.income * 100)}%`)}
							{@render meter("Status", person.needs.status, `${Math.round(person.needs.status * 100)}%`)}
						</div>
						<div class="space-y-2.5">
							<h4 class="section-title">Traits</h4>
							<p class="text-xs text-fg-muted">
								<span
									class={[
										"font-medium",
										mood === "kind" ? "text-positive-fg" : mood === "bold" ? "text-primary" : "text-fg-body"
									]}>{TEMPERAMENT_LABEL[mood]}</span
								>
								- {TEMPERAMENT_BLURB[mood]}
							</p>
							<p class="text-xs text-fg-muted">
								<span
									class={faction === "hearth"
										? "font-medium text-positive-fg"
										: faction === "banner"
											? "font-medium text-primary"
											: "font-medium text-politics-fg"}>{FACTION_LABEL[faction]}</span
								>
								- {FACTION_BLURB[faction]}
							</p>
							{@render meter("Ambition", person.traits.ambition, person.traits.ambition.toFixed(2))}
							{@render meter("Greed", person.traits.greed, person.traits.greed.toFixed(2))}
							{@render meter("Compassion", person.traits.compassion, person.traits.compassion.toFixed(2))}
							{@render meter("Caution", person.traits.caution, person.traits.caution.toFixed(2))}
						</div>
						<div class="space-y-2.5">
							<h4 class="section-title">Skills</h4>
							{@render meter("Farming", person.skills.farming, person.skills.farming.toFixed(2))}
							{@render meter("Trade", person.skills.trade, person.skills.trade.toFixed(2))}
							{@render meter("Warfare", person.skills.warfare, person.skills.warfare.toFixed(2))}
							{@render meter("Craft", person.skills.craft, person.skills.craft.toFixed(2))}
							{@render meter("Administration", person.skills.admin, person.skills.admin.toFixed(2))}
						</div>
					</div>

					<div class="mt-5 grid gap-4 lg:grid-cols-2">
						<div>
							<h4 class="section-title"><GlobeIcon class="h-4 w-4" aria-hidden="true" /> What they believe</h4>
							<div class="mt-2 overflow-x-auto">
								<table class="w-full text-sm">
									<thead
										><tr class="text-left text-xs text-fg-faint"
											><th class="py-1 pr-2 font-medium">Place</th><th class="py-1 pr-2 font-medium">Believed price</th
											><th class="py-1 pr-2 font-medium">Actual</th><th class="py-1 pr-2 font-medium">Safety</th><th
												class="py-1 font-medium">Confidence</th
											></tr
										></thead
									>
									<tbody>
										{#each personOptions as option}
											{const target = $derived(settlementById(world, option.settlementId))}
											{#if target}
												<tr
													class="border-t border-line/10 {option.settlementId === person.settlementId
														? 'text-fg'
														: 'text-fg-muted'}"
												>
													<td class="py-1 pr-2 font-medium"
														>{target.name}{#if option.settlementId === person.settlementId}
															(home){/if}</td
													>
													<td class="data2 py-1 pr-2">{option.beliefPrice.toFixed(1)}</td>
													<td class="data2 py-1 pr-2">{target.priceFood.toFixed(1)}</td>
													<td class="data2 py-1 pr-2">{Math.round(option.safety * 100)}%</td>
													<td class="data2 py-1">{Math.round(option.confidence * 100)}%</td>
												</tr>
											{/if}
										{/each}
									</tbody>
								</table>
							</div>
							<p class="mt-1 text-xs text-fg-faint">
								Decisions act on the believed column. Rumour travels with grain caravans — and lags behind hunger.
							</p>
						</div>
						<div>
							<h4 class="section-title"><HandshakeIcon class="h-4 w-4" aria-hidden="true" /> Bonds &amp; grudges</h4>
							<ul class="mt-2 space-y-1 text-sm">
								{#each Object.entries(person.relationships)
									.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
									.slice(0, 8) as [otherId, trust]}
									{const other = $derived(personById(world, otherId))}
									{#if other}
										<li class="flex items-baseline justify-between gap-2">
											<button
												type="button"
												class="text-fg-body underline-offset-2 hover:text-primary hover:underline"
												onclick={() => selectPerson(other.id)}>{other.name}</button
											>
											<span class="data2 text-xs {trust >= 0 ? 'text-success' : 'text-error'}"
												>{trust >= 0 ? "+" : ""}{(trust * 100).toFixed(0)} trust</span
											>
										</li>
									{/if}
								{:else}
									<li class="text-fg-faint">No recorded bonds.</li>
								{/each}
							</ul>
							{#if person.estate}
								<div class="panel-muted mt-3 grid grid-cols-2 gap-2 p-3 text-sm sm:grid-cols-4">
									{@render stat("Land", `${Math.round(person.estate.land * 100)}%`)}
									{@render stat("Granary", fmt(person.estate.granary))}
									{@render stat("Guild shares", String(Math.round(person.estate.guildShares)))}
									{@render stat("Loyal spears", fmt(person.estate.loyalMilitia))}
								</div>
							{/if}
							<ul class="mt-3 space-y-1 text-sm">
								{#each companiesOwnedBy(world, person.id) as company}
									<li class="flex items-baseline justify-between gap-2">
										<span class="text-fg-body"
											>{company.kind === "bank" ? "🏦" : company.kind === "news" ? "📰" : "🏭"} {company.name}</span
										>
										<span class="data2 text-xs text-fg-muted">coin {fmt(company.cash)}</span>
									</li>
								{:else}
									<li class="text-xs text-fg-faint">Owns no bank, paper or works.</li>
								{/each}
							</ul>
						</div>
					</div>
				{:else}
					<p class="mt-3 text-sm text-fg-muted">
						Pick a notable inhabitant — an oligarch, say — and audit their needs, traits, skills, beliefs and grudges.
						Then run the world and watch the decision change.
					</p>
					<div class="mt-3 flex flex-wrap gap-2">
						{#each oligarchs.slice(0, 3) as person}
							<Button
								type="button"
								variant="secondary"
								size="sm"
								class="min-h-10"
								onclick={() => selectPerson(person.id)}
							>
								{person.name}
							</Button>
						{/each}
					</div>
				{/if}
			</div>
		</section>
	{:else if tab === "court"}
		<PlayerCourt {world} {accountId} {shared} onJoin={courtJoin} onAction={courtAction} onLeave={courtLeave} />
	{:else if tab === "history"}
		<section class="panel mt-4 p-4">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<h2 class="section-title">
					<HistoryIcon class="h-4 w-4" aria-hidden="true" /> The long view — charts &amp; map replay
				</h2>
				<span class="data2 text-sm text-fg-muted">
					{scrubTick === null ? "Live" : "Viewing"} · {formatDate(viewTick)}
				</span>
			</div>

			<div class="mt-3 flex flex-wrap items-center gap-2">
				<Button
					type="button"
					variant="secondary"
					size="sm"
					class="min-h-10"
					icon={replaying ? PauseIcon : PlayIcon}
					aria-pressed={replaying}
					onclick={toggleReplay}
				>
					{replaying ? "Pause replay" : "Replay history"}
				</Button>
				<input
					id="history-scrub"
					class="min-w-40 flex-1 accent-primary"
					type="range"
					min="0"
					max={world.tick}
					step="30"
					value={viewTick}
					disabled={world.tick < 30}
					aria-label="Scrub through recorded history by month"
					oninput={(e) => {
						stopReplay();
						const v = Number(e.currentTarget.value);
						scrubTick = v >= world.tick ? null : v;
					}}
				/>
				<Button
					type="button"
					variant="secondary"
					size="sm"
					class="min-h-10"
					disabled={world.tick < 30}
					onclick={() => {
						stopReplay();
						scrubTick = 0;
					}}
				>
					Founding
				</Button>
				<Button
					type="button"
					variant="secondary"
					size="sm"
					class="min-h-10"
					disabled={scrubTick === null}
					onclick={() => {
						stopReplay();
						scrubTick = null;
					}}
				>
					Live
				</Button>
			</div>
			<p class="mt-1 text-xs text-fg-faint">
				Drag through the months: charts stop at the chosen date, and the map below shows who held each town, how big it
				was, which wars were burning and what had just happened there. The detail panels elsewhere always show today.
			</p>

			<div class="mt-4 grid gap-4 lg:grid-cols-12">
				<div class="grid content-start gap-3 lg:col-span-5">
					{@render chartCard(
						"Population & grain stock",
						lastChartStat ? `${fmt(lastChartStat.population)} souls` : "—",
						popChart,
						"#c08a2d",
						"Population",
						foodChart,
						"#7fa3c0",
						"Grain in granaries",
						"Each line on its own scale. Monthly reckoning since the founding."
					)}
					{@render chartCard(
						"Births & deaths",
						lastChartStat ? `+${fmt(lastChartStat.births)} / −${fmt(lastChartStat.deaths)}` : "—",
						birthsChart,
						"#7fb069",
						"Births per month",
						deathsChart,
						"#b23b3b",
						"Deaths per month",
						"Famine, plague and war show up here first."
					)}
					{@render chartCard(
						"Unrest & schooling",
						lastChartStat
							? `${Math.round(lastChartStat.unrest * 100)}% restless · ${Math.round(lastChartStat.education * 100)}% schooled`
							: "—",
						unrestChart,
						"#b23b3b",
						"Unrest",
						educationChart,
						"#2a9d8f",
						"Can read & reckon",
						"Hungry, taxed and crowded towns smoulder; schools are the slow cure."
					)}
					{@render chartCard(
						"Treasuries",
						lastChartStat ? `${fmt(lastChartStat.treasury)} coin` : "—",
						treasuryChart,
						"#c29a2d",
						"All councils combined",
						"",
						"",
						"",
						"War chests drain in wartime and refill in peace — law and harvest permitting."
					)}
				</div>

				<div class="lg:col-span-7">
					<!-- Atlas plate: the map as a printed survey sheet. -->
					<figure class="paper rounded-sm p-3 sm:p-4">
						<figcaption class="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/30 pb-2">
							<span class="font-serif text-lg leading-none">
								Plate {toRoman(Math.floor(viewTick / 360) + 1)} · The marches
							</span>
							<span class="font-mono text-[10px] tracking-[0.16em] text-fg-muted uppercase">
								{formatDate(viewTick)}
							</span>
						</figcaption>
						<div class="relative mt-2 aspect-[10/8] w-full overflow-hidden border border-line/40 sm:aspect-[10/7]">
							<svg
								class="absolute inset-0 h-full w-full"
								viewBox="0 0 100 100"
								preserveAspectRatio="none"
								aria-hidden="true"
							>
								{#each viewWarLines as line}
									<line
										x1={line.ax}
										y1={line.ay}
										x2={line.bx}
										y2={line.by}
										stroke="#e0655a"
										stroke-opacity="0.85"
										stroke-width="0.7"
									/>
								{/each}
							</svg>
							<span
								class="pointer-events-none absolute top-1.5 right-2 font-serif text-[10px] tracking-[0.2em] uppercase opacity-70"
								aria-hidden="true">N ↑</span
							>
							{#each viewSettlements as view}
								{const polity = $derived(polityById(world, view.polityId))}
								{const eventCount = $derived(viewEventCounts.get(view.settlement.id) ?? 0)}
								<button
									type="button"
									class="group absolute z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-0.5 rounded-sm px-1 py-0.5 focus:ring-2 focus:ring-primary focus:outline-none"
									style="left: {view.settlement.x}%; top: {view.settlement.y}%"
									aria-label={`Inspect ${view.settlement.name} as of ${formatDate(viewTick)}, population ${fmt(view.population)}`}
									aria-pressed={view.settlement.id === selectedSettlementId}
									onclick={() => selectSettlement(view.settlement.id)}
									title={`${view.settlement.name} — ${fmt(view.population)} souls, ${polity?.name ?? "unclaimed"}${eventCount > 0 ? `, ${eventCount} recent events` : ""}`}
								>
									<span class="relative">
										<span
											class="block rounded-full border-2 border-black/40 shadow"
											style="background: {polity?.color ?? '#888'}; width: {Math.max(
												10,
												Math.min(26, 8 + view.population / 320)
											)}px; height: {Math.max(10, Math.min(26, 8 + view.population / 320))}px"
										></span>
										{#if eventCount > 0}
											<span
												class="absolute -top-1.5 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-warning px-0.5 text-[9px] font-bold text-warning-content"
												>{eventCount}</span
											>
										{/if}
									</span>
									<span
										class="max-w-24 truncate text-[11px] leading-tight font-medium text-fg-body drop-shadow sm:max-w-none sm:text-xs"
									>
										{view.settlement.name}
									</span>
								</button>
							{/each}
						</div>
						<div class="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
							<div class="flex items-center gap-1.5 font-mono text-[9px] tracking-[0.14em] text-fg-muted uppercase">
								<span>Survey</span>
								<span class="relative block h-2 w-28 border-x border-b border-line/60" aria-hidden="true">
									<span class="absolute inset-y-0 left-1/4 border-l border-line/40"></span>
									<span class="absolute inset-y-0 left-1/2 border-l border-line/40"></span>
									<span class="absolute inset-y-0 left-3/4 border-l border-line/40"></span>
								</span>
								<span>0–100</span>
							</div>
							<div class="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[9px] tracking-[0.1em] text-fg-muted uppercase">
								{#each world.polities as polity (polity.id)}
									<span class="flex items-center gap-1">
										<span class="size-2 rounded-full" style="background: {polity.color}" aria-hidden="true"></span>
										<span class="max-w-24 truncate">{polity.name}</span>
									</span>
								{/each}
							</div>
						</div>
						<p class="mt-2 border-t border-line/20 pt-2 text-[11px] leading-relaxed text-fg-muted">
							The marches as of <span class="data">{formatDate(viewTick)}</span>: colour is the owning polity then, dot
							size its population then, red lines the wars burning then, amber badges events recorded there in the
							previous quarter. Click a town to audit it today.
						</p>
					</figure>

					<div class="panel-muted mt-3 p-3">
						<div class="section-title mb-2">Recorded events per year</div>
						{#if eventsPerYear.length > 0}
							<div class="flex h-28 items-end gap-1" aria-hidden="true">
								{#each eventsPerYear as year}
									<div
										class="min-w-1 flex-1 rounded-t-sm"
										style="height: {Math.max(3, (year.total / maxEventsPerYear) * 100)}%; background: {categoryHex[
											year.dominant
										]}"
										title={`Year ${year.year + 1}: ${year.total} events, mostly ${year.dominant}`}
									></div>
								{/each}
							</div>
							<div class="mt-1 flex justify-between text-[11px] text-fg-faint">
								<span>Year {eventsPerYear[0].year + 1}</span>
								<span>colour = dominant kind of events</span>
								<span>Year {eventsPerYear.at(-1)!.year + 1}</span>
							</div>
						{:else}
							<p class="text-sm text-fg-faint">Nothing recorded yet.</p>
						{/if}
					</div>
				</div>
			</div>
		</section>
	{:else}
		<section class="panel mt-4 p-4">
			<div class="flex flex-wrap items-end justify-between gap-3 border-b border-line/15 pb-3">
				<div>
					<p class="font-mono text-[10px] tracking-[0.28em] text-fg-faint uppercase">
						Recorded history · Liber annalium
					</p>
					<h2 class="mt-0.5 font-serif text-2xl leading-tight text-heading">The Chronicle</h2>
				</div>
				<div class="flex flex-wrap items-center gap-2">
					<input
						id="history-search"
						class="field-control min-h-10 min-w-44 px-2 py-1 text-sm"
						type="search"
						placeholder="Search the chronicle…"
						bind:value={historySearch}
						aria-label="Search recorded history by text"
					/>
					<Button
						type="button"
						variant="ghost"
						size="sm"
						class="min-h-10"
						icon={DownloadIcon}
						onclick={exportHistoryCsv}
					>
						Events CSV
					</Button>
				</div>
			</div>
			<div class="mt-2 flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter events by category">
				<button
					type="button"
					class="min-h-10 rounded-sm border px-2 py-1 text-xs font-semibold transition-colors {historyFilter === 'all'
						? 'border-primary/60 bg-primary/15 text-fg'
						: 'border-line/20 bg-surface-3 text-fg-muted hover:border-primary/40 hover:text-fg'}"
					aria-pressed={historyFilter === "all"}
					onclick={() => (historyFilter = "all")}
				>
					All events
				</button>
				{#each categoriesPresent as category}
					<button
						type="button"
						class="flex min-h-10 items-center gap-1.5 rounded-sm border px-2 py-1 text-xs font-semibold transition-colors {historyFilter ===
						category.id
							? 'border-primary/60 bg-primary/15 text-fg'
							: 'border-line/20 bg-surface-3 text-fg-muted hover:border-primary/40 hover:text-fg'}"
						aria-pressed={historyFilter === category.id}
						onclick={() => (historyFilter = category.id)}
					>
						<span
							class="inline-block h-2 w-2 rounded-full"
							style="background: {categoryHex[category.id]}"
							aria-hidden="true"
						></span>
						{category.label}
					</button>
				{/each}
			</div>
			<ol class="paper mt-3 px-4 py-4 sm:px-6">
				{#each historyFiltered as event, i}
					{const year = $derived(eventYear(event.tick))}
					{const startsYear = $derived(i === 0 || eventYear(historyFiltered[i - 1]?.tick ?? event.tick) !== year)}
					{#if startsYear}
						<li class="flex items-baseline justify-between gap-3 border-b border-line/40 pt-5 pb-1.5 first:pt-0">
							<h3 class="font-serif text-xl leading-none">Anno {toRoman(year)}</h3>
							<span class="font-mono text-[10px] tracking-[0.2em] text-fg-muted uppercase">Year {year}</span>
						</li>
					{/if}
					<li
						class="grid gap-x-4 gap-y-1 border-b border-line/15 py-2.5 last:border-b-0 sm:grid-cols-[7rem_minmax(0,1fr)]"
					>
						<div class="font-mono text-[10px] tracking-[0.14em] text-fg-muted uppercase">
							<div>{formatDateShort(event.tick)}</div>
							<div class="mt-0.5 flex items-center gap-1.5 text-[9px]">
								<span
									class="inline-block size-1.5 rounded-full"
									style="background: {categoryHex[event.category]}"
									aria-hidden="true"
								></span>
								{event.category}
							</div>
						</div>
						<div class="min-w-0 {startsYear ? 'drop-cap' : ''}">
							<button
								type="button"
								class="text-left font-medium text-fg underline-offset-2 hover:underline disabled:no-underline"
								disabled={!event.settlementId && !event.personId}
								onclick={() => {
									stopReplay();
									scrubTick = event.tick;
									if (event.personId) selectPerson(event.personId);
									else if (event.settlementId) selectSettlement(event.settlementId);
								}}>{event.title}</button
							>
							<p class="mt-0.5 font-serif text-[13px] leading-relaxed text-fg-soft [hyphens:auto] [text-align:justify]">
								{event.summary}
							</p>
						</div>
					</li>
				{:else}
					<li class="py-3 text-sm text-fg-faint">
						{historySearch.trim() !== "" || historyFilter !== "all"
							? "Nothing matches. Loosen the search or pick another category."
							: "Nothing recorded yet — run the world and history will oblige."}
					</li>
				{/each}
			</ol>
			<p class="mt-2 text-xs text-fg-faint">
				Dates use the Chronicle calendar: twelve 30-day months, three-month seasons. Click an event linked to a place or
				person to jump to them — and to set the replay map above to its date.
			</p>
		</section>
	{/if}

	{#if shortcutsOpen}
		<div class="modal modal-open z-5003">
			<div class="modal-backdrop" onclick={() => (shortcutsOpen = false)} role="presentation"></div>
			<div
				bind:this={shortcutBox}
				class="modal-box panel rounded-sm outline-none"
				role="dialog"
				aria-modal="true"
				aria-labelledby="shortcut-help-title"
				tabindex="-1"
			>
				<div class="flex items-start justify-between gap-3">
					<h2 id="shortcut-help-title" class="section-title">
						<BookIcon class="h-4 w-4" aria-hidden="true" /> Keyboard shortcuts
					</h2>
					<IconButton
						type="button"
						icon={DismissIcon}
						label="Close shortcut help"
						variant="ghost"
						size="sm"
						shape="square"
						class="size-10"
						onclick={() => (shortcutsOpen = false)}
					/>
				</div>
				<dl class="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
					{#each SHORTCUTS as row}
						<div class="flex items-baseline justify-between gap-3 border-b border-line/10 pb-1.5">
							<dt class="text-fg-muted">{row.label}</dt>
							<dd class="shrink-0"><kbd class="kbd kbd-sm">{row.keys}</kbd></dd>
						</div>
					{/each}
				</dl>
				<p class="mt-4 text-xs text-fg-faint">
					Sections in order: 1 World · 2 Powers · 3 Economy · 4 People · 5 Court · 6 History · 7 Chronicle. Shortcuts
					stay out of the way while you type in a field.
				</p>
			</div>
		</div>
	{/if}

	<!-- Colophon: the imprint line of the volume. -->
	<footer class="mt-6 border-t border-line/15 pt-3 pb-2 text-center">
		<p class="font-serif text-[13px] text-fg-muted">Chronicle · a deterministic civilization</p>
		<p class="mt-1 font-mono text-[9px] tracking-[0.18em] text-fg-faint uppercase">
			Printed by the deterministic engine · same seed, same history, every time ·
			<span class="data">{formatDate(world.tick)}</span>
		</p>
		<p class="mt-0.5 font-mono text-[9px] tracking-[0.18em] text-fg-faint uppercase">
			Seed “{world.seed}” · state {hash} · set in DM Serif Display &amp; JetBrains Mono
		</p>
	</footer>
</div>
