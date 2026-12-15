<script lang="ts">
	import { untrack } from "svelte";
	import { enhance } from "$app/forms";
	import { countUp } from "#lib/utils/count-up.js";
	import { formatMoney } from "#lib/utils/money.js";
	import { ESCORT_PACKAGES, convoyCost, convoyBoost } from "#lib/config/index.js";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { Badge, Button } from "#lib/component/ui/index.js";
	import IconTruck from "~icons/fluent/vehicle-truck-20-regular";
	import IconWarning from "~icons/fluent/warning-20-regular";
	import IconCheck from "~icons/fluent/checkmark-circle-20-regular";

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
	function healthBar(score: number) {
		if (score >= 85) return "bg-positive";
		if (score >= 65) return "bg-warning";
		return "bg-hostile";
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

<PageContainer maxWidth="6xl">
	<PageHeader
		documentTitle={false}
		kicker="Logistics command"
		title="Supply, routes and depots"
		subtitle="Bridges, railways and ports move supply; hubs and depots keep armies and factories running."
	/>

	{#if form?.error}
		<div class="flex items-center gap-3 rounded-sm border border-red-500/30 bg-red-600/10 p-4 text-sm text-red-300">
			<IconWarning class="size-4 shrink-0" />
			<span>{form.error}</span>
		</div>
	{/if}
	{#if form?.success}
		<div
			class="flex items-center gap-3 rounded-sm border border-[#4fd88a]/30 bg-[#1f9d62]/18 p-4 text-sm text-[#aef3c9]"
		>
			<IconCheck class="size-4 shrink-0" />
			<span>{form.success}</span>
		</div>
	{/if}

	{#if !data.authority}
		<EmptyState
			icon={IconTruck}
			title="Logistics command only"
			subtitle="You need a state leadership or logistics role to view state supply operations."
		/>
	{:else}
		{#if data.summary.vulnerable > 0}
			<section
				class="panel flex flex-wrap items-center justify-between gap-3 rounded-sm border-warning/30 bg-warning/10 p-4"
				aria-label="Logistics warning"
			>
				<div class="flex min-w-0 items-start gap-2.5 text-sm text-fg-body">
					<IconWarning class="mt-0.5 size-4 shrink-0 text-warning" />
					<p>
						<span class="font-semibold text-warning">Logistics warning:</span>
						{data.summary.vulnerable} region{data.summary.vulnerable === 1 ? "" : "s"} below 75% supply. Convoys, emergency
						rationing, or repairs can prevent frontline and factory slowdowns.
					</p>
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
					<Button
						type="submit"
						size="xs"
						variant="soft-amber"
						disabled={stabilizing}
						loading={stabilizing}
						loadingText="Stabilizing…"
					>
						Stabilize critical regions
					</Button>
				</form>
			</section>
		{/if}

		<!-- The network at a glance -->
		<div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
			<div class="panel-muted rounded-sm p-3">
				<p class="text-[10px] tracking-wide text-fg-muted uppercase">Network health</p>
				<p class="mt-1 flex items-baseline gap-2">
					<span
						class="data text-2xl font-bold {healthTone(networkHealth)}"
						use:countUp={{ value: networkHealth, format: (n) => `${Math.round(n)}` }}>0</span
					>
					<span class="text-[10px] tracking-wide uppercase {healthTone(networkHealth)}">
						{healthLabel(networkHealth)}
					</span>
				</p>
				<div class="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-0">
					<div
						class="h-full rounded-full transition-[width] duration-700 {healthBar(networkHealth)}"
						style:width="{networkHealth}%"
					></div>
				</div>
			</div>
			<div class="panel-muted rounded-sm p-3">
				<p class="text-[10px] tracking-wide text-fg-muted uppercase">Average supply</p>
				<p
					class="data mt-1 text-2xl font-bold {factorTone(data.summary.avgFactor)}"
					use:countUp={{ value: data.summary.avgFactor * 100, format: (n) => `${Math.round(n)}%` }}
				>
					0%
				</p>
			</div>
			<div class="panel-muted rounded-sm p-3">
				<p class="text-[10px] tracking-wide text-fg-muted uppercase">Vulnerable regions</p>
				<p class="data mt-1 text-2xl font-bold text-warning" use:countUp={data.summary.vulnerable}>0</p>
				<p class="text-[11px] text-fg-faint">below 75% supply</p>
			</div>
			<div class="panel-muted rounded-sm p-3">
				<p class="text-[10px] tracking-wide text-fg-muted uppercase">Sea lift regions</p>
				<p class="data mt-1 text-2xl font-bold text-friendly-fg" use:countUp={data.summary.seaLift}>0</p>
				<p class="text-[11px] text-fg-faint">ports / ferries / RORO</p>
			</div>
			<div class="panel-muted rounded-sm p-3">
				<p class="text-[10px] tracking-wide text-fg-muted uppercase">Daily demand</p>
				<p class="data mt-1 text-2xl font-bold text-fg" use:countUp={data.summary.totalDemand}>0</p>
				<p class="text-[11px] text-fg-faint">units + factories</p>
			</div>
		</div>

		<div class="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
			<!-- Region supply network -->
			<section class="panel rounded-sm p-5" aria-labelledby="supply-network-title">
				<div class="mb-3 flex items-center justify-between gap-2">
					<h2 id="supply-network-title" class="section-title">Region supply network</h2>
					<span class="text-xs text-fg-muted">{data.regions.length} regions</span>
				</div>
				<div class="space-y-3">
					{#each data.regions as r (r.id)}
						<article class="panel-muted rounded-sm p-3">
							<div class="flex flex-wrap items-center justify-between gap-2">
								<div class="flex min-w-0 items-center gap-2">
									<img src={r.coat} alt="" class="size-7 shrink-0 rounded-sm object-cover" />
									<div class="min-w-0">
										<div class="flex flex-wrap items-center gap-2">
											<h3 class="truncate font-medium text-fg">{r.name}</h3>
											{#if r.factor < 0.5}
												<Badge tone="red" size="xs">Critical</Badge>
											{:else if r.factor < 0.75}
												<Badge tone="amber" size="xs">Strained</Badge>
											{/if}
										</div>
										<p class="truncate text-xs text-fg-muted">{r.terrain} · infra {r.infrastructure}</p>
									</div>
								</div>
								<div class="text-right">
									<p class="data text-sm font-bold {factorTone(r.factor)}">{Math.round(r.factor * 100)}%</p>
									<p class="text-[11px] text-fg-muted">{r.capacity} cap / {r.demand} demand</p>
								</div>
							</div>
							<div class="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-0">
								<div
									class="h-full rounded-full {barTone(
										r.factor
									)} progress-shine transition-[width] duration-700 ease-out"
									style:width="{Math.max(4, r.factor * 100)}%"
								></div>
							</div>
							<dl
								class="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-line/10 pt-2 text-[11px] sm:grid-cols-3 xl:grid-cols-4"
							>
								<div class="flex min-w-0 justify-between gap-2">
									<dt class="truncate text-fg-muted">Roads/streets</dt>
									<dd class="data shrink-0 text-fg-soft">{r.routes.roads}</dd>
								</div>
								<div class="flex min-w-0 justify-between gap-2">
									<dt class="truncate text-fg-muted">Railways</dt>
									<dd class="data shrink-0 text-fg-soft">{r.routes.railways}</dd>
								</div>
								<div class="flex min-w-0 justify-between gap-2">
									<dt class="truncate text-fg-muted">Bridges</dt>
									<dd class="data shrink-0 text-fg-soft">{r.routes.bridges}</dd>
								</div>
								<div class="flex min-w-0 justify-between gap-2">
									<dt class="truncate text-fg-muted">Route integrity</dt>
									<dd class="data shrink-0 {r.routes.routeIntegrity < 1 ? 'text-warning' : 'text-fg-soft'}">
										{Math.round(r.routes.routeIntegrity * 100)}%
									</dd>
								</div>
								<div class="flex min-w-0 justify-between gap-2">
									<dt class="truncate text-fg-muted">Port</dt>
									<dd class="data shrink-0 text-fg-soft">{r.routes.port}</dd>
								</div>
								<div class="flex min-w-0 justify-between gap-2">
									<dt class="truncate text-fg-muted">Ferries</dt>
									<dd class="data shrink-0 text-fg-soft">{r.routes.ferries}</dd>
								</div>
								<div class="flex min-w-0 justify-between gap-2">
									<dt class="truncate text-fg-muted">RORO</dt>
									<dd class="data shrink-0 text-fg-soft">{r.routes.roro}</dd>
								</div>
								<div class="flex min-w-0 justify-between gap-2">
									<dt class="truncate text-fg-muted">Sea lift</dt>
									<dd class="data shrink-0 text-fg-soft">{r.routes.seaCapacity}</dd>
								</div>
								<div class="flex min-w-0 justify-between gap-2">
									<dt class="truncate text-fg-muted">Supply hub</dt>
									<dd class="data shrink-0 text-fg-soft">{r.hub.supplyHub}</dd>
								</div>
								<div class="flex min-w-0 justify-between gap-2">
									<dt class="truncate text-fg-muted">Depot</dt>
									<dd class="data shrink-0 text-fg-soft">{r.hub.depot}</dd>
								</div>
								<div class="flex min-w-0 justify-between gap-2">
									<dt class="truncate text-fg-muted">Factories</dt>
									<dd class="data shrink-0 text-fg-soft">{r.hub.factoryCount}</dd>
								</div>
								<div class="flex min-w-0 justify-between gap-2">
									<dt class="truncate text-fg-muted">Blockade</dt>
									<dd class="data shrink-0 text-fg-soft">{Math.round(r.blockadeStrength * 100)}%</dd>
								</div>
							</dl>
							{#if r.reasons.length}
								<div class="mt-2 flex flex-wrap gap-1.5">
									{#each r.reasons as reason}
										<span class="rounded-sm border border-line/20 bg-surface-2 px-2 py-0.5 text-[11px] text-fg-muted">
											{reason}
										</span>
									{/each}
								</div>
							{/if}
							<div class="mt-3 flex flex-wrap gap-2">
								<form method="POST" action="?/repair" use:enhance>
									<input type="hidden" name="regionId" value={r.id} />
									<Button type="submit" size="xs" variant="secondary">Repair infrastructure</Button>
								</form>
								<form method="POST" action="?/ration" use:enhance>
									<input type="hidden" name="regionId" value={r.id} />
									<Button
										type="submit"
										size="xs"
										variant="soft-amber"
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

			<div class="flex min-w-0 flex-col gap-4">
				<!-- Dispatch convoy -->
				<section class="panel rounded-sm p-5" aria-labelledby="dispatch-title">
					<div class="mb-3 flex items-center justify-between gap-2">
						<h2 id="dispatch-title" class="section-title">Dispatch convoy</h2>
						<Button type="button" size="xs" variant="ghost" onclick={pickWorstTarget}>Prioritize weakest</Button>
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
							<span class="field-label flex items-center gap-2">
								Origin
								{#if data.recommendation && Number(originRegionId) === data.recommendation.originRegionId}
									<Badge tone="blue" size="xs">recommended</Badge>
								{/if}
							</span>
							<select
								name="originRegionId"
								bind:value={originRegionId}
								class="field-control w-full rounded-sm px-3 py-2.5"
							>
								{#each data.regions as r (r.id)}
									<option value={r.id}>{r.name} ({Math.round(r.factor * 100)}%)</option>
								{/each}
							</select>
						</label>
						<label class="block">
							<span class="field-label flex items-center gap-2">
								Target
								{#if data.recommendation && Number(targetRegionId) === data.recommendation.targetRegionId}
									<Badge tone="blue" size="xs">recommended</Badge>
								{/if}
							</span>
							<select
								name="targetRegionId"
								bind:value={targetRegionId}
								class="field-control w-full rounded-sm px-3 py-2.5"
							>
								{#each data.regions as r (r.id)}
									<option value={r.id}>{r.name} ({Math.round(r.factor * 100)}%)</option>
								{/each}
							</select>
						</label>
						<label class="block">
							<span class="field-label">Cargo</span>
							<input
								name="cargo"
								type="number"
								min="1"
								max="500"
								bind:value={cargo}
								class="field-control w-full rounded-sm px-3 py-2.5"
							/>
							<span class="mt-2 flex flex-wrap gap-1.5">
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
							</span>
						</label>

						<div class="block">
							<span class="field-label">Escort package</span>
							<div class="grid gap-2 sm:grid-cols-3">
								{#each Object.entries(ESCORT_PACKAGES) as [key, pkg] (key)}
									<button
										type="button"
										class="rounded-sm border px-3 py-2 text-left transition-colors {escort === key
											? 'border-primary/60 bg-primary/10'
											: 'border-line/20 bg-surface-2 hover:border-line/40 hover:bg-surface-4'}"
										onclick={() => (escort = key as "none" | "armed" | "heavy")}
									>
										<span class="flex items-center justify-between gap-2">
											<span class="text-xs font-medium text-fg">{pkg.label}</span>
											{#if escort === key}<span class="text-[10px] text-primary-fg">selected</span>{/if}
										</span>
										<span class="mt-1 block text-[11px] text-fg-muted">{pkg.description}</span>
										<span
											class="mt-1.5 block text-[10px] {pkg.riskReduction > 0 ? 'text-positive-fg' : 'text-fg-faint'}"
										>
											{pkg.riskReduction > 0
												? `-${Math.round(pkg.riskReduction * 100)}% intercept risk`
												: "No extra protection"}
										</span>
									</button>
								{/each}
							</div>
							<input type="hidden" name="escort" value={escort} />
						</div>

						<div class="panel-muted space-y-1 rounded-sm p-3 text-xs">
							<div class="flex items-center justify-between gap-2">
								<span class="text-fg-muted">Estimated cost</span>
								<span class="data text-fg">{formatMoney(estCost)}</span>
							</div>
							<div class="flex items-center justify-between gap-2">
								<span class="text-fg-muted">Route mode</span>
								<span class={canSeaLift ? "text-friendly-fg" : "text-positive-fg"}>
									{canSeaLift ? "Sea lift available" : "Land corridor"}
								</span>
							</div>
							<div class="flex items-center justify-between gap-2">
								<span class="text-fg-muted">Escort</span>
								<span class="truncate text-fg">
									{escortPkg.label}{escortPkg.riskReduction > 0
										? ` (-${Math.round(escortPkg.riskReduction * 100)}% risk)`
										: ""}
								</span>
							</div>
							<div class="flex items-center justify-between gap-2">
								<span class="text-fg-muted">Target supply</span>
								<span class="data {target ? factorTone(target.factor) : 'text-fg-muted'}">
									{target ? `${Math.round(target.factor * 100)}%` : "—"}
								</span>
							</div>
							<div class="flex items-center justify-between gap-2">
								<span class="text-fg-muted">Estimated boost</span>
								<span class="data text-positive-fg">
									{estBoostPct > 0 ? `+${estBoostPct}% capacity` : "—"}
								</span>
							</div>
							{#if target}
								<div class="mt-2">
									<div class="mb-1 flex justify-between text-[10px] text-fg-muted">
										<span>Projected impact</span><span class="data">
											{Math.round(target.factor * 100)}% → {Math.min(
												100,
												Math.round((target.factor + estBoost) * 100)
											)}%
										</span>
									</div>
									<div class="flex h-1.5 overflow-hidden rounded-full bg-surface-0">
										<div class="h-full bg-fg-muted/60" style:width="{Math.min(100, target.factor * 100)}%"></div>
										<div
											class="h-full bg-positive transition-all duration-300"
											style:width="{Math.max(0, Math.min(100 - target.factor * 100, estBoost * 100))}%"
										></div>
									</div>
								</div>
							{/if}
						</div>

						<Button
							type="submit"
							block
							disabled={dispatching || !originRegionId || !targetRegionId || originRegionId === targetRegionId}
							loading={dispatching}
							loadingText="Dispatching convoy…"
						>
							Dispatch convoy
						</Button>
						{#if originRegionId === targetRegionId}
							<p class="text-[11px] text-warning">Pick a different origin and target.</p>
						{/if}
					</form>
				</section>

				<!-- Convoy performance -->
				<section class="panel rounded-sm p-4" aria-labelledby="convoy-performance-title">
					<h2 id="convoy-performance-title" class="section-title mb-2">Convoy performance</h2>
					<div class="grid grid-cols-2 gap-2 text-sm">
						<div class="panel-muted rounded-sm p-2">
							<p class="text-[10px] tracking-wide text-fg-muted uppercase">Delivered</p>
							<p class="data font-bold text-positive-fg">{data.summary.delivered}</p>
						</div>
						<div class="panel-muted rounded-sm p-2">
							<p class="text-[10px] tracking-wide text-fg-muted uppercase">Intercepted/Lost</p>
							<p class="data font-bold text-warning">{data.summary.intercepted + data.summary.lost}</p>
						</div>
						<div class="panel-muted rounded-sm p-2">
							<p class="text-[10px] tracking-wide text-fg-muted uppercase">Cargo delivered</p>
							<p class="data font-bold text-fg">{data.summary.deliveredCargo}</p>
						</div>
						<div class="panel-muted rounded-sm p-2">
							<p class="text-[10px] tracking-wide text-fg-muted uppercase">Success rate</p>
							<p class="data font-bold text-friendly-fg">{Math.round(data.summary.successRate * 100)}%</p>
						</div>
					</div>
					{#if data.recommendation}
						<div class="mt-3 rounded-sm border border-primary/20 bg-primary/5 p-3 text-xs">
							<p class="font-medium text-primary-fg">Recommended dispatch</p>
							<p class="mt-1 text-fg-muted">
								Send surplus from <span class="text-fg">{data.recommendation.originName}</span> to
								<span class="text-fg">{data.recommendation.targetName}</span>
								({Math.round(data.recommendation.targetFactor * 100)}% supply).
							</p>
							<Button
								type="button"
								size="xs"
								variant="secondary"
								class="mt-2"
								onclick={() => {
									const rec = data.recommendation;
									if (!rec) return;
									originRegionId = rec.originRegionId;
									targetRegionId = rec.targetRegionId;
									cargo = Math.max(50, Math.min(200, Math.floor(rec.originSpare || 100)));
								}}
							>
								Apply suggestion
							</Button>
						</div>
					{/if}
				</section>

				<!-- Most strained -->
				<section class="panel rounded-sm p-4" aria-labelledby="most-strained-title">
					<h2 id="most-strained-title" class="section-title mb-2">Most strained</h2>
					<ul class="space-y-1 text-sm">
						{#each [...data.regions].sort((a: any, b: any) => a.factor - b.factor).slice(0, 3) as r (r.id)}
							<li class="flex items-center justify-between gap-2 border-b border-line/10 py-1 last:border-0">
								<span class="truncate text-fg-soft">{r.name}</span>
								<span class="data shrink-0 {factorTone(r.factor)}">{Math.round(r.factor * 100)}%</span>
							</li>
						{/each}
					</ul>
				</section>

				<!-- Recent convoys -->
				<section class="panel rounded-sm p-4" aria-labelledby="recent-convoys-title">
					<h2 id="recent-convoys-title" class="section-title mb-3">Recent convoys</h2>
					{#if data.convoys.length === 0}
						<p class="text-sm text-fg-muted">No convoy orders yet.</p>
					{:else}
						<div class="rise-stagger space-y-2">
							{#each data.convoys as c (c.id)}
								{@const p = convoyProgress(c.createdAt, c.travelHours)}
								<div class="panel-muted rounded-sm p-3 text-xs">
									<div class="flex items-center justify-between gap-2">
										<div class="min-w-0 truncate text-fg-soft">
											<span class="data">#{c.id}</span> · {c.originName} → {c.targetName}
										</div>
										<Badge
											size="xs"
											tone={c.outcome === "delivered" ? "green" : c.outcome === "intercepted" ? "amber" : "red"}
											class="shrink-0 capitalize"
										>
											{c.outcome}
										</Badge>
									</div>
									<p class="mt-1 flex flex-wrap gap-x-2 gap-y-0.5 text-fg-muted">
										<span>cargo {c.cargo}</span>
										<span>· {formatMoney(c.cost)}</span>
										<span>· {c.interceptionChance}% intercept</span>
										<span>· escort {c.escortPoints}</span>
										<span>· {c.travelHours}h</span>
										<span>· ETA {convoyEta(c.createdAt, c.travelHours)}</span>
									</p>
									<div class="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-0">
										<div
											class="h-full rounded-full transition-[width] duration-1000 ease-linear {c.outcome === 'delivered'
												? 'bg-positive'
												: c.outcome === 'intercepted'
													? 'bg-warning'
													: 'bg-hostile'}"
											style:width="{Math.max(4, p * 100)}%"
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
