<script lang="ts">
	import { untrack } from "svelte";
	import { enhance } from "$app/forms";
	import { countUp } from "#lib/utils/count-up.js";
	import { formatMoney } from "#lib/utils/money.js";
	import { ESCORT_PACKAGES, convoyCost, convoyBoost } from "#lib/config/index.js";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import FluentBox from "~icons/fluent/box-24-regular";

	const { data, form } = $props();
	let originRegionId = $state(untrack(() => data.regions[0]?.id ?? 0));
	let targetRegionId = $state(untrack(() => data.regions[1]?.id ?? data.regions[0]?.id ?? 0));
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

	const origin = $derived(data.regions.find((r: any) => r.id === Number(originRegionId)));
	const target = $derived(data.regions.find((r: any) => r.id === Number(targetRegionId)));
	const estCost = $derived(convoyCost(Math.max(0, Math.floor(Number(cargo) || 0)), escort));
	const escortPkg = $derived(ESCORT_PACKAGES[escort]);
	const canSeaLift = $derived((origin?.routes?.seaCapacity ?? 0) > 0 && (target?.routes?.seaCapacity ?? 0) > 0);
	const estBoost = $derived(target ? convoyBoost(Math.max(0, Math.floor(Number(cargo) || 0)), target.demand || 0) : 0);
	const estBoostPct = $derived(Math.round(estBoost * 100));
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
	function pickWorstTarget() {
		const worst = [...data.regions].sort((a: any, b: any) => a.factor - b.factor)[0];
		if (worst) targetRegionId = worst.id;
	}
</script>

<svelte:head>
	<title>Supply & Logistics</title>
</svelte:head>

