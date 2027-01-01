<!-- src/lib/component/battle/BattleConsole.svelte -->
<!-- Battle console: operational globe, canvas topo map, tactical squad view,
     scenario editor, after-action report and help. The heavy map layers are
     canvases that idle when nothing moves; this component only holds state. -->
<script lang="ts">
	import { onMount } from "svelte";
	import { fly } from "svelte/transition";
	import { prefersReducedMotion } from "svelte/motion";
	import { Button } from "#lib/component/ui/index.js";
	import FluentGlobe20Regular from "~icons/fluent/globe-20-regular";
	import FluentMap20Regular from "~icons/fluent/map-20-regular";
	import FluentNavigation20Filled from "~icons/fluent/navigation-20-filled";
	import FluentRoad20Regular from "~icons/fluent/road-20-regular";
	import FluentAirplane20Regular from "~icons/fluent/airplane-20-regular";
	import FluentTarget20Regular from "~icons/fluent/target-20-regular";
	import FluentAdd20Filled from "~icons/fluent/add-20-filled";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import FluentQuestion20Filled from "~icons/fluent/question-20-filled";
	import FluentArrowClockwise20Filled from "~icons/fluent/arrow-clockwise-20-filled";
	import FluentArrowUndo20Filled from "~icons/fluent/arrow-undo-20-filled";
	import FluentPlay20Filled from "~icons/fluent/play-20-filled";
	import FluentPause20Filled from "~icons/fluent/pause-20-filled";
	import FluentStep20Filled from "~icons/fluent/step-20-filled";
	import FluentFullScreenMaximize20Filled from "~icons/fluent/full-screen-maximize-20-filled";
	import FluentFullScreenMinimize20Filled from "~icons/fluent/full-screen-minimize-20-filled";
	import FluentDismiss20Regular from "~icons/fluent/dismiss-20-regular";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import BattleGlobe from "./BattleGlobe.svelte";
	import BattleMap from "./BattleMap.svelte";
	import BattleMapLibre from "./BattleMapLibre.svelte";
	import BattleTactical from "./BattleTactical.svelte";
	import BattleSidebar from "./BattleSidebar.svelte";
	import ScenarioEditor from "./ScenarioEditor.svelte";
	import { loadBakedSector } from "./battle-sector";
	import {
		POSTURES,
		afterActionObservations,
		buildBattleMapModel,
		buildEnvironment,
		buildTurnLog,
		catalogFor,
		globeMarkers,
		latestCombatResult,
		parseScenario,
		scenarioUnitFrom,
		serializeScenario,
		turnState,
		type BakedSector,
		type BattleMapInput,
		type CatalogUnit,
		type MapOverrides,
		type Posture,
		type ScenarioUnit,
		type SceneOrder,
		type Side,
		type TacticalGeography
	} from "#lib/tactical/index.js";
	import type { Pt } from "#lib/tactical/geo.js";

	interface Props {
		battle: BattleMapInput["battle"];
		attacker: BattleMapInput["attacker"];
		defender: BattleMapInput["defender"];
		rounds: BattleMapInput["rounds"];
		conditions: BattleMapInput["conditions"];
		forecast?: BattleMapInput["forecast"];
		geography: TacticalGeography;
		viewerSide?: Side | null;
		regionName: string;
	}

	let {
		battle,
		attacker,
		defender,
		rounds,
		conditions,
		forecast,
		geography,
		viewerSide = null,
		regionName
	}: Props = $props();

	type Mode = "globe" | "map" | "tactical";
	type MapStyle = "topo" | "terrain" | "roads";

	let mode = $state<Mode>("globe");
	let mapStyle = $state<MapStyle>("topo");
	let mapEngine = $state<"canvas" | "maplibre">("canvas");
	let sector = $state<BakedSector | null>(null);
	let sectorLoading = $state(true);
	let showAir = $state(false);
	let showRange = $state(false);
	let fullscreen = $state(false);
	let editorOpen = $state(false);
	let aarOpen = $state(false);
	let helpOpen = $state(false);
	let playing = $state(false);
	let speed = $state(1);
	let viewRound = $state<number | null>(null);
	let showResult = $state(true);
	let selectedKey = $state<string | null>(null);
	let marchKey = $state<string | null>(null);

	let postures = $state<Record<string, Posture>>({});
	let marches = $state<Record<string, Pt>>({});
	let sceneOrders = $state<Record<string, SceneOrder>>({});
	let scenarioUnits = $state<ScenarioUnit[]>([]);
	let scenarioCounter = 0;
	let history = $state<
		{
			postures: Record<string, Posture>;
			marches: Record<string, Pt>;
			sceneOrders: Record<string, SceneOrder>;
			scenarioUnits: ScenarioUnit[];
		}[]
	>([]);
	let toast = $state<string | null>(null);
	let toastTimer: ReturnType<typeof setTimeout> | null = null;
	let playTimer: ReturnType<typeof setTimeout> | null = null;

	const env = $derived(buildEnvironment(geography, sector));
	const input = $derived<BattleMapInput>({
		battle,
		attacker,
		defender,
		rounds,
		conditions,
		forecast: forecast ?? null,
		geography,
		viewerSide
	});
	const overrides = $derived<MapOverrides>({ postures, marches, sceneOrders, scenarioUnits });
	const model = $derived(buildBattleMapModel(input, env, overrides));
	const markers = $derived(globeMarkers(model, selectedKey));
	const sortedRounds = $derived([...rounds].sort((a, b) => a.number - b.number));
	const result = $derived(latestCombatResult(input, viewRound));
	const turn = $derived(turnState(input));
	const logs = $derived(buildTurnLog(input));
	const currentRound = $derived(viewRound ?? sortedRounds[sortedRounds.length - 1]?.number ?? null);
	const observations = $derived(afterActionObservations(model, sortedRounds));
	const showSidebar = $derived(mode !== "tactical");
	const ourSide: Side = $derived(viewerSide ?? "defender");

	const attackerStanding = $derived(
		attacker.strength ?? attacker.formations.filter((f) => !f.destroyed).reduce((s, f) => s + f.strength, 0)
	);
	const defenderStanding = $derived(
		defender.strength ?? defender.formations.filter((f) => !f.destroyed).reduce((s, f) => s + f.strength, 0)
	);
	const attackerCount = $derived(attacker.formations.filter((f) => !f.destroyed).length);
	const defenderCount = $derived(defender.formations.filter((f) => !f.destroyed).length);
	const attackerHeld = $derived(model.objectives.filter((o) => o.owner === "attacker").length);
	const defenderHeld = $derived(model.objectives.filter((o) => o.owner === "defender").length);
	const totalStrength = $derived(attackerStanding + defenderStanding);
	const attackerShare = $derived(totalStrength > 0 ? Math.round((attackerStanding / totalStrength) * 100) : 50);

	function flash(message: string) {
		toast = message;
		if (toastTimer) clearTimeout(toastTimer);
		toastTimer = setTimeout(() => (toast = null), 2800);
	}

	function snapshot() {
		return {
			postures: { ...postures },
			marches: { ...marches },
			sceneOrders: { ...sceneOrders },
			scenarioUnits: [...scenarioUnits]
		};
	}

	function pushHistory() {
		history = [...history.slice(-19), snapshot()];
	}

	function undo() {
		const prev = history[history.length - 1];
		if (!prev) return;
		history = history.slice(0, -1);
		postures = prev.postures;
		marches = prev.marches;
		sceneOrders = prev.sceneOrders;
		scenarioUnits = prev.scenarioUnits;
		marchKey = null;
		flash("Undid the last change");
	}

	function setPosture(key: string, posture: Posture) {
		const u = model.units.find((x) => x.key === key);
		if (!u || u.destroyed) return;
		pushHistory();
		postures = { ...postures, [key]: posture };
		selectedKey = key;
		if (posture === "march") {
			marchKey = key;
		} else if (marchKey === key) {
			marchKey = null;
		}
		flash(`${u.name}: ${POSTURES[posture].label} posture`);
	}

	function startMarch(key: string) {
		selectedKey = key;
		marchKey = key;
	}

	function setMarchTarget(key: string, point: Pt) {
		const u = model.units.find((x) => x.key === key);
		pushHistory();
		marches = { ...marches, [key]: point };
		marchKey = null;
		flash(`${u?.name ?? "Unit"}: March target set along the road network`);
	}

	function handleMapSelect(key: string | null) {
		selectedKey = key;
		if (marchKey && key !== marchKey) marchKey = null;
	}

	function setOrder(key: string, order: SceneOrder) {
		const u = model.units.find((x) => x.key === key);
		if (!u) return;
		pushHistory();
		sceneOrders = { ...sceneOrders, [key]: order };
		if (order === "hunt" && u.posture !== "attack") postures = { ...postures, [key]: "attack" };
		if ((order === "garrison" || order === "stop" || order === "hold_fire") && u.posture !== "defend") {
			postures = { ...postures, [key]: "defend" };
			if (marchKey === key) marchKey = null;
		}
		flash(`${u.name}: ${order.replace("_", " ")} order`);
	}

	function addScenarioUnit(unit: CatalogUnit, side: Side) {
		pushHistory();
		const su = scenarioUnitFrom(unit, side, ++scenarioCounter);
		scenarioUnits = [...scenarioUnits, su];
		selectedKey = su.key;
		flash(`Added ${unit.name} to ${side === "defender" ? defender.name : attacker.name}`);
	}

	function addNation(nation: string, side: Side) {
		const list = catalogFor(nation);
		if (!list.length) return;
		pushHistory();
		const added = list.map((unit) => scenarioUnitFrom(unit, side, ++scenarioCounter));
		scenarioUnits = [...scenarioUnits, ...added];
		flash(`Added ${added.length} ${nation} formations to ${side === "defender" ? defender.name : attacker.name}`);
	}

	function removeScenarioUnit(key: string) {
		pushHistory();
		scenarioUnits = scenarioUnits.filter((u) => u.key !== key);
		const nextPostures = { ...postures };
		const nextMarches = { ...marches };
		const nextOrders = { ...sceneOrders };
		delete nextPostures[key];
		delete nextMarches[key];
		delete nextOrders[key];
		postures = nextPostures;
		marches = nextMarches;
		sceneOrders = nextOrders;
		if (selectedKey === key) selectedKey = null;
		if (marchKey === key) marchKey = null;
	}

	function resetScenario() {
		pushHistory();
		postures = {};
		marches = {};
		sceneOrders = {};
		scenarioUnits = [];
		selectedKey = null;
		marchKey = null;
		viewRound = null;
		playing = false;
		if (playTimer) clearTimeout(playTimer);
		flash("Scenario reset");
	}

	function saveScenario() {
		const text = serializeScenario({
			battleId: battle.id,
			regionId: battle.regionId,
			postures,
			marches,
			sceneOrders,
			scenarioUnits
		});
		const blob = new Blob([text], { type: "application/json" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `battle-${battle.id}-scenario.json`;
		document.body.appendChild(a);
		a.click();
		a.remove();
		setTimeout(() => URL.revokeObjectURL(url), 1500);
		flash("Scenario saved to JSON");
	}

	async function loadScenario(file: File) {
		try {
			const text = await file.text();
			const parsed = parseScenario(text);
			if (!parsed) {
				flash("Could not read that scenario JSON");
				return;
			}
			pushHistory();
			postures = parsed.postures;
			marches = parsed.marches;
			sceneOrders = parsed.sceneOrders;
			scenarioUnits = parsed.scenarioUnits;
			scenarioCounter += parsed.scenarioUnits.length + 1;
			selectedKey = null;
			marchKey = null;
			editorOpen = true;
			flash(`Loaded ${parsed.scenarioUnits.length} scenario unit${parsed.scenarioUnits.length === 1 ? "" : "s"}`);
		} catch {
			flash("Could not read that scenario JSON");
		}
	}

	// ── Timeline playback ───────────────────────────────────────────────────
	function stopPlayback() {
		playing = false;
		if (playTimer) clearTimeout(playTimer);
		playTimer = null;
	}

	function scheduleNext() {
		if (playTimer) clearTimeout(playTimer);
		playTimer = setTimeout(
			() => {
				if (!playing) return;
				const list = sortedRounds;
				const idx = list.findIndex((r) => r.number === viewRound);
				if (idx < 0 || idx >= list.length - 1) {
					stopPlayback();
					return;
				}
				viewRound = list[idx + 1]!.number;
				showResult = true;
				scheduleNext();
			},
			Math.max(250, Math.round(1300 / speed))
		);
	}

	function startPlayback() {
		const list = sortedRounds;
		if (!list.length) {
			flash("No combat rounds to replay yet");
			return;
		}
		if (viewRound == null || viewRound === list[list.length - 1]!.number) {
			viewRound = list[0]!.number;
		}
		showResult = true;
		playing = true;
		scheduleNext();
	}

	function togglePlay() {
		if (playing) stopPlayback();
		else startPlayback();
	}

	function stepRound() {
		const list = sortedRounds;
		if (!list.length) return;
		stopPlayback();
		const idx = list.findIndex((r) => r.number === (viewRound ?? list[list.length - 1]!.number));
		viewRound = idx < 0 || idx >= list.length - 1 ? list[0]!.number : list[idx + 1]!.number;
		showResult = true;
	}

	function skipToEnd() {
		stopPlayback();
		viewRound = null;
		showResult = true;
	}

	function cycleSpeed() {
		speed = speed === 1 ? 2 : speed === 2 ? 4 : 1;
		if (playing) scheduleNext();
	}

	function scrub(event: Event) {
		const list = sortedRounds;
		if (!list.length) return;
		const idx = Number((event.currentTarget as HTMLInputElement).value);
		viewRound = list[Math.max(0, Math.min(list.length - 1, idx))]?.number ?? null;
		showResult = true;
	}

	function enterTheatre() {
		mode = "map";
	}

	function openTactical() {
		mode = "tactical";
		aarOpen = false;
		helpOpen = false;
		playing = true;
		scheduleNext();
	}

	function toggleEditor() {
		editorOpen = !editorOpen;
		if (editorOpen) {
			mode = "map";
			aarOpen = false;
			helpOpen = false;
		}
	}

	function onWindowKey(event: KeyboardEvent) {
		const target = event.target as HTMLElement | null;
		const typing = target && (["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName) || target.isContentEditable);
		if (event.key === "Escape") {
			if (helpOpen) helpOpen = false;
			else if (aarOpen) aarOpen = false;
			else if (editorOpen) editorOpen = false;
			else if (marchKey) marchKey = null;
			else if (fullscreen) fullscreen = false;
			return;
		}
		if (typing) return;
		if (event.key === " " && target?.tagName !== "BUTTON" && target?.tagName !== "A") {
			event.preventDefault();
			togglePlay();
		} else if (event.key === "f" || event.key === "F") {
			fullscreen = !fullscreen;
		} else if (event.key === "g" || event.key === "G") {
			mode = mode === "globe" ? "map" : "globe";
		}
	}

	const sliderValue = $derived.by(() => {
		if (!sortedRounds.length) return 0;
		const idx = sortedRounds.findIndex((r) => r.number === currentRound);
		return idx < 0 ? sortedRounds.length - 1 : idx;
	});
	const sliderMax = $derived(Math.max(0, sortedRounds.length - 1));

	onMount(() => {
		let cancelled = false;
		void loadBakedSector(geography.regionId).then((loaded) => {
			if (cancelled) return;
			sector = loaded;
			sectorLoading = false;
		});
		return () => {
			cancelled = true;
			if (toastTimer) clearTimeout(toastTimer);
			if (playTimer) clearTimeout(playTimer);
		};
	});
</script>

<svelte:window onkeydown={onWindowKey} />

{#snippet toolbarButton(
	active: boolean,
	onclick: () => void,
	title: string,
	label: string,
	Icon: typeof FluentGlobe20Regular
)}
	<button
		type="button"
		class="tap-target flex items-center gap-1.5 rounded-sm border px-2 py-1.5 text-[11px] font-semibold transition active:scale-[0.97] {active
			? 'border-primary/70 bg-primary/20 text-fg'
			: 'border-line/20 bg-surface-0/55 text-fg-soft hover:border-line/40 hover:text-fg'}"
		aria-pressed={active}
		{title}
		{onclick}
	>
		<Icon class="size-4 shrink-0" />
		<span>{label}</span>
	</button>
{/snippet}

<div
	class={fullscreen
		? "fixed inset-0 z-[120] flex flex-col gap-2 bg-surface-0 p-2 sm:p-3"
		: "panel overflow-hidden rounded-sm"}
>
	<!-- Command bar -->
	<header class="space-y-2 border-b border-line/15 bg-surface-4/70 p-2.5 sm:p-3">
		<div class="flex flex-wrap items-center gap-x-3 gap-y-2">
			<div class="flex min-w-0 items-center gap-2">
				<span
					class="grid size-8 shrink-0 place-items-center rounded-sm border border-line/20 bg-surface-0 text-primary-fg"
				>
					<FluentGlobe20Regular class="size-4.5" />
				</span>
				<div class="min-w-0">
					<p class="font-mono text-[9px] uppercase tracking-[0.18em] text-fg-muted">
						Maneuver Warfare · Battle No. {String(battle.id).padStart(4, "0")} · {battle.terrain}
					</p>
					<h2 class="truncate font-serif text-base font-black leading-tight text-fg sm:text-lg">
						Battle of {regionName}
					</h2>
				</div>
			</div>

			<!-- Status chips -->
			<div class="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
				<span class="rounded-sm border border-line/20 bg-surface-0/60 px-2 py-1 text-fg-body">
					Turn <b class="text-fg">{turn.turn}</b> / {turn.maxTurns}
				</span>
				<span
					class="rounded-sm border px-2 py-1 font-semibold uppercase tracking-wide {battle.phase === 'active'
						? 'border-hostile/40 bg-hostile/10 text-hostile-fg'
						: battle.phase === 'ended'
							? 'border-line/20 bg-surface-0/60 text-fg-muted'
							: 'border-warning/35 bg-warning/10 text-warning'}"
				>
					{turn.phaseLabel}
				</span>
				<span class="hidden rounded-sm border border-line/20 bg-surface-0/60 px-2 py-1 text-fg-body sm:inline">
					{turn.clock}
				</span>
				<span class="flex items-center gap-1 rounded-sm border border-red-500/30 bg-red-500/10 px-2 py-1 text-red-300">
					<span class="size-1.5 rounded-full bg-red-400"></span>
					{attacker.name} VP {model.vp.attacker}
				</span>
				<span class="flex items-center gap-1 rounded-sm border border-sky-500/30 bg-sky-500/10 px-2 py-1 text-sky-300">
					<span class="size-1.5 rounded-full bg-sky-400"></span>
					{defender.name} VP {model.vp.defender}
				</span>
				<span
					class="rounded-sm border px-2 py-1 uppercase {viewerSide
						? viewerSide === 'attacker'
							? 'border-red-500/30 bg-red-500/10 text-red-300'
							: 'border-sky-500/30 bg-sky-500/10 text-sky-300'
						: 'border-line/20 bg-surface-0/60 text-fg-muted'}"
				>
					{viewerSide ? `Player · ${viewerSide}` : "Observer"}
				</span>
			</div>

			<!-- Playback controls -->
			<div class="ml-auto flex flex-wrap items-center gap-1.5">
				<button
					type="button"
					class="tap-target flex items-center gap-1 rounded-sm border border-primary/50 bg-primary/18 px-2.5 py-1.5 text-[11px] font-bold text-fg transition active:scale-95 hover:bg-primary/28"
					title="Play or pause the turn replay (Space)"
					onclick={togglePlay}
				>
					{#if playing}
						<FluentPause20Filled class="size-3.5" /> Pause
					{:else}
						<FluentPlay20Filled class="size-3.5" /> Play
					{/if}
				</button>
				<button
					type="button"
					class="tap-target grid size-7 place-items-center rounded-sm border border-line/20 bg-surface-0/60 text-fg-soft transition hover:text-fg active:scale-95 disabled:opacity-40"
					title="Step to the next round"
					aria-label="Step to the next round"
					disabled={!sortedRounds.length}
					onclick={stepRound}
				>
					<FluentStep20Filled class="size-3.5" />
				</button>
				<button
					type="button"
					class="tap-target rounded-sm border border-line/20 bg-surface-0/60 px-2 py-1.5 font-mono text-[10px] font-bold text-fg-soft transition hover:text-fg active:scale-95"
					title="Playback speed"
					onclick={cycleSpeed}
				>
					{speed}×
				</button>
				{#if sortedRounds.length > 1}
					<div class="flex items-center gap-1.5 rounded-sm border border-line/20 bg-surface-0/60 px-2 py-1">
						<span class="font-mono text-[9px] text-fg-muted">T{sortedRounds[sliderValue]?.number ?? 1}</span>
						<input
							type="range"
							min="0"
							max={sliderMax}
							value={sliderValue}
							step="1"
							class="h-1 w-20 cursor-pointer accent-sky-400 sm:w-28"
							aria-label="Replay round"
							oninput={scrub}
						/>
					</div>
				{/if}
				<button
					type="button"
					class="tap-target rounded-sm border border-line/20 bg-surface-0/60 px-2 py-1.5 text-[10px] font-semibold text-fg-soft transition hover:text-fg active:scale-95"
					title="Skip to the latest turn"
					onclick={skipToEnd}
				>
					Skip to end
				</button>
				{#if viewerSide}
					<a
						href="#war-room"
						class="tap-target rounded-sm border px-2 py-1.5 text-[10px] font-bold uppercase tracking-wide transition active:scale-95 {viewerSide ===
						'attacker'
							? 'border-red-500/50 bg-red-500/20 text-red-200 hover:bg-red-500/30'
							: 'border-sky-500/50 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30'}"
					>
						Commit / resolve pulse
					</a>
				{/if}
				<button
					type="button"
					class="tap-target grid size-7 place-items-center rounded-sm border border-line/20 bg-surface-0/60 text-fg-soft transition hover:text-fg active:scale-95"
					title={fullscreen ? "Exit full screen (Esc)" : "Full screen (F)"}
					aria-label={fullscreen ? "Exit full screen" : "Full screen"}
					onclick={() => (fullscreen = !fullscreen)}
				>
					{#if fullscreen}
						<FluentFullScreenMinimize20Filled class="size-3.5" />
					{:else}
						<FluentFullScreenMaximize20Filled class="size-3.5" />
					{/if}
				</button>
			</div>
		</div>

		<!-- Views, layers and tools -->
		<div class="flex flex-wrap items-center gap-1.5">
			{@render toolbarButton(
				mode === "globe",
				() => (mode = "globe"),
				"Operational globe",
				"Globe",
				FluentGlobe20Regular
			)}
			{@render toolbarButton(
				mode === "map" && mapStyle === "topo",
				() => {
					mode = "map";
					mapStyle = "topo";
					aarOpen = false;
				},
				"Topographic map with roads, rivers and terrain",
				"Topo map",
				FluentMap20Regular
			)}
			{@render toolbarButton(
				mode === "tactical",
				openTactical,
				"Squad-level tactical view",
				"Tactical",
				FluentNavigation20Filled
			)}
			{@render toolbarButton(
				mode === "map" && mapEngine === "maplibre",
				() => {
					mode = "map";
					mapEngine = mapEngine === "maplibre" ? "canvas" : "maplibre";
					aarOpen = false;
				},
				"WebGL map renderer (MapLibre GL JS)",
				"WebGL map",
				FluentMap20Regular
			)}
			<span class="mx-0.5 hidden h-5 w-px bg-line/20 sm:block"></span>
			{@render toolbarButton(
				mode === "map" && mapStyle === "terrain",
				() => {
					mode = "map";
					mapStyle = mapStyle === "terrain" ? "topo" : "terrain";
				},
				"Pixel terrain overlay",
				"Terrain",
				FluentShield20Filled
			)}
			{@render toolbarButton(
				mode === "map" && mapStyle === "roads",
				() => {
					mode = "map";
					mapStyle = mapStyle === "roads" ? "topo" : "roads";
				},
				"Road network overlay",
				"Roads",
				FluentRoad20Regular
			)}
			{@render toolbarButton(
				showAir,
				() => (showAir = !showAir),
				"Air layer: airbase reach and strike arcs",
				"Air",
				FluentAirplane20Regular
			)}
			{@render toolbarButton(
				showRange,
				() => (showRange = !showRange),
				"Range circles for every unit",
				"Range circles",
				FluentTarget20Regular
			)}
			<span class="mx-0.5 hidden h-5 w-px bg-line/20 sm:block"></span>
			{@render toolbarButton(
				editorOpen,
				toggleEditor,
				"Scenario editor: unit database",
				"Scenario editor",
				FluentAdd20Filled
			)}
			{@render toolbarButton(
				aarOpen,
				() => {
					aarOpen = !aarOpen;
					helpOpen = false;
					editorOpen = false;
				},
				"After-action report and end game",
				"AAR / End game",
				FluentFlag20Filled
			)}
			{@render toolbarButton(
				helpOpen,
				() => {
					helpOpen = !helpOpen;
					aarOpen = false;
				},
				"Help and shortcuts",
				"Help",
				FluentQuestion20Filled
			)}
			<span class="ml-auto flex items-center gap-1.5">
				<button
					type="button"
					class="tap-target flex items-center gap-1.5 rounded-sm border border-line/20 bg-surface-0/55 px-2 py-1.5 text-[11px] font-semibold text-fg-soft transition hover:text-fg active:scale-[0.97] disabled:opacity-40"
					disabled={!history.length}
					title="Undo the last change"
					onclick={undo}
				>
					<FluentArrowUndo20Filled class="size-3.5" /> Undo
				</button>
				<button
					type="button"
					class="tap-target flex items-center gap-1.5 rounded-sm border border-line/20 bg-surface-0/55 px-2 py-1.5 text-[11px] font-semibold text-fg-soft transition hover:text-fg active:scale-[0.97]"
					title="Reset theatre: postures, March targets, orders and scenario units"
					onclick={resetScenario}
				>
					<FluentArrowClockwise20Filled class="size-3.5" /> Reset theater
				</button>
			</span>
		</div>
		{#if env.source === "baked"}
			<p class="font-mono text-[9px] leading-snug text-fg-muted">
				Map data · {env.attribution.join(" · ")}
			</p>
		{:else if sectorLoading}
			<p class="font-mono text-[9px] text-fg-faint">Checking for baked sector data…</p>
		{/if}
	</header>

	<!-- Viewport and sidebar -->
	<div
		class={fullscreen
			? "grid min-h-0 flex-1 {showSidebar ? 'lg:grid-cols-[minmax(0,1fr)_340px]' : 'grid-cols-1'}"
			: "grid {showSidebar ? 'lg:grid-cols-[minmax(0,1fr)_340px]' : 'grid-cols-1'}"}
	>
		<div
			class="relative min-h-0 min-w-0 overflow-hidden bg-surface-0 {fullscreen
				? 'h-full'
				: 'h-[480px] sm:h-[600px] lg:h-[640px]'}"
		>
			{#if mode === "globe"}
				<BattleGlobe
					center={geography.center}
					centerName={regionName}
					regionId={geography.regionId}
					subtitle={`${attacker.name} vs ${defender.name} · ${turn.turn}/24 · ${turn.clock}`}
					{markers}
					onenter={enterTheatre}
				/>
			{:else if mode === "tactical"}
				<BattleTactical
					{model}
					{selectedKey}
					{playing}
					{speed}
					{ourSide}
					clock={turn.clock}
					turn={turn.turn}
					onorder={setOrder}
					onselect={(key) => (selectedKey = key)}
					onmode={(next) => (mode = next)}
				/>
			{:else if mapEngine === "maplibre"}
				<BattleMapLibre
					{model}
					{selectedKey}
					{marchKey}
					{mapStyle}
					{showAir}
					{showRange}
					onselect={handleMapSelect}
					onmarch={setMarchTarget}
				/>
			{:else}
				<BattleMap
					{model}
					{selectedKey}
					{marchKey}
					{mapStyle}
					{showAir}
					{showRange}
					onselect={handleMapSelect}
					onmarch={setMarchTarget}
				/>
			{/if}

			<!-- Latest combat result -->
			{#if mode === "map" && result && showResult && !aarOpen && !helpOpen && !marchKey}
				{#key result.round}
					<div
						class="absolute top-2 left-1/2 z-20 max-h-[calc(100%-1rem)] w-[min(430px,calc(100%-1rem))] -translate-x-1/2 overflow-y-auto rounded-sm border border-friendly/30 bg-surface-4/95 p-3 text-fg shadow-xl backdrop-blur sm:w-[min(430px,72%)]"
						transition:fly={{
							y: prefersReducedMotion.current ? 0 : -8,
							duration: prefersReducedMotion.current ? 0 : 220
						}}
					>
						<div class="flex items-start justify-between gap-2">
							<div>
								<p class="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-friendly-fg">
									{result.title}
								</p>
								<p class="text-[9px] uppercase tracking-[0.12em] text-fg-muted">
									Turn {result.round} as {viewerSide ?? "observer"} saw it
								</p>
							</div>
							<button
								type="button"
								class="tap-target grid size-6 shrink-0 place-items-center rounded-sm text-fg-muted transition hover:bg-surface-6 hover:text-fg"
								aria-label="Dismiss combat result"
								onclick={() => (showResult = false)}
							>
								<FluentDismiss20Regular class="size-4" />
							</button>
						</div>
						<ul class="mt-2 space-y-1 text-[11px] leading-snug text-fg-soft">
							{#each result.lines as line, i (i)}
								<li>{line}</li>
							{/each}
						</ul>
					</div>
				{/key}
			{/if}

			<!-- After-action report -->
			{#if aarOpen}
				<div
					class="absolute inset-0 z-40 overflow-y-auto bg-surface-0/96 p-4 backdrop-blur sm:p-6"
					transition:fly={{
						y: prefersReducedMotion.current ? 0 : 10,
						duration: prefersReducedMotion.current ? 0 : 200
					}}
				>
					<div class="mx-auto max-w-3xl space-y-4">
						<div class="flex flex-wrap items-start justify-between gap-3">
							<div>
								<p class="font-mono text-[10px] uppercase tracking-[0.2em] text-hostile-fg">After-action report</p>
								<h3 class="font-serif text-xl font-black text-fg">Battle of {regionName}</h3>
								<p class="text-xs text-fg-muted">
									{attacker.name} vs {defender.name} · {turn.turn} / 24 turns · {turn.clock}
								</p>
							</div>
							<Button type="button" size="sm" variant="secondary" onclick={() => (aarOpen = false)}>Back to game</Button
							>
						</div>

						<div class="grid gap-3 sm:grid-cols-3">
							<div class="rounded-sm border border-line/15 bg-surface-1 p-3">
								<p class="text-[10px] font-bold uppercase tracking-[0.16em] text-fg-muted">Projected outcome</p>
								<p class="mt-1 text-base font-bold text-fg">
									{#if battle.phase === "ended"}
										{battle.status === "attacker_won"
											? `${attacker.name} won`
											: battle.status === "defender_won"
												? `${defender.name} won`
												: "Ended without a winner"}
									{:else if forecast}
										{forecast.projectedWinner === "attacker"
											? `${attacker.name} ahead`
											: forecast.projectedWinner === "defender"
												? `${defender.name} ahead`
												: "Too close to call"}
									{:else}
										In progress
									{/if}
								</p>
								<p class="mt-1 text-[11px] text-fg-muted">
									{#if forecast?.roundsRemaining != null}
										About {forecast.roundsRemaining} more round{forecast.roundsRemaining === 1 ? "" : "s"} at this pace ·
										{forecast.confidence} confidence
									{:else}
										{sortedRounds.length} round{sortedRounds.length === 1 ? "" : "s"} fought
									{/if}
								</p>
							</div>
							<div class="rounded-sm border border-line/15 bg-surface-1 p-3">
								<p class="text-[10px] font-bold uppercase tracking-[0.16em] text-fg-muted">Strength on the field</p>
								<div class="mt-2 flex h-2 overflow-hidden rounded-full bg-surface-0">
									<div class="h-full bg-red-400" style:width="{attackerShare}%"></div>
									<div class="h-full flex-1 bg-sky-400"></div>
								</div>
								<div class="mt-1.5 flex justify-between font-mono text-[10px]">
									<span class="text-red-300">{attacker.name} · {Math.round(attackerStanding)}</span>
									<span class="text-sky-300">{Math.round(defenderStanding)} · {defender.name}</span>
								</div>
								<p class="mt-1 text-[11px] text-fg-muted">
									{attackerCount} vs {defenderCount} formations standing
								</p>
							</div>
							<div class="rounded-sm border border-line/15 bg-surface-1 p-3">
								<p class="text-[10px] font-bold uppercase tracking-[0.16em] text-fg-muted">Flags &amp; casualties</p>
								<p class="mt-1 font-mono text-xs text-fg-body">
									<span class="text-red-300">{attacker.name}</span>: {attackerHeld} flags · {model.casualties.attacker} lost
								</p>
								<p class="font-mono text-xs text-fg-body">
									<span class="text-sky-300">{defender.name}</span>: {defenderHeld} flags · {model.casualties.defender} lost
								</p>
								<p class="mt-1 text-[11px] text-fg-muted">
									VP {model.vp.attacker} – {model.vp.defender} · fortification level {battle.fortification}
								</p>
							</div>
						</div>

						<div class="rounded-sm border border-line/15 bg-surface-1 p-3">
							<p class="text-[10px] font-bold uppercase tracking-[0.16em] text-fg-muted">
								Learning points · FM 3-0 AAR
							</p>
							<ul class="mt-2 space-y-1.5">
								{#each observations as obs (obs.id)}
									<li class="rounded-sm border border-line/10 bg-surface-0/50 px-2.5 py-2">
										<p class="flex items-center gap-2 text-[11px] font-semibold text-fg">
											<span
												class="rounded-sm border px-1 py-0.5 font-mono text-[9px] uppercase {obs.severity === 'critical'
													? 'border-red-500/40 bg-red-500/10 text-red-300'
													: obs.severity === 'warn'
														? 'border-warning/40 bg-warning/10 text-warning'
														: 'border-friendly/30 bg-friendly/10 text-friendly-fg'}"
											>
												{obs.severity}
											</span>
											{obs.title}
										</p>
										<p class="mt-0.5 text-[11px] text-fg-muted">{obs.detail}</p>
									</li>
								{/each}
							</ul>
						</div>

						<div class="rounded-sm border border-line/15 bg-surface-1 p-3">
							<p class="text-[10px] font-bold uppercase tracking-[0.16em] text-fg-muted">Rounds</p>
							{#if sortedRounds.length === 0}
								<p class="mt-2 text-sm text-fg-muted">No rounds fought yet.</p>
							{:else}
								<ul class="mt-2 space-y-1">
									{#each [...sortedRounds].reverse() as r (r.number)}
										<li
											class="flex items-center gap-2 rounded-sm border border-line/10 bg-surface-0/50 px-2.5 py-1.5 text-[11px]"
										>
											<span class="w-14 font-mono text-fg-muted">Round {r.number}</span>
											<span class="font-mono text-red-300">{r.attackerDamage}</span>
											<span class="text-fg-faint">/</span>
											<span class="font-mono text-sky-300">{r.defenderDamage}</span>
											<span class="ml-auto text-fg-muted">
												{r.attackersEngaged} vs {r.defendersEngaged} engaged
											</span>
										</li>
									{/each}
								</ul>
							{/if}
						</div>

						<div class="flex flex-wrap gap-2">
							<Button
								type="button"
								size="sm"
								variant="soft-blue"
								onclick={() => {
									aarOpen = false;
									editorOpen = true;
									mode = "map";
								}}
							>
								Open scenario editor
							</Button>
							<Button type="button" size="sm" variant="secondary" onclick={() => (aarOpen = false)}>Back to game</Button
							>
						</div>
					</div>
				</div>
			{/if}

			<!-- Help -->
			{#if helpOpen}
				<div
					class="absolute inset-0 z-40 overflow-y-auto bg-surface-0/96 p-4 backdrop-blur sm:p-6"
					transition:fly={{
						y: prefersReducedMotion.current ? 0 : 10,
						duration: prefersReducedMotion.current ? 0 : 200
					}}
				>
					<div class="mx-auto max-w-2xl space-y-4 text-xs text-fg-soft">
						<div class="flex items-start justify-between gap-3">
							<div>
								<p class="font-mono text-[10px] uppercase tracking-[0.2em] text-hostile-fg">Field manual</p>
								<h3 class="font-serif text-xl font-black text-fg">Battle console</h3>
							</div>
							<Button type="button" size="sm" variant="secondary" onclick={() => (helpOpen = false)}
								>Back to game</Button
							>
						</div>
						<div class="grid gap-3 sm:grid-cols-2">
							<div class="rounded-sm border border-line/15 bg-surface-1 p-3">
								<p class="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-primary-fg">Globe</p>
								<p>Drag to rotate, scroll to zoom. Click the highlighted sector or “Enter theatre” to open the map.</p>
							</div>
							<div class="rounded-sm border border-line/15 bg-surface-1 p-3">
								<p class="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-primary-fg">Map</p>
								<p>
									Click a unit marker to inspect it; drag to pan, scroll to zoom, +/− zoom, 0 resets, arrow keys pan,
									Esc clears.
								</p>
							</div>
							<div class="rounded-sm border border-line/15 bg-surface-1 p-3">
								<p class="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-primary-fg">
									Posture &amp; footprints
								</p>
								<p>
									Defend digs in; Attack reaches forward; Screen is a thin line; Reserve is small; March stretches along
									the road network to the clicked target. Footprints next to a river clip along the river.
								</p>
							</div>
							<div class="rounded-sm border border-line/15 bg-surface-1 p-3">
								<p class="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-primary-fg">Tactical view</p>
								<p>
									Click a squad to select it, give it orders, toggle air missions and click the minimap to jump between
									units.
								</p>
							</div>
							<div class="rounded-sm border border-line/15 bg-surface-1 p-3">
								<p class="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-primary-fg">Scenario editor</p>
								<p>Add nation formations to either side, set postures and save or load the scenario as JSON.</p>
							</div>
							<div class="rounded-sm border border-line/15 bg-surface-1 p-3">
								<p class="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-primary-fg">Shortcuts</p>
								<p>Space play/pause · F full screen · G globe/map · Esc close overlay or cancel March target.</p>
							</div>
						</div>
					</div>
				</div>
			{/if}

			<!-- Toast -->
			{#if toast}
				<div
					class="pointer-events-none absolute bottom-3 left-1/2 z-30 -translate-x-1/2 rounded-sm border border-line/25 bg-surface-1/95 px-3 py-1.5 text-xs text-fg shadow-lg"
					role="status"
					transition:fly={{ y: prefersReducedMotion.current ? 0 : 6, duration: prefersReducedMotion.current ? 0 : 180 }}
				>
					{toast}
				</div>
			{/if}
		</div>

		{#if showSidebar}
			<div
				class="min-h-0 overflow-hidden border-t border-line/15 bg-surface-1 {fullscreen
					? 'lg:border-t-0 lg:border-l'
					: 'h-[460px] sm:h-[600px] lg:h-[640px] lg:border-t-0 lg:border-l'}"
			>
				{#if editorOpen}
					<ScenarioEditor
						{model}
						{scenarioUnits}
						attackerName={attacker.name}
						defenderName={defender.name}
						onadd={addScenarioUnit}
						onaddall={addNation}
						onremove={removeScenarioUnit}
						onclose={() => (editorOpen = false)}
					/>
				{:else}
					<BattleSidebar
						{model}
						{battle}
						{conditions}
						{selectedKey}
						{marchKey}
						{logs}
						{currentRound}
						turn={turn.turn}
						attackerName={attacker.name}
						defenderName={defender.name}
						onposture={setPosture}
						onmarchmode={startMarch}
						onselect={(key) => {
							selectedKey = key;
							if (marchKey && key !== marchKey) marchKey = null;
						}}
						onsave={saveScenario}
						onload={loadScenario}
						onreset={resetScenario}
						status={toast}
					/>
				{/if}
			</div>
		{/if}
	</div>
</div>
