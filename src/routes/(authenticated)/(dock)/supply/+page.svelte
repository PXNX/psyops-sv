<script lang="ts">
	import { DrillInvite } from "#lib/component/drill/index.js";
	import { untrack } from "svelte";
	import { enhance } from "$app/forms";
	import { countUp } from "#lib/utils/count-up.js";
	import { formatMoney } from "#lib/utils/money.js";
	import { dtgDate, dtgTime } from "#lib/utils/dtg.js";
	import { ESCORT_PACKAGES, convoyCost, convoyBoost } from "#lib/config/index.js";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import { Badge, Button, SearchSelect, buttonClass } from "#lib/component/ui/index.js";
	import FluentBox from "~icons/fluent/box-24-regular";
	import IconReceipt from "~icons/fluent/receipt-20-regular";
	import IconTruck from "~icons/fluent/vehicle-truck-profile-20-regular";
	import IconShip from "~icons/fluent/vehicle-ship-20-regular";
	import IconArrowRight from "~icons/fluent/arrow-right-20-regular";
	import IconHub from "~icons/fluent/building-20-filled";
	import IconDepot from "~icons/fluent/box-20-filled";
	import IconClock from "~icons/fluent/clock-20-regular";
	import IconShield from "~icons/fluent/shield-20-regular";
	import IconMoney from "~icons/fluent/money-20-filled";
	import IconLocation from "~icons/fluent/location-20-regular";
	import IconCalendar from "~icons/fluent/calendar-20-regular";

	const { data, form } = $props();
	let originRegionId = $state(untrack(() => String(data.regions[0]?.id ?? "")));
	let targetRegionId = $state(untrack(() => String(data.regions[1]?.id ?? data.regions[0]?.id ?? "")));
	let cargo = $state(100);
	let escort = $state<"none" | "armed" | "heavy">("none");
	let nowMs = $state(Date.now());
	let dispatching = $state(false);
	let stabilizing = $state(false);

	$effect(() => {
		const t = setInterval(() => {
			nowMs = Date.now();
		}, 1000);
		return () => clearInterval(t);
	});

	const pad = (n: number, width = 3) => String(n).padStart(width, "0");

	const origin = $derived(data.regions.find((r: any) => r.id === Number(originRegionId)));
	const target = $derived(data.regions.find((r: any) => r.id === Number(targetRegionId)));
	const regionItems = $derived(
		data.regions.map((r: any) => ({
			id: r.id,
			name: r.name,
			hint: `${Math.round(r.factor * 100)}% supply`
		}))
	);
	const estCost = $derived(convoyCost(Math.max(0, Math.floor(Number(cargo) || 0)), escort));
	const escortPkg = $derived(ESCORT_PACKAGES[escort]);
	const canSeaLift = $derived((origin?.routes?.seaCapacity ?? 0) > 0 && (target?.routes?.seaCapacity ?? 0) > 0);
	const routeMode = $derived(canSeaLift ? "Sea lift" : "Land corridor");
	const estBoost = $derived(target ? convoyBoost(Math.max(0, Math.floor(Number(cargo) || 0)), target.demand || 0) : 0);
	const estBoostPct = $derived(Math.round(estBoost * 100));

	// The waybill number is the lane itself: origin and target region, padded.
	const waybillNo = $derived(`WB-${pad(origin?.id ?? 0)}-${pad(target?.id ?? 0)}`);
	// No client-side distance table, so the ETA is read off recent convoys on this state's lanes.
	const recentHours = $derived.by(() => {
		const hours = (data.convoys ?? []).map((c: any) => Number(c.travelHours)).filter((h: number) => h > 0);
		return hours.length ? Math.round(hours.reduce((a: number, b: number) => a + b, 0) / hours.length) : null;
	});
	const estEta = $derived(recentHours !== null ? `~${recentHours}h` : "at dispatch");

	const networkHealth = $derived.by(() => {
		const avg = (data?.summary?.avgFactor ?? 0) * 100;
		const vulnerablePenalty = (data?.summary?.vulnerable ?? 0) * 6;
		const successPenalty = Math.max(0, 100 - (data?.summary?.successRate ?? 100)) * 0.15;
		return Math.max(0, Math.min(100, Math.round(avg - vulnerablePenalty - successPenalty)));
	});
	function healthTone(score: number) {
		if (score >= 85) return "text-positive-fg";
		if (score >= 65) return "text-warning";
		return "text-hostile-fg";
	}
	function healthLabel(score: number) {
		if (score >= 85) return "stable";
		if (score >= 65) return "strained";
		return "critical";
	}

	function factorTone(f: number) {
		if (f >= 0.9) return "text-positive-fg";
		if (f >= 0.7) return "text-warning";
		return "text-hostile-fg";
	}
	function barTone(f: number) {
		if (f >= 0.9) return "bg-positive";
		if (f >= 0.7) return "bg-warning";
		return "bg-hostile";
	}
	function integrityTone(v: number) {
		if (v >= 1) return "bg-friendly";
		if (v >= 0.75) return "bg-warning";
		return "bg-hostile";
	}
	function integrityRing(v: number) {
		if (v >= 1) return "border-friendly";
		if (v >= 0.75) return "border-warning";
		return "border-hostile";
	}
	function capacityShare(capacity: number, demand: number) {
		if (demand <= 0) return 100;
		return Math.max(0, Math.min(100, Math.round((capacity / demand) * 100)));
	}
	function convoyProgress(createdAt: string, travelHours: number) {
		const start = new Date(createdAt).getTime();
		const total = Math.max(1, travelHours) * 3600_000;
		const p = (nowMs - start) / total;
		return Math.max(0, Math.min(1, p));
	}
	function convoyEta(createdAt: string, travelHours: number) {
		const end = new Date(createdAt).getTime() + Math.max(1, travelHours) * 3600_000;
		const remaining = Math.max(0, end - nowMs);
		const mins = Math.ceil(remaining / 60_000);
		if (mins <= 0) return "arrived";
		if (mins < 60) return `${mins}m`;
		const h = Math.floor(mins / 60);
		const m = mins % 60;
		return m ? `${h}h ${m}m` : `${h}h`;
	}
	function outcomeTone(outcome: string) {
		if (outcome === "delivered") return { text: "text-positive-fg", bg: "bg-positive", badge: "green" as const };
		if (outcome === "intercepted") return { text: "text-warning", bg: "bg-warning", badge: "amber" as const };
		return { text: "text-hostile-fg", bg: "bg-hostile", badge: "red" as const };
	}
	function pickWorstTarget() {
		const worst = data.regions.toSorted((a: any, b: any) => a.factor - b.factor)[0];
		if (worst) targetRegionId = String(worst.id);
	}

	// The depot ledger: works and routes as short manifest chips instead of a cell grid.
	type Manifest = { code: string; value: string | number; tone?: string };
	function manifest(r: any): Manifest[] {
		const m: Manifest[] = [];
		if (r.routes.roads) m.push({ code: "RD", value: r.routes.roads });
		if (r.routes.railways) m.push({ code: "RL", value: r.routes.railways });
		if (r.routes.bridges) m.push({ code: "BR", value: r.routes.bridges });
		if (r.routes.port) m.push({ code: "PT", value: r.routes.port });
		if (r.routes.ferries) m.push({ code: "FR", value: r.routes.ferries });
		if (r.routes.roro) m.push({ code: "RR", value: r.routes.roro });
		if (r.routes.seaCapacity) m.push({ code: "SL", value: r.routes.seaCapacity });
		if (r.hub.factoryCount) m.push({ code: "FC", value: r.hub.factoryCount });
		if (r.blockadeStrength > 0)
			m.push({ code: "BK", value: `${Math.round(r.blockadeStrength * 100)}%`, tone: "text-warning" });
		return m;
	}

	const chipCls =
		"inline-flex items-center gap-1 rounded-sm border border-line/15 bg-surface-3 px-1.5 py-0.5 font-mono text-[10px] leading-none text-fg-soft";
	const chipKey = "text-[9px] uppercase tracking-wide text-fg-faint";
