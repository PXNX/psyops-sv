<!-- src/lib/component/battle/BattleConsole.svelte -->
<!-- Battle console: operational globe, canvas topo map, tactical squad view,
     local sandbox editor and help. The heavy map layers are canvases that idle
     when nothing moves; this component only holds view state. -->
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
	import FluentQuestion20Filled from "~icons/fluent/question-20-filled";
	import FluentArrowClockwise20Filled from "~icons/fluent/arrow-clockwise-20-filled";
	import FluentArrowUndo20Filled from "~icons/fluent/arrow-undo-20-filled";
	import FluentFullScreenMaximize20Filled from "~icons/fluent/full-screen-maximize-20-filled";
	import FluentFullScreenMinimize20Filled from "~icons/fluent/full-screen-minimize-20-filled";
	import FluentDismiss20Regular from "~icons/fluent/dismiss-20-regular";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import BattleGlobe from "./BattleGlobe.svelte";
	import BattleMap from "./BattleMap.svelte";
	import BattleTactical from "./BattleTactical.svelte";
	import BattleSidebar from "./BattleSidebar.svelte";
	import ScenarioEditor from "./ScenarioEditor.svelte";
	import { loadBakedSector } from "./battle-sector";
	import {
		POSTURES,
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
	let sector = $state<BakedSector | null>(null);
	let sectorLoading = $state(true);
	let showAir = $state(false);
	let showRange = $state(false);
	let fullscreen = $state(false);
	let editorOpen = $state(false);
	let helpOpen = $state(false);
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
	const showSidebar = $derived(mode !== "tactical");
	const ourSide: Side = $derived(viewerSide ?? "defender");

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
		flash("Sandbox reset");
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

	function enterTheatre() {
		mode = "map";
	}

	function openTactical() {
		mode = "tactical";
		helpOpen = false;
	}

	function toggleEditor() {
		editorOpen = !editorOpen;
		if (editorOpen) {
			mode = "map";
			helpOpen = false;
		}
	}

	function onWindowKey(event: KeyboardEvent) {
		const target = event.target as HTMLElement | null;
		const typing = target && (["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName) || target.isContentEditable);
		if (event.key === "Escape") {
			if (helpOpen) helpOpen = false;
			else if (editorOpen) editorOpen = false;
			else if (marchKey) marchKey = null;
			else if (fullscreen) fullscreen = false;
			return;
		}
		if (typing) return;
		if (event.key === "f" || event.key === "F") {
			fullscreen = !fullscreen;
		} else if (event.key === "g" || event.key === "G") {
			mode = mode === "globe" ? "map" : "globe";
		}
	}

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
						Battle console · {regionName}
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

			<!-- Round selector, war-room jump and full screen -->
			<div class="ml-auto flex flex-wrap items-center gap-1.5">
				{#if sortedRounds.length > 1}
					<label
						class="flex items-center gap-1.5 rounded-sm border border-line/20 bg-surface-0/60 px-2 py-1 font-mono text-[10px] text-fg-soft"
					>
						<span>Round</span>
						<select
							class="bg-transparent text-fg outline-none"
							aria-label="Show combat result for round"
							value={String(currentRound ?? "")}
							onchange={(e) => {
								const value = Number((e.currentTarget as HTMLSelectElement).value);
								viewRound = sortedRounds.some((r) => r.number === value) ? value : null;
								showResult = true;
							}}
						>
							{#each sortedRounds as r (r.number)}
								<option value={r.number}>{r.number}</option>
							{/each}
						</select>
					</label>
				{/if}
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
				"Local scenario sandbox: add formations, postures and March targets — does not affect live battle rounds",
				"Sandbox",
				FluentAdd20Filled
			)}
			{@render toolbarButton(
				helpOpen,
				() => {
					helpOpen = !helpOpen;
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
					title="Undo the last sandbox change"
					onclick={undo}
				>
					<FluentArrowUndo20Filled class="size-3.5" /> Undo
				</button>
				<button
					type="button"
					class="tap-target flex items-center gap-1.5 rounded-sm border border-line/20 bg-surface-0/55 px-2 py-1.5 text-[11px] font-semibold text-fg-soft transition hover:text-fg active:scale-[0.97]"
					title="Reset sandbox: postures, March targets, orders and scenario units (local only)"
					onclick={resetScenario}
				>
					<FluentArrowClockwise20Filled class="size-3.5" /> Reset sandbox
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
					playing={true}
					speed={1}
					{ourSide}
					clock={turn.clock}
					turn={turn.turn}
					onorder={setOrder}
					onselect={(key) => (selectedKey = key)}
					onmode={(next) => (mode = next)}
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
			{#if mode === "map" && result && showResult && !helpOpen && !marchKey}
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
									Sandbox · posture &amp; footprints
								</p>
								<p>
									Local preview only: Defend digs in; Attack reaches forward; Screen is a thin line; Reserve is small;
									March stretches along the road network to the clicked target. Footprints next to a river clip along
									the river.
								</p>
							</div>
							<div class="rounded-sm border border-line/15 bg-surface-1 p-3">
								<p class="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-primary-fg">
									Sandbox · tactical view
								</p>
								<p>
									Local preview only: click a squad to select it, give it local orders, toggle air missions and click
									the minimap to jump between units.
								</p>
							</div>
							<div class="rounded-sm border border-line/15 bg-surface-1 p-3">
								<p class="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-primary-fg">
									Sandbox · scenario editor
								</p>
								<p>
									Add nation formations to either side, set postures and save or load a scenario JSON. It stays local
									and never changes live battle rounds.
								</p>
							</div>
							<div class="rounded-sm border border-line/15 bg-surface-1 p-3">
								<p class="mb-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-primary-fg">Shortcuts</p>
								<p>F full screen · G globe/map · Esc close overlay or cancel March target.</p>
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