<PageContainer maxWidth="7xl">
	<PageHeader
		title="Supply, routes and depots"
		subtitle="Bridges, railways and streets move supply over land. Ports, ferries and RORO transports move it shore-to-shore. Supply hubs and depots keep armies and factories running — and they can be damaged by strikes on routes, hubs and depots."
		icon={FluentBox}
		documentTitle={false}
	>
		{#snippet actions()}
			<span class="text-[10px] uppercase tracking-[0.25em] text-fg-muted">Logistics Command</span>
		{/snippet}
	</PageHeader>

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
					<button
						type="submit"
						disabled={stabilizing}
						class="rounded-sm border border-warning/40 bg-warning/15 px-3 py-1.5 text-xs font-medium text-warning transition hover:bg-warning/25 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
					>
						{stabilizing ? "Stabilizing…" : "Stabilize critical regions"}
					</button>
				</form>
			</div>
		{/if}
		<div class="rise-stagger grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
			<div
				class="panel animate-rise-in rounded-sm p-4 transition-colors duration-200 hover:border-line/30 hover:bg-surface-5"
			>
				<div class="text-xs uppercase tracking-widest text-fg-muted">Network health</div>
				<div class="mt-2 flex items-end gap-2">
					<div
						class="text-2xl font-semibold {healthTone(networkHealth)}"
						use:countUp={{ value: networkHealth, format: (n) => `${Math.round(n)}` }}
					>
						0
					</div>
					<div class="pb-1 text-xs uppercase tracking-wide {healthTone(networkHealth)}">
						{healthLabel(networkHealth)}
					</div>
				</div>
				<div class="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-0">
					<div
						class="h-full rounded-full transition-all duration-700 {networkHealth >= 85
							? 'bg-positive'
							: networkHealth >= 65
								? 'bg-warning'
								: 'bg-hostile'}"
						style:width="{networkHealth}%"
					></div>
				</div>
			</div>
			<div
				class="panel animate-rise-in rounded-sm p-4 transition-colors duration-200 hover:border-line/30 hover:bg-surface-5"
			>
				<div class="text-xs uppercase tracking-widest text-fg-muted">Average supply</div>
				<div
					class="mt-2 text-2xl font-semibold {factorTone(data.summary.avgFactor)}"
					use:countUp={{ value: data.summary.avgFactor * 100, format: (n) => `${Math.round(n)}%` }}
				>
					0%
				</div>
			</div>
			<div
				class="panel animate-rise-in rounded-sm p-4 transition-colors duration-200 hover:border-line/30 hover:bg-surface-5"
			>
				<div class="text-xs uppercase tracking-widest text-fg-muted">Vulnerable regions</div>
				<div class="mt-2 text-2xl font-semibold text-warning" use:countUp={data.summary.vulnerable}>0</div>
				<div class="text-xs text-fg-muted">below 75% supply</div>
			</div>
			<div
				class="panel animate-rise-in rounded-sm p-4 transition-colors duration-200 hover:border-line/30 hover:bg-surface-5"
			>
				<div class="text-xs uppercase tracking-widest text-fg-muted">Sea lift regions</div>
				<div class="mt-2 text-2xl font-semibold text-friendly-fg" use:countUp={data.summary.seaLift}>0</div>
				<div class="text-xs text-fg-muted">ports / ferries / RORO</div>
			</div>
			<div
				class="panel animate-rise-in rounded-sm p-4 transition-colors duration-200 hover:border-line/30 hover:bg-surface-5"
			>
				<div class="text-xs uppercase tracking-widest text-fg-muted">Daily demand</div>
				<div class="mt-2 text-2xl font-semibold text-fg" use:countUp={data.summary.totalDemand}>0</div>
				<div class="text-xs text-fg-muted">units + factories</div>
			</div>
		</div>

		<div class="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
			<section class="panel animate-rise-in rounded-sm p-4">
				<div class="mb-3 flex items-center justify-between">
					<h2 class="text-sm font-semibold uppercase tracking-widest text-fg-soft">Region supply network</h2>
					<span class="text-xs text-fg-muted">{data.regions.length} regions</span>
				</div>
				<div class="rise-stagger space-y-3">
					{#each data.regions as r (r.id)}
						<div class="panel-muted animate-rise-in rounded-sm p-3 transition-colors duration-200 hover:border-line/30">
							<div class="flex flex-wrap items-center justify-between gap-2">
								<div class="flex items-center gap-2">
									<img src={r.coat} alt="" class="h-6 w-6 rounded-sm object-cover" />
									<div>
										<div class="flex items-center gap-2">
											<div class="font-medium text-fg">{r.name}</div>
											{#if r.factor < 0.5}
												<span
													class="rounded-full border border-hostile/30 bg-hostile/10 px-1.5 py-0.5 text-[10px] tracking-wide text-hostile-fg"
												>
													CRITICAL
												</span>
											{:else if r.factor < 0.75}
												<span
													class="rounded-full border border-warning/30 bg-warning/10 px-1.5 py-0.5 text-[10px] tracking-wide text-warning"
												>
													STRAINED
												</span>
											{/if}
										</div>
										<div class="text-xs text-fg-muted">{r.terrain} · infra {r.infrastructure}</div>
									</div>
								</div>
								<div class="text-right">
									<div class="font-semibold {factorTone(r.factor)}">{Math.round(r.factor * 100)}%</div>
									<div class="text-xs text-fg-muted">{r.capacity} cap / {r.demand} demand</div>
								</div>
							</div>
							<div class="mt-2 h-2 overflow-hidden rounded-full bg-surface-0">
								<div
									class="h-full {barTone(r.factor)} progress-shine transition-[width] duration-700 ease-out"
									style:width="{Math.max(4, r.factor * 100)}%"
								></div>
							</div>
							<div class="mt-2 grid gap-2 text-xs text-fg-soft sm:grid-cols-2 xl:grid-cols-4">
								<div><span class="text-fg-muted">Roads/streets:</span> {r.routes.roads}</div>
								<div><span class="text-fg-muted">Railways:</span> {r.routes.railways}</div>
								<div><span class="text-fg-muted">Bridges:</span> {r.routes.bridges}</div>
								<div>
									<span class="text-fg-muted">Route integrity:</span>
									<span class={r.routes.routeIntegrity < 1 ? "text-warning" : "text-fg-soft"}>
										{Math.round(r.routes.routeIntegrity * 100)}%
									</span>
								</div>
								<div><span class="text-fg-muted">Port:</span> {r.routes.port}</div>
								<div><span class="text-fg-muted">Ferries:</span> {r.routes.ferries}</div>
								<div><span class="text-fg-muted">RORO:</span> {r.routes.roro}</div>
								<div><span class="text-fg-muted">Sea lift:</span> {r.routes.seaCapacity}</div>
								<div><span class="text-fg-muted">Supply hub:</span> {r.hub.supplyHub}</div>
								<div><span class="text-fg-muted">Depot:</span> {r.hub.depot}</div>
								<div><span class="text-fg-muted">Factories:</span> {r.hub.factoryCount}</div>
								<div><span class="text-fg-muted">Blockade:</span> {Math.round(r.blockadeStrength * 100)}%</div>
							</div>
							{#if r.reasons.length}
								<div class="mt-2 flex flex-wrap gap-1.5">
									{#each r.reasons as reason}
										<span class="rounded-full border border-line/30 bg-surface-4 px-2 py-0.5 text-[11px] text-fg-muted">
											{reason}
										</span>
									{/each}
								</div>
							{/if}
							<div class="mt-2 flex flex-wrap gap-2">
								<form method="POST" action="?/repair" use:enhance>
									<input type="hidden" name="regionId" value={r.id} />
									<button
										type="submit"
										class="rounded-sm border border-line/40 px-2 py-1 text-[11px] text-fg-soft transition hover:border-line/70 hover:text-fg"
									>
										Repair infrastructure
									</button>
								</form>
								<form method="POST" action="?/ration" use:enhance>
									<input type="hidden" name="regionId" value={r.id} />
									<button
										type="submit"
										class="rounded-sm border border-warning/40 bg-warning/10 px-2 py-1 text-[11px] text-warning transition hover:bg-warning/20"
										title="Emergency rationing/airdrop: immediate supply boost"
									>
										Emergency rationing
									</button>
								</form>
							</div>
						</div>
					{/each}
				</div>
			</section>

			<div class="flex flex-col gap-4">
				<section class="panel animate-rise-in rounded-sm p-4">
					<h2 class="mb-3 text-sm font-semibold uppercase tracking-widest text-fg-soft">Convoy performance</h2>
					<div class="grid grid-cols-2 gap-2 text-sm">
						<div class="rounded-sm bg-surface-2 p-2">
							<div class="text-[11px] text-fg-muted">Delivered</div>
							<div class="font-semibold text-positive-fg">{data.summary.delivered}</div>
						</div>
						<div class="rounded-sm bg-surface-2 p-2">
							<div class="text-[11px] text-fg-muted">Intercepted/Lost</div>
							<div class="font-semibold text-warning">{data.summary.intercepted + data.summary.lost}</div>
						</div>
						<div class="rounded-sm bg-surface-2 p-2">
							<div class="text-[11px] text-fg-muted">Cargo delivered</div>
							<div class="font-semibold text-fg">{data.summary.deliveredCargo}</div>
						</div>
						<div class="rounded-sm bg-surface-2 p-2">
							<div class="text-[11px] text-fg-muted">Success rate</div>
							<div class="font-semibold text-friendly-fg">{Math.round(data.summary.successRate * 100)}%</div>
						</div>
					</div>
					{#if data.recommendation}
						<div class="mt-3 rounded-sm border border-friendly/20 bg-friendly/5 p-3 text-xs">
							<div class="font-medium text-friendly-fg">Recommended dispatch</div>
							<div class="mt-1 text-fg-muted">
								Send surplus from <span class="text-fg">{data.recommendation.originName}</span> to
								<span class="text-fg">{data.recommendation.targetName}</span>
								({Math.round(data.recommendation.targetFactor * 100)}% supply).
							</div>
							<button
								type="button"
								class="mt-2 rounded-sm border border-friendly/30 px-2 py-1 text-friendly-fg transition hover:bg-friendly/10"
								onclick={() => {
									const rec = data.recommendation;
									if (!rec) return;
									originRegionId = rec.originRegionId;
									targetRegionId = rec.targetRegionId;
									cargo = Math.max(50, Math.min(200, Math.floor(rec.originSpare || 100)));
								}}
							>
								Apply suggestion
							</button>
						</div>
					{/if}
				</section>

				<section class="panel animate-rise-in rounded-sm p-4">
					<div class="mb-3 flex items-center justify-between gap-2">
						<h2 class="text-sm font-semibold uppercase tracking-widest text-fg-soft">Dispatch convoy</h2>
						<button
							type="button"
							class="text-[11px] text-warning/90 transition hover:text-warning"
							onclick={pickWorstTarget}
						>
							Prioritize weakest
						</button>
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
						class="space-y-3 text-sm"
					>
						<label class="block">
							<span class="mb-1 flex items-center gap-2 text-xs text-fg-muted">
								Origin {#if data.recommendation && Number(originRegionId) === data.recommendation.originRegionId}<span
										class="rounded-full border border-friendly/30 bg-friendly/10 px-1.5 py-0.5 text-[10px] text-friendly-fg"
									>
										recommended
									</span>{/if}
							</span>
							<select
								name="originRegionId"
								bind:value={originRegionId}
								class="w-full rounded-sm border border-line/25 bg-surface-2 px-3 py-2 text-fg"
							>
								{#each data.regions as r (r.id)}
									<option value={r.id}>{r.name} ({Math.round(r.factor * 100)}%)</option>
								{/each}
							</select>
						</label>
						<label class="block">
							<span class="mb-1 flex items-center gap-2 text-xs text-fg-muted">
								Target {#if data.recommendation && Number(targetRegionId) === data.recommendation.targetRegionId}<span
										class="rounded-full border border-friendly/30 bg-friendly/10 px-1.5 py-0.5 text-[10px] text-friendly-fg"
									>
										recommended
									</span>{/if}
							</span>
							<select
								name="targetRegionId"
								bind:value={targetRegionId}
								class="w-full rounded-sm border border-line/25 bg-surface-2 px-3 py-2 text-fg"
							>
								{#each data.regions as r (r.id)}
									<option value={r.id}>{r.name} ({Math.round(r.factor * 100)}%)</option>
								{/each}
							</select>
						</label>
						<label class="block">
							<span class="mb-1 block text-xs text-fg-muted">Cargo</span>
							<input
								name="cargo"
								type="number"
								min="1"
								max="500"
								bind:value={cargo}
								class="w-full rounded-sm border border-line/25 bg-surface-2 px-3 py-2 text-fg"
							/>
							<div class="mt-2 flex flex-wrap gap-1.5">
								{#each [50, 100, 200, 500] as preset}
									<button
										type="button"
										class="rounded-sm border px-2 py-1 text-[11px] transition {cargo === preset
											? 'border-positive/50 bg-positive/15 text-positive-fg'
											: 'border-line/25 text-fg-muted hover:border-line/50 hover:text-fg'}"
										onclick={() => (cargo = preset)}
									>
										{preset}
									</button>
								{/each}
							</div>
						</label>

						<label class="block">
							<span class="mb-1 block text-xs text-fg-muted">Escort package</span>
							<div class="grid gap-2 sm:grid-cols-3">
								{#each Object.entries(ESCORT_PACKAGES) as [key, pkg] (key)}
									<button
										type="button"
										class="rounded-sm border px-3 py-2 text-left transition {escort === key
											? 'border-friendly/50 bg-friendly/12 ring-1 ring-friendly/30'
											: 'border-line/25 bg-surface-2 hover:border-line/50'}"
										onclick={() => (escort = key as "none" | "armed" | "heavy")}
									>
										<div class="flex items-center justify-between gap-2">
											<span class="text-xs font-medium text-fg">{pkg.label}</span>
											{#if escort === key}<span class="text-[10px] text-friendly-fg">selected</span>{/if}
										</div>
										<div class="mt-1 text-[11px] text-fg-muted">{pkg.description}</div>
										<div class="mt-2 text-[10px] {pkg.riskReduction > 0 ? 'text-positive-fg' : 'text-fg-muted'}">
											{pkg.riskReduction > 0
												? `-${Math.round(pkg.riskReduction * 100)}% intercept risk`
												: "No extra protection"}
										</div>
									</button>
								{/each}
							</div>
							<input type="hidden" name="escort" value={escort} />
						</label>

						<div class="rounded-sm border border-line/20 bg-surface-2 p-3 text-xs text-fg-muted">
							<div class="flex items-center justify-between">
								<span>Estimated cost</span><span class="text-fg">{formatMoney(estCost)}</span>
							</div>
							<div class="mt-1 flex items-center justify-between">
								<span>Route mode</span><span class={canSeaLift ? "text-friendly-fg" : "text-positive-fg"}>
									{canSeaLift ? "Sea lift available" : "Land corridor"}
								</span>
							</div>
							<div class="mt-1 flex items-center justify-between">
								<span>Escort</span><span class="text-fg">
									{escortPkg.label}{escortPkg.riskReduction > 0
										? ` (-${Math.round(escortPkg.riskReduction * 100)}% risk)`
										: ""}
								</span>
							</div>
							<div class="mt-1 flex items-center justify-between">
								<span>Target supply</span><span class={target ? factorTone(target.factor) : "text-fg-muted"}>
									{target ? `${Math.round(target.factor * 100)}%` : "—"}
								</span>
							</div>
							<div class="mt-1 flex items-center justify-between">
								<span>Estimated boost</span><span class="text-positive-fg">
									{estBoostPct > 0 ? `+${estBoostPct}% capacity` : "—"}
								</span>
							</div>
							{#if target}
								<div class="mt-2">
									<div class="mb-1 flex justify-between text-[10px] text-fg-muted">
										<span>Projected impact</span><span>
											{Math.round(target.factor * 100)}% → {Math.min(
												100,
												Math.round((target.factor + estBoost) * 100)
											)}%
										</span>
									</div>
									<div class="flex h-1.5 overflow-hidden rounded-full bg-surface-0">
										<div class="h-full bg-fg-muted/60" style:width="{Math.min(100, target.factor * 100)}%"></div>
										<div
											class="h-full bg-positive/80 transition-all duration-300"
											style:width="{Math.max(0, Math.min(100 - target.factor * 100, estBoost * 100))}%"
										></div>
									</div>
								</div>
							{/if}
						</div>

						<button
							type="submit"
							disabled={dispatching || !originRegionId || !targetRegionId || originRegionId === targetRegionId}
							class="w-full rounded-sm border border-positive/40 bg-positive/15 px-3 py-2 font-medium text-positive-fg transition hover:bg-positive/25 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
						>
							{#if dispatching}
								<span class="inline-flex items-center gap-2">
									<span class="size-3 animate-spin rounded-full border-2 border-positive-fg/40 border-t-positive-fg"
									></span>Dispatching convoy…
								</span>
							{:else}
								Dispatch convoy
							{/if}
						</button>
						{#if originRegionId === targetRegionId}
							<p class="text-[11px] text-warning/90">Pick a different origin and target.</p>
						{/if}
					</form>
				</section>

				<section class="panel animate-rise-in rounded-sm p-4">
					<h2 class="mb-3 text-sm font-semibold uppercase tracking-widest text-fg-soft">Most strained</h2>
					<div class="space-y-1 text-sm">
						{#each [...data.regions].sort((a: any, b: any) => a.factor - b.factor).slice(0, 3) as r (r.id)}
							<div class="flex items-center justify-between border-b border-line/10 py-1 last:border-0">
								<span class="text-fg-soft">{r.name}</span>
								<span class={factorTone(r.factor)}>{Math.round(r.factor * 100)}%</span>
							</div>
						{/each}
					</div>
				</section>

				<section class="panel animate-rise-in rounded-sm p-4">
					<h2 class="mb-3 text-sm font-semibold uppercase tracking-widest text-fg-soft">Recent convoys</h2>
					{#if data.convoys.length === 0}
						<div class="text-sm text-fg-muted">No convoy orders yet.</div>
					{:else}
						<div class="rise-stagger space-y-2">
							{#each data.convoys as c (c.id)}
								{const p = $derived(convoyProgress(c.createdAt, c.travelHours))}
								{const arrived = $derived(p >= 1)}
								<div
									class="panel-muted animate-rise-in rounded-sm p-3 text-xs transition-colors duration-200 hover:border-line/30"
								>
									<div class="flex items-center justify-between gap-2">
										<div class="text-fg-soft">#{c.id} · {c.originName} → {c.targetName}</div>
										<div
											class={c.outcome === "delivered"
												? "text-positive-fg"
												: c.outcome === "intercepted"
													? "text-warning"
													: "text-hostile-fg"}
										>
											{c.outcome}
										</div>
									</div>
									<div class="mt-1 text-fg-muted">
										cargo {c.cargo} · {formatMoney(c.cost)} · {c.interceptionChance}% intercept · escort {c.escortPoints}
										· {c.travelHours}h · ETA {convoyEta(c.createdAt, c.travelHours)}
									</div>
									<div class="relative mt-2 h-2 overflow-hidden rounded-full bg-surface-0/90">
										<div
											class="absolute inset-y-0 left-0 rounded-full transition-[width] duration-1000 ease-linear {c.outcome ===
											'delivered'
												? 'bg-positive/70'
												: c.outcome === 'intercepted'
													? 'bg-warning/70'
													: 'bg-hostile/70'}"
											style:width="{Math.max(4, p * 100)}%"
										></div>
										<div
											class="absolute top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border border-surface-0 shadow transition-[left] duration-1000 ease-linear {arrived
												? 'scale-90 opacity-70'
												: 'scale-100'} {c.outcome === 'delivered'
												? 'bg-positive'
												: c.outcome === 'intercepted'
													? 'bg-warning'
													: 'bg-hostile'}"
											style:left="calc({Math.max(2, p * 100)}% - 6px)"
										></div>
									</div>
								</div>
							{/each}
						</div>
					{/if}
				</section>
			</div>
		</div>
	{/if}
</PageContainer>