</script>

<svelte:head>
	<title>Supply & Logistics · PsyOps</title>
</svelte:head>

<PageContainer maxWidth="7xl">
	<PageHeader
		title="Supply, routes and depots"
		kicker="Logistics · Network"
		subtitle="Bridges, railways and streets move supply over land, ports, ferries and RORO shore-to-shore, and hubs and depots keep armies and factories running — all can be damaged by strikes."
		icon={FluentBox}
		documentTitle={false}
	>
		{#snippet actions()}
			<div class="panel-muted rounded-sm px-3 py-2 text-right">
				<p class="text-[10px] uppercase tracking-[0.2em] text-fg-muted">Logistics Command</p>
				<p class="data text-xs text-fg-soft">{dtgDate(nowMs)} · {dtgTime(nowMs)}Z</p>
			</div>
		{/snippet}
	</PageHeader>

	<DrillInvite drill="convoy" />

	{#if form?.error}
		<div class="animate-rise-in rounded-sm border border-hostile/30 bg-hostile/10 p-4 text-sm text-hostile-fg">
			{form.error}
		</div>
	{/if}
	{#if form?.success}
		<div class="animate-rise-in rounded-sm border border-positive/30 bg-positive/10 p-4 text-sm text-positive-fg">
			{form.success}
		</div>
	{/if}

	{#if !data.authority}
		<div class="panel rounded-sm p-6 text-sm text-fg-muted">
			You need a state leadership/logistics role to view state supply operations.
		</div>
	{:else}
		{#if data.summary.vulnerable > 0}
			<div
				class="animate-rise-in flex flex-wrap items-center justify-between gap-3 rounded-sm border border-warning/30 bg-warning/10 p-4 text-sm text-warning"
			>
				<div>
					<span class="font-semibold">Logistics warning:</span>
					{data.summary.vulnerable} region{data.summary.vulnerable === 1 ? "" : "s"} below 75% supply. Convoys, emergency
					rationing, or repairs can prevent frontline and factory slowdowns.
				</div>
				<form
					method="POST"
					action="?/stabilize"
					use:enhance={() => {
						stabilizing = true;
						return async ({ update }) => {
							try {
								await update();
							} finally {
								stabilizing = false;
							}
						};
					}}
				>
					<Button type="submit" variant="soft-amber" size="sm" loading={stabilizing} loadingText="Stabilizing…">
						Stabilize critical regions
					</Button>
				</form>
			</div>
		{/if}

		<!-- Command ribbon: the five network figures in one ruled strip -->
		<section class="panel animate-rise-in overflow-hidden rounded-sm" aria-label="Network register">
			<div class="grid grid-cols-2 divide-x divide-y divide-line/10 sm:grid-cols-3 xl:grid-cols-5 xl:divide-y-0">
				<div class="p-3">
					<p class="text-[9px] uppercase tracking-[0.16em] text-fg-faint">Network health</p>
					<p
						class="data mt-1 text-xl font-bold leading-none {healthTone(networkHealth)}"
						use:countUp={{ value: networkHealth, format: (n) => `${Math.round(n)}` }}
					>
						0
					</p>
					<div class="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-0">
						<div
							class="h-full rounded-full transition-all duration-700 {networkHealth >= 85
								? 'bg-positive'
								: networkHealth >= 65
									? 'bg-warning'
									: 'bg-hostile'}"
							style:width="{networkHealth}%"
						></div>
					</div>
					<p class="mt-1 text-[10px] uppercase tracking-wide {healthTone(networkHealth)}">
						{healthLabel(networkHealth)}
					</p>
				</div>
				<div class="p-3">
					<p class="text-[9px] uppercase tracking-[0.16em] text-fg-faint">Average supply</p>
					<p
						class="data mt-1 text-xl font-bold leading-none {factorTone(data.summary.avgFactor)}"
						use:countUp={{ value: data.summary.avgFactor * 100, format: (n) => `${Math.round(n)}%` }}
					>
						0%
					</p>
					<p class="mt-1 text-[10px] text-fg-muted">across {data.regions.length} regions</p>
				</div>
				<div class="p-3">
					<p class="text-[9px] uppercase tracking-[0.16em] text-fg-faint">Vulnerable</p>
					<p class="data mt-1 text-xl font-bold leading-none text-warning" use:countUp={data.summary.vulnerable}>0</p>
					<p class="mt-1 text-[10px] text-fg-muted">below 75% supply</p>
				</div>
				<div class="p-3">
					<p class="text-[9px] uppercase tracking-[0.16em] text-fg-faint">Sea lift regions</p>
					<p class="data mt-1 text-xl font-bold leading-none text-friendly-fg" use:countUp={data.summary.seaLift}>0</p>
					<p class="mt-1 text-[10px] text-fg-muted">ports / ferries / RORO</p>
				</div>
				<div class="p-3">
					<p class="text-[9px] uppercase tracking-[0.16em] text-fg-faint">Daily demand</p>
					<p class="data mt-1 text-xl font-bold leading-none text-fg" use:countUp={data.summary.totalDemand}>0</p>
					<p class="mt-1 text-[10px] text-fg-muted">units + factories</p>
				</div>
			</div>
		</section>

		<!-- Corridor schematic: regions as nodes on the state spine, links coloured by integrity -->
		<section class="panel animate-rise-in overflow-hidden rounded-sm">
			<header
				class="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/15 bg-surface-0/40 px-3 py-2"
			>
				<div>
					<h2 class="section-title">Corridor schematic</h2>
					<p class="mt-0.5 text-[10px] text-fg-faint">Region nodes on the state spine · node label is supply factor</p>
				</div>
				<div
					class="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[9px] uppercase tracking-wide text-fg-faint"
				>
					<span class="flex items-center gap-1"><span class="size-1.5 rounded-full bg-friendly"></span>intact</span>
					<span class="flex items-center gap-1"><span class="size-1.5 rounded-full bg-warning"></span>strained</span>
					<span class="flex items-center gap-1"><span class="size-1.5 rounded-full bg-hostile"></span>broken</span>
				</div>
			</header>
			<div class="overflow-x-auto px-2 pb-2 pt-3" role="img" aria-label="Route integrity by region">
				<div class="min-w-max">
					<div class="flex items-end gap-0.5 border-b border-line/30">
						{#each data.regions as r (r.id)}
							<div class="flex w-[5.25rem] shrink-0 flex-col items-center">
								<span class="data text-[9px] {factorTone(r.factor)}">{Math.round(r.factor * 100)}%</span>
								<span class="mt-1 size-2.5 rounded-full border-2 bg-surface-2 {integrityRing(r.routes.routeIntegrity)}"
								></span>
								<span class="h-5 w-px {integrityTone(r.routes.routeIntegrity)}"></span>
							</div>
						{/each}
					</div>
					<div class="flex gap-0.5 pt-1">
						{#each data.regions as r (r.id)}
							<span class="w-[5.25rem] shrink-0 truncate px-0.5 text-center text-[9px] text-fg-muted" title={r.name}>
								{r.name}
							</span>
						{/each}
					</div>
				</div>
			</div>
		</section>

		<div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
			<!-- Depot ledger -->
			<section class="panel animate-rise-in min-w-0 rounded-sm p-4">
				<div class="mb-3 flex items-center justify-between gap-2">
					<h2 class="section-title">Depot ledger</h2>
					<span class="data text-[11px] text-fg-muted">{data.regions.length} REG</span>
				</div>
				<div class="rise-stagger space-y-2.5">
					{#each data.regions as r, index (r.id)}
						{const cap = $derived(capacityShare(r.capacity, r.demand))}
						<article class="panel-muted animate-rise-in overflow-hidden rounded-sm">
							<!-- Ledger head: line number, coat, name, works, factor -->
							<div
								class="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-line/10 bg-surface-0/40 px-3 py-2"
							>
								<span class="data text-[10px] text-fg-faint">{String(index + 1).padStart(2, "0")}</span>
								<img src={r.coat} alt="" class="size-5 shrink-0 rounded-sm object-cover" />
								<span class="min-w-0 text-sm font-semibold text-fg break-words">{r.name}</span>
								<span class="text-[10px] uppercase tracking-wide text-fg-faint">
									{r.terrain} · INF {r.infrastructure}
								</span>
								<span class="ml-auto flex items-center gap-1.5">
									{#if r.factor < 0.5}
										<Badge tone="red" size="xs">Critical</Badge>
									{:else if r.factor < 0.75}
										<Badge tone="amber" size="xs">Strained</Badge>
									{:else}
										<Badge tone="green" size="xs">Stable</Badge>
									{/if}
									<span class="data text-lg leading-none {factorTone(r.factor)}">{Math.round(r.factor * 100)}%</span>
								</span>
							</div>

							<!-- Gauges: supply, route integrity, capacity -->
							<div class="space-y-1.5 px-3 py-2.5">
								<div class="flex items-center gap-2">
									<span class="w-14 shrink-0 text-[9px] uppercase tracking-[0.14em] text-fg-faint">Supply</span>
									<div class="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-0">
										<div
											class="h-full {barTone(r.factor)} progress-shine transition-[width] duration-700 ease-out"
											style:width="{Math.max(4, r.factor * 100)}%"
										></div>
									</div>
									<span class="data w-9 text-right text-[10px] text-fg-muted">{Math.round(r.factor * 100)}%</span>
								</div>
								<div class="flex items-center gap-2">
									<span class="w-14 shrink-0 text-[9px] uppercase tracking-[0.14em] text-fg-faint">Routes</span>
									<div class="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-0">
										<div
											class="h-full {integrityTone(r.routes.routeIntegrity)} transition-[width] duration-700 ease-out"
											style:width="{Math.max(2, r.routes.routeIntegrity * 100)}%"
										></div>
									</div>
									<span class="data w-9 text-right text-[10px] text-fg-muted">
										{Math.round(r.routes.routeIntegrity * 100)}%
									</span>
								</div>
								<div class="flex items-center gap-2">
									<span class="w-14 shrink-0 text-[9px] uppercase tracking-[0.14em] text-fg-faint">Capacity</span>
									<div class="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-0">
										<div
											class="h-full {cap >= 100
												? 'bg-friendly'
												: cap >= 70
													? 'bg-warning'
													: 'bg-hostile'} transition-[width] duration-700 ease-out"
											style:width="{Math.max(2, cap)}%"
										></div>
									</div>
									<span class="data w-9 text-right text-[10px] text-fg-muted">{cap}%</span>
								</div>
							</div>

							<!-- Manifest chips -->
							<div class="flex flex-wrap items-center gap-1 px-3 pb-2">
								{#if r.hub.supplyHub}
									<span class={chipCls} title="Supply hub">
										<IconHub class="size-3 text-friendly" /> HUB {r.hub.supplyHub}
									</span>
								{/if}
								{#if r.hub.depot}
									<span class={chipCls} title="Depot">
										<IconDepot class="size-3 text-primary-fg" /> DEP {r.hub.depot}
									</span>
								{/if}
								{#each manifest(r) as entry (entry.code)}
									<span class={chipCls}>
										<span class={chipKey}>{entry.code}</span>
										<span class={entry.tone ?? "text-fg-soft"}>{entry.value}</span>
									</span>
								{/each}
								<span class="ml-auto flex items-center gap-1 font-mono text-[10px] text-fg-muted">
									<IconLocation class="size-3" /> CAP {r.capacity} / DEM {r.demand}
								</span>
							</div>

							<!-- Exceptions -->
							{#if r.reasons.length}
								<div class="flex flex-wrap gap-1 border-t border-line/10 px-3 py-1.5">
									{#each r.reasons as reason}
										<Badge tone="neutral" size="xs">{reason}</Badge>
									{/each}
								</div>
							{/if}

							<!-- Desk actions -->
							<div class="flex flex-wrap gap-1.5 border-t border-line/10 px-3 py-2">
								<form method="POST" action="?/repair" use:enhance>
									<input type="hidden" name="regionId" value={r.id} />
									<Button type="submit" variant="secondary" size="xs">Repair infrastructure</Button>
								</form>
								<form method="POST" action="?/ration" use:enhance>
									<input type="hidden" name="regionId" value={r.id} />
									<Button
										type="submit"
										variant="soft-amber"
										size="xs"
										title="Emergency rationing/airdrop: immediate supply boost"
									>
										Emergency rationing
									</Button>
								</form>
							</div>
						</article>
					{/each}
				</div>
			</section>

			<!-- Dispatch station -->
			<aside class="flex min-w-0 flex-col gap-4" aria-label="Dispatch desk">
				{#if data.recommendation}
					<div class="panel animate-rise-in rounded-sm border-friendly/25 p-3">
						<div class="flex items-center justify-between gap-2">
							<h2 class="section-title">Recommended dispatch</h2>
							<Button type="button" variant="soft-blue" size="xs" onclick={pickWorstTarget}>Apply</Button>
						</div>
						<p class="mt-1 text-xs text-fg-muted">
							Send surplus from <span class="text-fg">{data.recommendation.originName}</span> to
							<span class="text-fg">{data.recommendation.targetName}</span>
							({Math.round(data.recommendation.targetFactor * 100)}% supply).
						</p>
					</div>
				{/if}

				<!-- Waybill manifest -->
				<section class="animate-rise-in min-w-0">
					<div class="paper rounded-sm p-4">
						<div class="flex items-center justify-between gap-2">
							<h2 class="section-title"><IconReceipt class="size-4" /> Dispatch station</h2>
							<span class="font-mono text-[9px] uppercase tracking-[0.18em] opacity-55">{routeMode}</span>
						</div>

						<form
							method="POST"
							action="?/convoy"
							use:enhance={() => {
								dispatching = true;
								return async ({ update }) => {
									dispatching = false;
									await update();
								};
							}}
							class="mt-3 space-y-3 text-sm"
						>
							<!-- Waybill head -->
							<div class="border border-line/20">
								<div
									class="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-line/25 px-2.5 py-1.5"
								>
									<span class="font-mono text-[9px] uppercase tracking-[0.22em] text-fg-muted">Waybill</span>
									<span class="data text-xs font-bold text-fg">{waybillNo}</span>
									<span class="stamp animate-stamp" style="--stamp-tilt: -4deg">{routeMode}</span>
								</div>

								<!-- Origin → mode → target strip -->
								<div class="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-2.5 py-3">
									<div class="min-w-0">
										<p class="text-[9px] tracking-[0.18em] text-fg-muted uppercase">Consignor</p>
										<p class="text-sm font-semibold text-fg break-words">{origin?.name ?? "—"}</p>
										<p class="data text-[10px] text-fg-muted">
											REG {pad(origin?.id ?? 0)} · {origin ? Math.round(origin.factor * 100) : 0}%
										</p>
									</div>
									<div class="flex flex-col items-center gap-0.5 px-1 text-fg-muted">
										{#if canSeaLift}
											<IconShip class="size-4" />
										{:else}
											<IconTruck class="size-4" />
										{/if}
										<IconArrowRight class="size-3.5 text-fg-faint" />
										<span class="text-[8px] uppercase tracking-[0.16em]">{canSeaLift ? "Sea" : "Land"}</span>
									</div>
									<div class="min-w-0 text-right">
										<p class="text-[9px] tracking-[0.18em] text-fg-muted uppercase">Consignee</p>
										<p class="text-sm font-semibold text-fg break-words">{target?.name ?? "—"}</p>
										<p class="data text-[10px] text-fg-muted">
											REG {pad(target?.id ?? 0)} · {target ? Math.round(target.factor * 100) : 0}%
										</p>
									</div>
								</div>
							</div>

							<div class="grid gap-2 sm:grid-cols-2">
								<div class="min-w-0">
									<label
										for="convoy-origin"
										class="mb-1 flex items-center gap-2 text-[10px] tracking-wide text-fg-muted uppercase"
									>
										Origin {#if data.recommendation && Number(originRegionId) === data.recommendation.originRegionId}
											<Badge tone="green" size="xs">Rec</Badge>
										{/if}
									</label>
									<SearchSelect
										id="convoy-origin"
										name="originRegionId"
										items={regionItems}
										bind:value={originRegionId}
										showId
										placeholder="Choose origin region…"
										searchPlaceholder="Search regions…"
										searchLabel="Search origin regions"
										empty="No region by that name."
									/>
								</div>
								<div class="min-w-0">
									<label
										for="convoy-target"
										class="mb-1 flex items-center gap-2 text-[10px] tracking-wide text-fg-muted uppercase"
									>
										Target {#if data.recommendation && Number(targetRegionId) === data.recommendation.targetRegionId}
											<Badge tone="green" size="xs">Rec</Badge>
										{/if}
									</label>
									<SearchSelect
										id="convoy-target"
										name="targetRegionId"
										items={regionItems}
										bind:value={targetRegionId}
										showId
										placeholder="Choose target region…"
										searchPlaceholder="Search regions…"
										searchLabel="Search target regions"
										empty="No region by that name."
									/>
								</div>
							</div>

							<label class="block">
								<span class="mb-1 block text-[10px] uppercase tracking-wide text-fg-muted">Cargo</span>
								<div class="flex items-center gap-2">
									<input
										name="cargo"
										type="number"
										min="1"
										max="500"
										bind:value={cargo}
										class="field-control min-h-10 w-full rounded-sm px-2 py-1.5 font-mono text-sm"
									/>
									<span class="shrink-0 text-[10px] uppercase tracking-wide text-fg-muted">units</span>
								</div>
								<div class="mt-1.5 flex flex-wrap gap-1">
									{#each [50, 100, 200, 500] as preset}
										<Button
											type="button"
											size="xs"
											variant={cargo === preset ? "soft-emerald" : "subtle"}
											onclick={() => (cargo = preset)}
										>
											{preset}
										</Button>
									{/each}
								</div>
							</label>

							<label class="block">
								<span class="mb-1 block text-[10px] uppercase tracking-wide text-fg-muted">Escort package</span>
								<div class="grid gap-1.5 sm:grid-cols-3">
									{#each Object.entries(ESCORT_PACKAGES) as [key, pkg] (key)}
										<button
											type="button"
											class={buttonClass({
												variant: escort === key ? "soft-blue" : "secondary",
												size: "sm",
												class:
													"h-auto flex-col items-stretch justify-start gap-1 whitespace-normal px-2 py-1.5 text-left"
											})}
											aria-pressed={escort === key}
											onclick={() => (escort = key as "none" | "armed" | "heavy")}
										>
											<span class="flex items-center justify-between gap-1">
												<span class="text-[11px] font-semibold">{pkg.label}</span>
												{#if escort === key}<span class="text-[9px] uppercase">Sel</span>{/if}
											</span>
											<span class="mt-0.5 block text-[10px] leading-tight opacity-70">{pkg.description}</span>
											<span class="mt-1 block text-[9px] {pkg.riskReduction > 0 ? 'text-positive-fg' : 'opacity-60'}">
												{pkg.riskReduction > 0
													? `-${Math.round(pkg.riskReduction * 100)}% intercept risk`
													: "No extra protection"}
											</span>
										</button>
									{/each}
								</div>
								<input type="hidden" name="escort" value={escort} />
							</label>

							<!-- Charges -->
							<dl class="divide-y divide-dashed divide-line/20 border-y border-line/20 text-xs">
								<div class="flex items-center justify-between gap-2 py-1.5">
									<dt class="flex items-center gap-1.5 text-fg-muted"><IconMoney class="size-3.5" /> Freight cost</dt>
									<dd class="data font-semibold text-fg">{formatMoney(estCost)}</dd>
								</div>
								<div class="flex items-center justify-between gap-2 py-1.5">
									<dt class="flex items-center gap-1.5 text-fg-muted"><IconShield class="size-3.5" /> Escort</dt>
									<dd class="text-fg">
										{escortPkg.label}{escortPkg.riskReduction > 0
											? ` (-${Math.round(escortPkg.riskReduction * 100)}% risk)`
											: ""}
									</dd>
								</div>
								<div class="flex items-center justify-between gap-2 py-1.5">
									<dt class="flex items-center gap-1.5 text-fg-muted"><IconClock class="size-3.5" /> ETA</dt>
									<dd class="data text-fg">{estEta}</dd>
								</div>
								<div class="flex items-center justify-between gap-2 py-1.5">
									<dt class="flex items-center gap-1.5 text-fg-muted">
										<IconCalendar class="size-3.5" /> Target supply
									</dt>
									<dd class="data {target ? factorTone(target.factor) : 'text-fg-muted'}">
										{target ? `${Math.round(target.factor * 100)}%` : "—"}
									</dd>
								</div>
								<div class="flex items-center justify-between gap-2 py-1.5">
									<dt class="flex items-center gap-1.5 text-fg-muted">
										<IconReceipt class="size-3.5" /> Estimated boost
									</dt>
									<dd class="data text-positive-fg">{estBoostPct > 0 ? `+${estBoostPct}% capacity` : "—"}</dd>
								</div>
							</dl>

							{#if target}
								<div>
									<div class="mb-1 flex justify-between text-[10px] text-fg-muted">
										<span>Projected impact</span>
										<span class="data">
											{Math.round(target.factor * 100)}% → {Math.min(
												100,
												Math.round((target.factor + estBoost) * 100)
											)}%
										</span>
									</div>
									<div class="flex h-1.5 overflow-hidden rounded-full bg-ink/15">
										<div class="h-full bg-ink/40" style:width="{Math.min(100, target.factor * 100)}%"></div>
										<div
											class="h-full bg-positive/80 transition-all duration-300"
											style:width="{Math.max(0, Math.min(100 - target.factor * 100, estBoost * 100))}%"
										></div>
									</div>
								</div>
							{/if}

							<Button
								type="submit"
								variant="success"
								block
								loading={dispatching}
								loadingText="Dispatching convoy…"
								disabled={!originRegionId || !targetRegionId || originRegionId === targetRegionId}
							>
								Dispatch convoy
							</Button>
							{#if originRegionId === targetRegionId}
								<p class="text-[11px] text-warning">Pick a different origin and target.</p>
							{/if}
						</form>
					</div>
				</section>

				<!-- Convoy performance, as a ruled ledger -->
				<section class="panel animate-rise-in rounded-sm p-4">
					<h2 class="section-title mb-2">Convoy performance</h2>
					<dl class="divide-y divide-dashed divide-line/15 font-mono text-xs">
						<div class="flex justify-between py-1">
							<dt class="text-fg-muted">Delivered</dt>
							<dd class="text-positive-fg">{data.summary.delivered}</dd>
						</div>
						<div class="flex justify-between py-1">
							<dt class="text-fg-muted">Intercepted / lost</dt>
							<dd class="text-warning">{data.summary.intercepted + data.summary.lost}</dd>
						</div>
						<div class="flex justify-between py-1">
							<dt class="text-fg-muted">Cargo delivered</dt>
							<dd class="text-fg">{data.summary.deliveredCargo}</dd>
						</div>
						<div class="flex justify-between py-1">
							<dt class="text-fg-muted">Success rate</dt>
							<dd class="text-friendly-fg">{Math.round(data.summary.successRate * 100)}%</dd>
						</div>
					</dl>
				</section>
			</aside>
		</div>

		<!-- Recent convoys as a track -->
		<section class="panel animate-rise-in rounded-sm p-4">
			<div class="mb-3 flex items-center justify-between gap-2">
				<h2 class="section-title">Recent convoys</h2>
				<span class="data text-[11px] text-fg-muted">{data.convoys.length} ORD</span>
			</div>
			{#if data.convoys.length === 0}
				<div class="panel-muted rounded-sm px-4 py-6 text-center text-sm text-fg-muted">No convoy orders yet.</div>
			{:else}
				<ol class="rise-stagger grid gap-2 md:grid-cols-2">
					{#each data.convoys as c (c.id)}
						{const p = $derived(convoyProgress(c.createdAt, c.travelHours))}
						{const arrived = $derived(p >= 1)}
						{const tone = $derived(outcomeTone(c.outcome))}
						<li class="panel-muted animate-rise-in min-w-0 rounded-sm p-3 text-xs">
							<div class="flex items-center justify-between gap-2">
								<span class="data text-fg-soft">#{String(c.id).padStart(4, "0")}</span>
								<span class="min-w-0 flex-1 text-fg break-words">{c.originName} → {c.targetName}</span>
								<Badge tone={tone.badge} size="xs">{c.outcome}</Badge>
							</div>

							<!-- Track: origin and target stations, car marker on the run -->
							<div class="relative mt-2 h-5" aria-hidden="true">
								<div class="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-line/25"></div>
								<div
									class="absolute left-0 top-1/2 h-px -translate-y-1/2 opacity-80 {tone.bg} transition-[width] duration-1000 ease-linear"
									style:width="{Math.max(2, p * 100)}%"
								></div>
								{#each [0, 50, 100] as stop}
									<span
										class="absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-line/40 bg-surface-3"
										style:left="{stop}%"
									></span>
								{/each}
								<span
									class="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 {tone.text} transition-[left] duration-1000 ease-linear {arrived
										? 'opacity-80'
										: ''}"
									style:left="{Math.max(2, p * 100)}%"
								>
									<IconTruck class="size-4" />
								</span>
							</div>
							<div class="flex items-center justify-between gap-2 text-[9px] tracking-wide text-fg-faint uppercase">
								<span class="min-w-0 truncate" title={c.originName}>{c.originName}</span>
								<span class="data shrink-0">ETA {convoyEta(c.createdAt, c.travelHours)}</span>
								<span class="min-w-0 truncate text-right" title={c.targetName}>{c.targetName}</span>
							</div>

							<div class="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-[10px] text-fg-muted">
								<span>{c.cargo} units</span>
								<span>{formatMoney(c.cost)}</span>
								<span>{c.interceptionChance}% intercept</span>
								<span>escort {c.escortPoints}</span>
								<span>{c.travelHours}h</span>
							</div>
						</li>
					{/each}
				</ol>
			{/if}
		</section>
	{/if}
</PageContainer>
