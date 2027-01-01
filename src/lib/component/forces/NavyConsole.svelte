<!-- The fleet console: the fleet overview and its orders. The hex grid itself
     lives on the map in naval mode; pick a hex there (or from a contact below)
     to inspect it, then move ships, refuel, load cargo, queue hulls and
     repairs at docks, and lay minefields. -->
<script lang="ts">
	import EmojiAnchor from "~icons/fluent-emoji/anchor";
	import { enhance, type SubmitFunction } from "$app/forms";
	import { page } from "$app/state";
	import type { FleetPageData } from "#lib/types/fleet-page.js";
	import AirOperations from "./AirOperations.svelte";
	import FleetActionReplay from "./FleetActionReplay.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import Tutorial from "#lib/component/Tutorial.svelte";
	import CommanderBadge from "#lib/component/CommanderBadge.svelte";
	import ShipRankBadge from "#lib/component/ShipRankBadge.svelte";
	import ShipRankMeter from "#lib/component/ShipRankMeter.svelte";

	import { untrack } from "svelte";
	import { Button, Badge, SearchSelect } from "#lib/component/ui/index.js";
	import { getRegionName } from "#lib/utils/formatting.js";
	import ResourceRequirements from "#lib/component/ResourceRequirements.svelte";
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import FluentMap from "~icons/fluent/map-24-regular";
	import FluentClock from "~icons/fluent/clock-24-filled";
	import FluentWarning from "~icons/fluent/warning-20-filled";
	import FluentStar from "~icons/fluent/star-20-filled";
	import {
		HEX_BOUNDS,
		SHIP_CLASSES,
		SHIP_CATEGORY_LABEL,
		SHIP_CATEGORIES,
		FLEET_WEAPONS,
		FLEET_DOCTRINES,
		FLEET_DOCTRINE_IDS,
		MINESWEEPING,
		fleetDoctrine,
		aggregateShipRank,
		shipRankMix,
		buildCost,
		constructionHours,
		dockUpgradeCost,
		FACILITY,
		hexDistance,
		hexKey,
		portUpgradeCost,
		seaZoneIds,
		shipReachHexes,
		shipIndustryBonus,
		shipIndustryGate,
		repairHours,
		shipRepairCost,
		type Hex,
		type ShipClassId
	} from "#lib/config/index.js";

	/** `embedded` is set when the console is the Navy tab of the Forces page. */
	let { data, embedded = false }: { data: FleetPageData; embedded?: boolean } = $props();

	const navySteps = [
		{
			id: "hex",
			title: "1. Select a hex",
			body: "Hexes are picked on the hex map: open it, switch to naval mode and click a hex (or open one from the fleet console). The panel then shows the port, ships and mines on that tile.",
			target: '[data-tutorial="navy-hex"]',
			done: "hex-selected",
			art: "hex" as const
		},
		{
			id: "port",
			title: "2. Build a port",
			body: "Enter a name in the highlighted form, pick a coastal region and submit. Each region can hold exactly one port, placed inside its EEZ.",
			target: '[data-tutorial="build-port"]',
			done: "port-built",
			manual: "Show form",
			art: "port" as const
		},
		{
			id: "dock",
			title: "3. Build a dock",
			body: "Click the highlighted button to build a dock or raise its level. More levels mean more construction bays.",
			target: '[data-tutorial="dock-button"]',
			done: "dock-built",
			manual: "Show button",
			art: "dock" as const
		},
		{
			id: "shipyard",
			title: "4. Order a ship",
			body: "In the Shipyard pick a dock and a class, then click “Add to queue”. The hull appears in the port once construction finishes.",
			target: '[data-tutorial="shipyard"]',
			done: "ship-ordered",
			manual: "Show shipyard",
			art: "ship" as const
		},
		{
			id: "intel",
			title: "5. Sea reconnaissance",
			body: "Launch a sonar sweep over the selected hex. Sonar is the only sensor that reliably finds submarines; the details are in /docs/navy.",
			target: '[data-tutorial="sea-intel"]',
			done: "sea-intel",
			manual: "Show panel",
			art: "intel" as const
		},
		{
			id: "air",
			title: "6. Air operations",
			body: "Task a squadron with a mission in the Air operations panel — naval strike or reconnaissance, for example. See /docs/air for the rules.",
			target: '[data-tutorial="air-ops"]',
			manual: "Finish",
			art: "mission" as const
		}
	];

	const enhanceForm: SubmitFunction =
		() =>
		async ({ result, update }) => {
			await update();
			toastResult(result);
			if (result.type === "success") {
				const tutorial = (result.data as { tutorial?: string } | null)?.tutorial;
				if (tutorial) window.dispatchEvent(new CustomEvent("psyops:tutorial", { detail: tutorial }));
			}
		};

	let selectedHex = $state<Hex | null>(null);
	let selectedShipId = $state<number | null>(null);
	let moveQ = $state<number | string>("");
	let moveR = $state<number | string>("");
	let orderClass = $state<ShipClassId>("corvette");
	let orderDockId = $state<number | null>(null);
	let cargoResource = $state("steel");
	let cargoAmount = $state(100);
	let cargoDirection = $state<"load" | "unload">("load");
	let seaSensor = $state("sonar");
	let portRegion = $state<string | undefined>(
		untrack(() => (data.portCandidates[0] ? String(data.portCandidates[0].id) : undefined))
	);
	const portItems = $derived(
		data.portCandidates.map((region) => ({
			id: region.id,
			name: getRegionName(region.id),
			hint: region.label
		}))
	);
	$effect(() => {
		if (portItems.some((region) => String(region.id) === portRegion)) return;
		portRegion = data.portCandidates[0] ? String(data.portCandidates[0].id) : undefined;
	});
	let now = $state(Date.now());

	$effect(() => {
		const t = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(t);
	});

	const portAt = (h: Hex) => data.ports.find((p) => p.q === h.q && p.r === h.r);
	const dockAt = (h: Hex) => data.docks.find((d) => d.q === h.q && d.r === h.r);
	const minesAt = (h: Hex) => data.mines.filter((m) => m.q === h.q && m.r === h.r);
	const shipsAt = (h: Hex) => data.ships.filter((s) => s.q === h.q && s.r === h.r && s.status !== "sunk");
	const def = (id: string) => SHIP_CLASSES[id as ShipClassId];

	/** Cost overviews read from fleet.config.ts — the same numbers the server
	 *  deducts — so a new required material there also appears in the UI. */
	const facilityCost = (cost: { money: number; steel: number }) => ({ currency: cost.money, steel: cost.steel });
	const selectedPort = $derived(selectedHex ? portAt(selectedHex) : null);
	const selectedDock = $derived(selectedHex ? dockAt(selectedHex) : null);
	const portBuildCost = facilityCost(FACILITY.port);
	const portUpgradeCosts = $derived(facilityCost(portUpgradeCost(selectedPort?.level ?? 1)));
	const dockCosts = $derived(facilityCost(dockUpgradeCost(selectedDock?.level ?? 1)));
	const mineCosts = facilityCost(FACILITY.mine);
	const shipOrderCosts = $derived.by(() => {
		const build = buildCost(orderClass);
		const dockLevel = myDocks.find((d) => d.id === orderDockId)?.level ?? 1;
		const bonus = shipIndustryBonus(data.militaryIndustry);
		return {
			currency: Math.round(build.money * bonus.costFactor),
			steel: Math.round(build.steel * bonus.costFactor),
			hours: Math.max(1, Math.round(constructionHours(orderClass, dockLevel) * bonus.timeFactor))
		};
	});
	const shipIndustry = $derived(shipIndustryBonus(data.militaryIndustry));
	const orderGate = $derived(shipIndustryGate(def(orderClass)?.category ?? "escort", data.militaryIndustry));
	const repairCosts = $derived.by<Record<string, number>>(() => {
		if (!selectedShip) return { currency: 0, hours: 0 };
		const shipClass = selectedShip.shipClass as ShipClassId;
		const missing = Math.max(0, (def(shipClass)?.hp ?? 0) - selectedShip.health);
		return {
			currency: shipRepairCost(shipClass, missing),
			hours: repairHours(shipClass, missing, selectedDock?.level ?? 1)
		};
	});

	const myShips = $derived(data.ships.filter((s) => s.stateId === data.myStateId && s.status !== "sunk"));
	const myPorts = $derived(data.ports.filter((p) => p.stateId === data.myStateId));
	const myDocks = $derived(data.docks.filter((d) => d.stateId === data.myStateId));
	/** Crew quality of a task force: aggregate rank plus the rank mix. */
	const fleetCrew = (fleetId: number) =>
		aggregateShipRank(myShips.filter((s) => s.fleetId === fleetId).map((s) => s.experience));
	const selectedShip = $derived(data.ships.find((s) => s.id === selectedShipId) ?? null);
	/** Bridge watch: what the hull is doing right now, as a lamp and a word. */
	const watch = $derived.by(() => {
		if (!selectedShip) return null;
		if (selectedShip.status === "moving") return { label: "Under way", lamp: "bg-primary", text: "text-primary-fg" };
		if (selectedShip.status === "repairing") return { label: "In dockyard", lamp: "bg-warning", text: "text-warning" };
		if (selectedPort) return { label: "Alongside", lamp: "bg-positive", text: "text-positive-fg" };
		return { label: "On station", lamp: "bg-positive", text: "text-positive-fg" };
	});
	/** Condition gauge colour: calm, strained, critical. */
	const gaugeTone = (value: number, max: number) => {
		const p = pct(value, max);
		return p < 30 ? "progress-fill-danger" : p < 60 ? "progress-fill-hostile" : "progress-fill-calm";
	};
	// Ships sail only as far as their fuel carries them; a route is at least
	// the straight hex distance, so beyond that the order would be refused.
	const moveOutOfRange = $derived.by(() => {
		if (!selectedShip || moveQ === "" || moveR === "") return false;
		const d = def(selectedShip.shipClass);
		if (!d) return false;
		return hexDistance(selectedShip, { q: Number(moveQ), r: Number(moveR) }) > shipReachHexes(d, selectedShip.fuel);
	});
	const activeMoves = $derived(data.ships.filter((s) => s.status === "moving"));
	/** Hexes worth jumping to: anything with a port, dock, ship or mine. The
	 *  full grid lives on /map in naval mode, not in this console. */
	const activeHexes = $derived.by(() => {
		const seen = new Map<string, Hex>();
		const add = (h: Hex) => seen.set(hexKey(h), { q: h.q, r: h.r });
		for (const p of data.ports) add(p);
		for (const d of data.docks) add(d);
		for (const s of data.ships) add(s);
		for (const m of data.mines) add(m);
		return [...seen.values()].sort((a, b) => a.r - b.r || a.q - b.q);
	});

	function hexClicked(h: Hex) {
		selectedHex = h;
		moveQ = h.q;
		moveR = h.r;
		const ship = shipsAt(h)[0];
		if (ship) selectedShipId = ship.id;
		window.dispatchEvent(new CustomEvent("psyops:tutorial", { detail: "hex-selected" }));
	}

	/** Inspecting one hull, not just its hex: several ships can share a port. */
	function selectShip(ship: (typeof data.ships)[number]) {
		selectedHex = { q: ship.q, r: ship.r };
		moveQ = ship.q;
		moveR = ship.r;
		selectedShipId = ship.id;
		window.dispatchEvent(new CustomEvent("psyops:tutorial", { detail: "hex-selected" }));
	}

	function pickOrderDock() {
		if (!orderDockId && myDocks.length) orderDockId = myDocks[0]!.id;
	}
	$effect(() => {
		pickOrderDock();
	});
	$effect(() => {
		const value = page.url.searchParams.get("hex");
		if (!value) return;
		const [q, r] = value.split(",").map(Number);
		if (Number.isInteger(q) && Number.isInteger(r)) hexClicked({ q, r });
	});

	const pct = (value: number, max: number) => Math.max(0, Math.min(100, max ? (value / max) * 100 : 0));
	const timeLeft = (iso: string | null) => {
		if (!iso) return "—";
		const ms = new Date(iso).getTime() - now;
		if (ms <= 0) return "ready";
		const h = Math.floor(ms / 3_600_000);
		const m = Math.ceil((ms % 3_600_000) / 60_000);
		return h ? `${h}h ${m}m` : `${m}m`;
	};
	const progress = (item: (typeof data.queue)[number]) => {
		if (!item.startsAt || !item.completesAt) return 0;
		const start = new Date(item.startsAt).getTime();
		const end = new Date(item.completesAt).getTime();
		return pct(now - start, end - start);
	};
</script>

<PageContainer maxWidth="full" class={embedded ? "!px-0 !py-0" : ""}>
	{#if !embedded}
		<PageHeader
			title="Fleet at sea"
			subtitle="Hex sea lanes, ports, docks and the ships that move between them"
			icon={FluentMap}
		/>
	{/if}

	{#if !data.myStateId}
		<EmptyState title="No fleet yet" subtitle="Join a state to command ships, build ports and sail the sea lanes." />
	{:else}
		{#if !data.canCommand}
			<div
				class="mb-4 flex items-center gap-2 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-warning"
			>
				<FluentWarning class="size-4" />
				Only the president or defence minister can issue fleet orders. You can still watch the sea.
			</div>
		{/if}

		<div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
			<!-- ── Hex selection (the grid itself lives on /map) ────────────── -->
			<section class="panel min-w-0 rounded-sm p-3" data-tutorial="navy-hex">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<h2 class="text-sm font-semibold text-heading">Hexes with contacts</h2>
					<a href="/map" class="text-xs text-primary-fg hover:underline">Open the hex map →</a>
				</div>
				<p class="mt-1 text-xs text-fg-muted">
					Hexes are selected on the map in naval mode. Every hex with a port, dock, ship or minefield is listed here.
				</p>
				{#if activeHexes.length}
					<div class="mt-2 flex flex-wrap gap-1">
						{#each activeHexes as h (hexKey(h))}
							<button
								type="button"
								class="rounded-sm border border-line/20 bg-surface-1 px-2 py-1 font-mono text-[11px] text-fg-soft hover:border-primary/50 {selectedHex &&
								hexKey(selectedHex) === hexKey(h)
									? 'border-primary text-primary-fg'
									: ''}"
								onclick={() => hexClicked(h)}
							>
								{h.q},{h.r}
							</button>
						{/each}
					</div>
				{:else}
					<p class="mt-2 text-xs text-fg-muted">No ports, docks, ships or mines yet.</p>
				{/if}
			</section>

			<!-- ── Side panels ───────────────────────────────────────────────── -->
			<div class="space-y-4">
				<!-- Selected hex -->
				<section class="panel rounded-sm p-3">
					<h2 class="section-title">
						<FluentMap class="size-3.5" />
						Hex {selectedHex ? `${selectedHex.q},${selectedHex.r}` : "—"}
					</h2>
					{#if selectedPort}
						{const blocked = $derived(data.blockedPorts[selectedPort.id])}
						<div class="mt-2 space-y-1 text-xs text-fg-muted">
							<div class="font-medium text-fg flex items-center gap-1.5">
								<EmojiAnchor class="size-4" />
								{selectedPort.name}
							</div>
							<div>Fuel: {selectedPort.fuelStock} · Level {selectedPort.level}</div>
							<div>
								Cargo: {Object.entries(selectedPort.stock ?? {})
									.filter(([, v]) => v > 0)
									.map(([k, v]) => `${k} ${v}`)
									.join(", ") || "empty"}
							</div>
						</div>
						{#if blocked}
							<div class="mt-2 flex items-center gap-1.5 text-xs text-danger">
								<FluentWarning class="size-4" />Blockaded by enemy mines
							</div>
						{/if}
						{#if data.canCommand && selectedPort.stateId === data.myStateId}
							<div class="mt-3 flex flex-wrap gap-2">
								{#if selectedPort.level < FACILITY.maxPortLevel}
									<form method="POST" action="?/upgradePort" use:enhance={enhanceForm}>
										<input type="hidden" name="portId" value={selectedPort.id} />
										<Button type="submit" size="sm" variant="secondary" title="More fuel storage and cargo capacity">
											Expand port → L{selectedPort.level + 1}
										</Button>
									</form>
								{/if}
								{#if !selectedDock || selectedDock.level < FACILITY.maxDockLevel}
									<form method="POST" action="?/buildDock" use:enhance={enhanceForm} data-tutorial="dock-button">
										<input type="hidden" name="portId" value={selectedPort.id} />
										<Button type="submit" size="sm">
											{selectedDock ? `Expand dock → L${selectedDock.level + 1}` : "Build dock"}
										</Button>
									</form>
								{/if}
							</div>
							<div class="mt-2 grid gap-2 sm:grid-cols-2">
								{#if selectedPort.level < FACILITY.maxPortLevel}
									<ResourceRequirements title="Port expansion" compact costs={portUpgradeCosts} available={{}} />
								{/if}
								{#if !selectedDock || selectedDock.level < FACILITY.maxDockLevel}
									<ResourceRequirements title="Dock construction" compact costs={dockCosts} available={{}} />
								{/if}
							</div>
						{/if}
					{:else if data.canCommand && data.portCandidates.length}
						<form
							method="POST"
							action="?/buildPort"
							use:enhance={enhanceForm}
							data-tutorial="build-port"
							class="panel-muted mt-2 space-y-2 rounded-sm p-2.5"
						>
							<p class="text-xs text-fg-muted">
								Establish a port in the EEZ of one of your coastal regions (one per region).
							</p>
							<input
								name="name"
								required
								maxlength="100"
								placeholder="Port name"
								aria-label="Port name"
								class="field-control w-full rounded-sm px-2 py-1 text-sm"
							/>
							<div>
								<label for="port-region" class="field-label">Port region</label>
								<SearchSelect
									id="port-region"
									name="regionId"
									items={portItems}
									bind:value={portRegion}
									showId
									placeholder="Choose a coastal region…"
									searchPlaceholder="Search regions…"
									empty="No coastal region matches."
								/>
							</div>
							<ResourceRequirements title="Build port" compact costs={portBuildCost} available={{}} />
							<Button type="submit" size="sm" disabled={!portRegion}>Build port</Button>
						</form>
					{:else if selectedHex && data.canCommand}
						<p class="mt-2 text-xs text-fg-muted">Every maritime region you own already has a port.</p>
					{/if}
					{#if selectedDock}
						<div class="mt-2 text-xs text-fg-muted">
							Dock level {selectedDock.level} · {selectedDock.level} build bay(s)
						</div>
					{/if}
					{#if selectedHex && minesAt(selectedHex).length}
						<div class="mt-2 text-xs text-danger">
							{minesAt(selectedHex).length} minefield(s) · strength {minesAt(selectedHex)
								.map((m) => m.strength)
								.join(", ")}
							{#if minesAt(selectedHex).some((m) => m.stateId === data.myStateId)}
								<span class="text-fg-muted">
									· {minesAt(selectedHex).filter((m) => m.stateId === data.myStateId).length} yours
								</span>
							{/if}
							{#if minesAt(selectedHex).some((m) => m.stateId !== data.myStateId)}
								<span class="text-warning">· enemy</span>
							{/if}
						</div>
					{/if}
				</section>

				<!-- Sea reconnaissance -->
				{#if selectedHex}
					{const reading = $derived(data.seaIntel[hexKey(selectedHex)])}
					<section class="panel rounded-sm p-3">
						<h2 class="section-title">Sea intel · {selectedHex.q},{selectedHex.r}</h2>
						{#if reading}
							<div class="mt-1 text-[11px] text-fg-muted">
								{reading.sensor} sweep · {Object.entries(reading.contacts)
									.map(([k, v]) => `${k} ×${v}`)
									.join(", ") || "no contacts"} ·
								{reading.mines} mines · {reading.confidence}% confidence
							</div>
						{:else}
							<div class="mt-1 text-[11px] text-fg-muted">No fresh pass over this hex.</div>
						{/if}
						<form
							method="POST"
							action="?/launchSeaIntel"
							use:enhance={enhanceForm}
							data-tutorial="sea-intel"
							class="mt-2 flex flex-wrap items-end gap-2"
						>
							<input type="hidden" name="q" value={selectedHex.q} />
							<input type="hidden" name="r" value={selectedHex.r} />
							<label class="text-xs">
								Sensor
								<select name="sensor" bind:value={seaSensor} class="field-control mt-1 rounded-sm px-2 py-1 text-xs">
									{#each data.seaSensors as sensor}
										<option value={sensor.id} disabled={!!sensor.cooldownEndsAt}>
											{sensor.label}{sensor.cooldownEndsAt ? " · cooling down" : ""}
										</option>
									{/each}
								</select>
							</label>
							<Button type="submit" size="sm" variant="ghost">Launch sweep</Button>
						</form>
					</section>
				{/if}

				<!-- In Forces, air missions belong to the Aviation tab. -->
				{#if !embedded}
					<section class="panel rounded-sm p-3">
						<h2 class="section-title">Air operations</h2>
						<AirOperations
							airSupport={data.airSupport}
							airMissions={data.airMissions}
							regionList={data.regionList}
							airbases={data.airbases}
							myStateId={data.myStateId}
							canCommand={data.canCommand}
						/>
					</section>
				{/if}

				<!-- Selected ship: the bridge card -->
				{#if selectedShip && selectedShip.stateId === data.myStateId}
					{const shipDef = $derived(def(selectedShip.shipClass))}
					<section class="panel overflow-hidden rounded-sm" aria-labelledby="bridge-{selectedShip.id}">
						<header class="flex items-center gap-2 border-b border-line/15 bg-surface-5/60 px-3 py-2">
							<span
								class="grid size-5 shrink-0 place-items-center rounded-full border border-primary/40 text-primary-fg"
							>
								<EmojiAnchor class="size-3" />
							</span>
							<h2 id="bridge-{selectedShip.id}" class="min-w-0 flex-1 truncate text-sm font-semibold text-heading">
								{selectedShip.name}
							</h2>
							<Badge tone={selectedShip.status === "sunk" ? "red" : "green"}>{selectedShip.status}</Badge>
						</header>
						<div class="space-y-3 p-3">
							<!-- Class plaque -->
							<div class="flex items-center gap-2.5">
								<span
									class="grid size-10 shrink-0 place-items-center border border-line/30 bg-surface-2 font-mono text-sm font-bold tracking-wide text-primary-fg"
								>
									{shipDef?.short ?? "??"}
								</span>
								<div class="min-w-0">
									<p class="truncate text-sm font-semibold text-fg">{shipDef?.label ?? selectedShip.shipClass}</p>
									<p class="truncate text-[11px] text-fg-muted">{shipDef?.role}</p>
									<p class="data text-[10px] tracking-[0.16em] text-fg-faint uppercase">
										Hull #{selectedShip.id} · {shipDef?.category ?? "unknown"}
									</p>
								</div>
							</div>

							<!-- Watch -->
							<div
								class="panel-muted flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-sm px-2.5 py-1.5 text-[11px]"
							>
								<span class="flex items-center gap-1.5 {watch?.text}">
									<span class="size-1.5 rounded-full {watch?.lamp}"></span>
									Watch · {watch?.label}
								</span>
								<span class="data text-fg-faint">HEX {selectedShip.q},{selectedShip.r}</span>
							</div>

							{#if (data.jamming[selectedShip.id]?.strength ?? 0) > 0}
								{const jam = $derived(data.jamming[selectedShip.id])}
								<div
									class="rounded-sm border border-politics/30 bg-politics-bg/15 px-2 py-1.5 text-[11px] text-politics-fg"
								>
									GNSS jamming {jam!.strength} · slower steaming, less accurate weapons
									<div class="opacity-70">
										Sources: {jam!.sources.map((s) => `${s.domain} #${s.id}`).join(", ")}
									</div>
								</div>
							{/if}

							<!-- Hull and fuel -->
							<div class="space-y-2.5 text-xs">
								<div>
									<div class="flex items-baseline justify-between gap-2">
										<span class="text-[10px] uppercase tracking-wide text-fg-muted">Hull</span>
										<span class="data text-fg-soft">{selectedShip.health} / {shipDef?.hp ?? "—"}</span>
									</div>
									<progress
										class="progress-fill progress-glide mt-1 block h-1.5 w-full overflow-hidden rounded-full bg-surface-0 ring-1 ring-line/10 {gaugeTone(
											selectedShip.health,
											shipDef?.hp ?? 1
										)}"
										value={pct(selectedShip.health, shipDef?.hp ?? 1)}
										max={100}
										aria-label="Hull integrity"
									></progress>
								</div>
								<div>
									<div class="flex items-baseline justify-between gap-2">
										<span class="text-[10px] uppercase tracking-wide text-fg-muted">Fuel</span>
										<span class="data text-fg-soft">
											{selectedShip.fuel} / {shipDef?.fuelCapacity ?? "—"} · range {shipDef
												? shipReachHexes(shipDef, selectedShip.fuel)
												: 0} hexes
										</span>
									</div>
									<progress
										class="progress-fill progress-glide mt-1 block h-1.5 w-full overflow-hidden rounded-full bg-surface-0 ring-1 ring-line/10 {gaugeTone(
											selectedShip.fuel,
											shipDef?.fuelCapacity ?? 1
										)}"
										value={pct(selectedShip.fuel, shipDef?.fuelCapacity ?? 1)}
										max={100}
										aria-label="Fuel aboard"
									></progress>
								</div>
								{#if shipDef?.cargo.kind}
									<div class="flex items-center justify-between gap-2 text-[11px] text-fg-muted">
										<span>Cargo hold</span>
										<span class="data text-fg-soft">
											{selectedShip.cargoType ?? "empty"}
											{selectedShip.cargoAmount}/{shipDef.cargo.capacity}
										</span>
									</div>
								{/if}
							</div>

							<!-- Weapons -->
							{#if shipDef?.weapons.length}
								<div>
									<p class="text-[10px] uppercase tracking-wide text-fg-muted">Armament</p>
									<ul class="mt-1 grid grid-cols-2 gap-1">
										{#each shipDef.weapons as weapon (weapon)}
											{const w = FLEET_WEAPONS[weapon]}
											<li class="panel-muted flex items-center justify-between gap-1 rounded-sm px-2 py-1 text-[10px]">
												<span class="truncate text-fg-soft">{w.label}</span>
												<span class="data shrink-0 text-fg-faint">R{w.range}·D{w.damage}</span>
											</li>
										{/each}
									</ul>
								</div>
							{/if}
							<ShipRankMeter
								experience={selectedShip.experience}
								kills={selectedShip.kills}
								class="mt-2 border-t border-line/15 pt-2"
							/>
							{#if data.canCommand && selectedShip.status !== "sunk"}
								<div class="mt-3 flex flex-wrap gap-2">
									<form
										method="POST"
										action="?/moveShip"
										use:enhance={enhanceForm}
										class="flex flex-wrap items-end gap-1"
									>
										<input type="hidden" name="shipId" value={selectedShip.id} />
										<label class="text-[11px] text-fg-muted">
											To Q
											<input
												type="number"
												name="q"
												min={HEX_BOUNDS.minQ}
												max={HEX_BOUNDS.maxQ}
												bind:value={moveQ}
												class="field-control mt-1 w-16 rounded-sm px-1 py-1 text-xs"
											/>
										</label>
										<label class="text-[11px] text-fg-muted">
											R
											<input
												type="number"
												name="r"
												min={HEX_BOUNDS.minR}
												max={HEX_BOUNDS.maxR}
												bind:value={moveR}
												class="field-control mt-1 w-16 rounded-sm px-1 py-1 text-xs"
											/>
										</label>
										<Button type="submit" size="sm" disabled={selectedShip.status === "repairing" || moveOutOfRange}>
											Move
										</Button>
									</form>
									{#if selectedShip.status === "moving"}
										<form method="POST" action="?/stopShip" use:enhance={enhanceForm}>
											<input type="hidden" name="shipId" value={selectedShip.id} />
											<Button type="submit" size="sm" variant="ghost">Hold</Button>
										</form>
									{/if}
									{#if selectedPort && selectedPort.stateId === data.myStateId}
										<form method="POST" action="?/refuelShip" use:enhance={enhanceForm}>
											<input type="hidden" name="shipId" value={selectedShip.id} />
											<Button type="submit" size="sm" variant="ghost">Refuel</Button>
										</form>
									{/if}
									{#if selectedDock && selectedDock.stateId === data.myStateId && selectedShip.health < (shipDef?.hp ?? 0)}
										<form method="POST" action="?/repairShip" use:enhance={enhanceForm}>
											<input type="hidden" name="shipId" value={selectedShip.id} />
											<Button type="submit" size="sm" variant="ghost">Repair</Button>
										</form>
									{/if}
									{#if shipDef?.minelayer && selectedShip.status === "idle"}
										<form method="POST" action="?/layMines" use:enhance={enhanceForm}>
											<input type="hidden" name="shipId" value={selectedShip.id} />
											<Button type="submit" size="sm" variant="ghost">Lay mines</Button>
										</form>
									{/if}
									{#if shipDef?.minesweeper && selectedShip.status === "idle" && minesAt(selectedShip).some((m) => m.stateId !== data.myStateId)}
										<form method="POST" action="?/sweepMines" use:enhance={enhanceForm}>
											<input type="hidden" name="shipId" value={selectedShip.id} />
											<Button type="submit" size="sm" variant="ghost">Sweep mines</Button>
										</form>
									{/if}
									{#if selectedShip.fleetId}
										<form method="POST" action="?/setFlagship" use:enhance={enhanceForm}>
											<input type="hidden" name="fleetId" value={selectedShip.fleetId} />
											<input type="hidden" name="shipId" value={selectedShip.id} />
											<Button type="submit" size="sm" variant="ghost">
												{data.fleets.find((f) => f.id === selectedShip.fleetId)?.flagshipId === selectedShip.id
													? "Flagship ★"
													: "Set flagship"}
											</Button>
										</form>
									{/if}
								</div>
								{#if moveOutOfRange && shipDef}
									<p class="mt-2 text-[11px] text-error" role="status">
										Out of range: that hex is {hexDistance(selectedShip, { q: Number(moveQ), r: Number(moveR) })} hexes away,
										the fuel aboard carries {shipReachHexes(shipDef, selectedShip.fuel)}. Refuel at a port first.
									</p>
								{/if}
								<div class="mt-2 grid gap-2 sm:grid-cols-2">
									<ResourceRequirements
										title="Move · per hex"
										compact
										costs={{ fuel: shipDef?.fuelPerHex ?? 0 }}
										available={{}}
									/>
									{#if selectedDock && selectedDock.stateId === data.myStateId && selectedShip.health < (shipDef?.hp ?? 0)}
										<ResourceRequirements title="Repair" compact costs={repairCosts} available={{}} />
									{/if}
									{#if shipDef?.minelayer && selectedShip.status === "idle"}
										<ResourceRequirements title="Lay mines" compact costs={mineCosts} available={{}} />
									{/if}
									{#if shipDef?.minesweeper && selectedShip.status === "idle"}
										<ResourceRequirements
											title="Sweep mines"
											compact
											costs={{ fuel: MINESWEEPING.fuelCost }}
											available={{}}
										/>
									{/if}
								</div>
								{#if shipDef?.cargo.kind && selectedPort && selectedPort.stateId === data.myStateId}
									<form
										method="POST"
										action="?/cargo"
										use:enhance={enhanceForm}
										class="panel-muted mt-3 flex flex-wrap items-end gap-2 rounded-sm p-2.5"
									>
										<input type="hidden" name="shipId" value={selectedShip.id} />
										<input type="hidden" name="portId" value={selectedPort.id} />
										<label class="text-xs">
											Goods
											<input
												name="resource"
												bind:value={cargoResource}
												class="field-control mt-1 w-24 rounded-sm px-2 py-1 text-xs"
											/>
										</label>
										<label class="text-xs">
											Amount
											<input
												name="amount"
												type="number"
												min="1"
												bind:value={cargoAmount}
												class="field-control mt-1 w-20 rounded-sm px-2 py-1 text-xs"
											/>
										</label>
										<label class="text-xs">
											Action
											<select
												name="direction"
												bind:value={cargoDirection}
												class="field-control mt-1 rounded-sm px-2 py-1 text-xs"
											>
												<option value="load">Load</option>
												<option value="unload">Unload</option>
											</select>
										</label>
										<Button type="submit" size="sm" variant="ghost">Go</Button>
									</form>
								{/if}
							{/if}
						</div>
					</section>
				{/if}

				<!-- Dock orders -->
				{#if data.canCommand && myDocks.length}
					<section class="panel rounded-sm p-3">
						<h2 class="section-title">Shipyard</h2>
						<form
							method="POST"
							action="?/orderShip"
							use:enhance={enhanceForm}
							data-tutorial="shipyard"
							class="mt-2 space-y-2"
						>
							<select name="dockId" bind:value={orderDockId} class="field-control w-full rounded-sm px-2 py-1 text-xs">
								{#each myDocks as dock}
									<option value={dock.id}>Dock L{dock.level} · hex {dock.q},{dock.r}</option>
								{/each}
							</select>
							<select
								name="shipClass"
								bind:value={orderClass}
								class="field-control w-full rounded-sm px-2 py-1 text-xs"
							>
								{#each SHIP_CATEGORIES as category}
									<optgroup label={SHIP_CATEGORY_LABEL[category]}>
										{#each Object.values(SHIP_CLASSES).filter((c) => c.category === category) as ship}
											<option value={ship.id}>{ship.label}</option>
										{/each}
									</optgroup>
								{/each}
							</select>
							<ResourceRequirements title="Ship order" compact costs={shipOrderCosts} available={{}} />
							{#if shipIndustry.plants > 0}
								<p class="text-[11px] text-positive-fg">
									Dockyard base: −{Math.round((1 - shipIndustry.timeFactor) * 100)}% build time and cost.
								</p>
							{/if}
							{#if !orderGate.allowed}
								<p class="text-[11px] text-warning">{orderGate.reason}</p>
							{/if}
							<Button type="submit" size="sm" disabled={!orderGate.allowed}>Add to queue</Button>
						</form>
					</section>
				{/if}
			</div>
		</div>

		<!-- ── Below the map: fleet, queues and log ─────────────────────────── -->
		<div class="mt-4 grid gap-4 lg:grid-cols-3">
			<section class="panel rounded-sm p-3">
				<h2 class="section-title">
					Fleets <span class="font-normal text-fg-muted">({data.fleets.length})</span>
				</h2>
				{#each data.fleets as fleet (fleet.id)}
					{const officer = $derived(data.officers.find((o) => o.id === fleet.commanderId))}
					{const crew = $derived(fleetCrew(fleet.id))}
					{const doctrine = $derived(fleetDoctrine(fleet.doctrine))}
					{const flagship = $derived(myShips.find((s) => s.id === fleet.flagshipId))}
					<div class="panel-muted soft-lift mt-2 rounded-sm p-2">
						<div class="flex items-center gap-2">
							<span class="min-w-0 flex-1 truncate text-xs font-medium">{fleet.name}</span>
							<span class="text-[10px] text-fg-muted">
								{myShips.filter((s) => s.fleetId === fleet.id).length} hulls · {data.fleetHexes.filter(
									(h) => h.fleetId === fleet.id
								).length} hexes · {data.fleetSectors.filter((x) => x.fleetId === fleet.id).length} sectors
							</span>
						</div>
						<div class="mt-1 flex flex-wrap items-center gap-1 text-[10px] text-fg-muted">
							<ShipRankBadge rank={crew.rank} />
							<span>{shipRankMix(crew) || "no hulls afloat"}</span>
						</div>
						<div class="mt-1 flex flex-wrap items-center gap-1 text-[10px] text-fg-muted">
							<Badge tone={doctrine.tone} size="xs">{doctrine.label}</Badge>
							<span class="truncate" title={doctrine.blurb}>{doctrine.tagline}</span>
						</div>
						{#if data.canCommand}
							<form
								method="POST"
								action="?/setFleetDoctrine"
								use:enhance={enhanceForm}
								class="mt-1 flex min-w-0 items-center gap-1"
							>
								<input type="hidden" name="fleetId" value={fleet.id} />
								<select
									name="doctrine"
									class="field-control min-w-0 flex-1 rounded-sm px-1 py-1 text-[11px]"
									aria-label="Fleet doctrine"
								>
									{#each FLEET_DOCTRINE_IDS as id (id)}
										<option value={id} selected={id === fleet.doctrine}>{FLEET_DOCTRINES[id].label}</option>
									{/each}
								</select>
								<Button type="submit" size="xs" variant="ghost">Doctrine</Button>
							</form>
						{/if}
						<div class="mt-1 flex min-w-0 items-center gap-1 text-[10px] text-fg-muted">
							<FluentStar class="size-3 shrink-0 {flagship ? 'text-warning' : 'opacity-40'}" />
							{#if flagship}
								<span class="truncate">Flagship · {flagship.name}</span>
								{#if data.canCommand}
									<form method="POST" action="?/setFlagship" use:enhance={enhanceForm} class="ml-auto shrink-0">
										<input type="hidden" name="fleetId" value={fleet.id} />
										<Button type="submit" size="xs" variant="ghost">Lower</Button>
									</form>
								{/if}
							{:else}
								<span class="truncate">No flagship</span>
							{/if}
						</div>
						{#if officer}
							<div class="mt-1"><CommanderBadge {officer} size="sm" /></div>
						{/if}
						{#if data.canCommand}
							<div class="mt-1 flex flex-wrap gap-0.5">
								{#each seaZoneIds() as id (id)}
									{const on = $derived(data.fleetSectors.some((x) => x.fleetId === fleet.id && x.sectorId === id))}
									<form method="POST" action="?/toggleFleetSector" use:enhance={enhanceForm}>
										<input type="hidden" name="fleetId" value={fleet.id} />
										<input type="hidden" name="sectorId" value={id} />
										<button
											type="submit"
											class="rounded-sm border px-1 py-0.5 font-mono text-[10px] {on
												? 'border-warning/60 bg-warning/20 text-warning'
												: 'border-line/25 text-fg-muted hover:border-line/50 hover:text-fg'}"
											aria-pressed={on}
											title="Toggle {id}"
										>
											{id.replace("SZ-", "")}
										</button>
									</form>
								{/each}
							</div>
						{/if}
						<div class="mt-1 flex items-center gap-1">
							<form
								method="POST"
								action="?/assignCommander"
								use:enhance={enhanceForm}
								class="flex min-w-0 flex-1 gap-1"
							>
								<input type="hidden" name="kind" value="fleet" />
								<input type="hidden" name="id" value={fleet.id} />
								<select name="commanderId" class="field-control min-w-0 flex-1 rounded-sm px-1 py-1 text-[11px]">
									<option value="">No commander</option>
									{#each data.officers.filter((o) => o.alive) as o (o.id)}
										<option value={o.id} selected={o.id === fleet.commanderId}>{o.name}</option>
									{/each}
								</select>
								<Button type="submit" size="xs" variant="ghost">Set</Button>
							</form>
							<form method="POST" action="?/disbandFleet" use:enhance={enhanceForm}>
								<input type="hidden" name="fleetId" value={fleet.id} />
								<Button type="submit" size="xs" variant="ghost">Disband</Button>
							</form>
						</div>
					</div>
				{/each}
				{#if data.canCommand}
					<form
						method="POST"
						action="?/formFleet"
						use:enhance={enhanceForm}
						class="mt-2 space-y-1 border-t border-line/20 pt-2"
					>
						<input
							name="name"
							required
							maxlength="100"
							placeholder="New fleet name"
							class="field-control w-full rounded-sm px-2 py-1 text-xs"
						/>
						<div class="panel-muted max-h-20 space-y-0.5 overflow-y-auto rounded-sm p-1">
							{#each myShips.filter((s) => !s.fleetId) as ship (ship.id)}
								<label class="flex items-center gap-1 text-[11px]">
									<input type="checkbox" name="shipIds" value={ship.id} />
									{ship.name}
								</label>
							{/each}
						</div>
						<Button type="submit" size="xs" variant="secondary" block>Form fleet</Button>
					</form>
				{/if}
				<h3 class="mt-3 text-xs font-semibold text-heading">
					Your ships <span class="text-fg-muted">({myShips.length})</span>
				</h3>
				{#if myShips.length === 0}
					<p class="mt-1 text-xs text-fg-muted">No ships yet. Build a dock and order a hull.</p>
				{:else}
					<ul class="mt-1 space-y-1 text-xs">
						{#each myShips as ship}
							<li>
								<button
									type="button"
									class="flex w-full items-center justify-between rounded-sm px-2 py-1 text-left transition-colors hover:bg-surface-5 {selectedShipId ===
									ship.id
										? 'bg-surface-5 text-fg'
										: ''}"
									aria-current={selectedShipId === ship.id ? "true" : undefined}
									onclick={() => selectShip(ship)}
								>
									<span class="flex min-w-0 items-center gap-1">
										<span class="truncate font-medium">{ship.name}</span>
										<ShipRankBadge experience={ship.experience} showLabel={false} />
										{#if data.fleets.some((f) => f.flagshipId === ship.id)}
											<FluentStar class="size-3 shrink-0 text-warning" />
										{/if}
										<span class="shrink-0 text-fg-muted">· {ship.q},{ship.r}</span>
									</span>
									<span class="text-fg-muted">{ship.status} · {ship.health}hp · {ship.fuel}fuel</span>
								</button>
							</li>
						{/each}
					</ul>
				{/if}
			</section>

			<section class="panel rounded-sm p-3">
				<h2 class="section-title">
					<FluentClock class="size-4" />Dock queue
				</h2>
				{#if data.queue.length === 0}
					<p class="mt-2 text-xs text-fg-muted">Nothing under construction or repair.</p>
				{:else}
					<ul class="mt-2 space-y-2">
						{#each data.queue as item}
							<li class="text-xs">
								<div class="flex items-center justify-between gap-2">
									<span>
										{item.kind === "construct" ? def(item.shipClass ?? "")?.label : "Repair"}
										<span class="text-fg-muted">· dock #{item.dockId}</span>
									</span>
									<span class="text-fg-muted">{item.status} · {timeLeft(item.completesAt)}</span>
								</div>
								{#if item.status === "building"}
									<progress
										class="progress-fill progress-sheen progress-fill-calm mt-1 block h-1 w-full overflow-hidden rounded-full bg-surface-0 ring-1 ring-line/10"
										value={progress(item)}
										max={100}
										aria-label="Construction progress"
									></progress>
								{/if}
								{#if data.canCommand && item.stateId === data.myStateId && item.status === "queued"}
									<form method="POST" action="?/cancelJob" use:enhance={enhanceForm} class="mt-1">
										<input type="hidden" name="itemId" value={item.id} />
										<button type="submit" class="text-[11px] text-danger hover:underline">Cancel & refund</button>
									</form>
								{/if}
							</li>
						{/each}
					</ul>
				{/if}
			</section>

			<section class="panel rounded-sm p-3">
				<h2 class="section-title">Sea log</h2>
				{#if data.events.length === 0}
					<p class="mt-2 text-xs text-fg-muted">No fleet activity yet.</p>
				{:else}
					<ul class="mt-2 max-h-64 space-y-1.5 overflow-y-auto text-[11px] text-fg-muted">
						{#each data.events as event}
							<li class="border-b border-line/10 pb-1">
								<span class="text-fg">{event.kind.replace(/_/g, " ")}</span>
								{#if event.q != null && event.r != null}<span class="text-fg-muted"> · {event.q},{event.r}</span>{/if}
								<div>{event.message}</div>
							</li>
						{/each}
					</ul>
				{/if}
			</section>
		</div>

		{#if data.events.length}
			<FleetActionReplay events={data.events} ships={data.ships} viewerStateId={data.myStateId ?? -1} />
		{/if}

		{#if activeMoves.length}
			<p class="mt-3 text-xs text-fg-muted">
				{activeMoves.length} ship(s) under way — they advance on the next fleet tick.
			</p>
		{/if}
	{/if}
	<Tutorial id="navy" title="Flotten-Kurzanleitung" steps={navySteps} />
</PageContainer>
