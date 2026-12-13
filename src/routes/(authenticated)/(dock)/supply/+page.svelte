<script lang="ts">
	import { untrack } from "svelte";
	import { enhance } from "$app/forms";
	import { countUp } from "#lib/utils/count-up.js";
	import { formatMoney } from "#lib/utils/money.js";
	import { ESCORT_PACKAGES, convoyCost, convoyBoost } from "#lib/config/index.js";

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
		if (score >= 85) return "text-emerald-400";
		if (score >= 65) return "text-amber-300";
		return "text-red-400";
	}
	function healthLabel(score: number) {
		if (score >= 85) return "stable";
		if (score >= 65) return "strained";
		return "critical";
	}

	function factorTone(f: number) {
		if (f >= 0.9) return "text-emerald-400";
		if (f >= 0.7) return "text-amber-300";
		return "text-red-400";
	}
	function barTone(f: number) {
		if (f >= 0.9) return "bg-emerald-400";
		if (f >= 0.7) return "bg-amber-300";
		return "bg-red-400";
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

<div class="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6">
	<div class="flex flex-col gap-2">
		<p class="text-xs tracking-[0.25em] text-zinc-500 uppercase">Logistics Command</p>
		<h1 class="text-3xl font-semibold tracking-tight text-zinc-100">Supply, routes and depots</h1>
		<p class="max-w-3xl text-sm text-zinc-400">
			Bridges, railways and streets move supply over land. Ports, ferries and RORO transports move it shore-to-shore.
			Supply hubs and depots keep armies and factories running — and they can be damaged by strikes on routes, hubs and
			depots.
		</p>
	</div>

	{#if form?.error}
		<div class="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200 animate-rise-in">
			{form.error}
		</div>
	{/if}
	{#if form?.success}
		<div class="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200 animate-rise-in">
			{form.success}
		</div>
	{/if}

	{#if !data.authority}
		<div class="rounded-xl border border-zinc-800 bg-zinc-950/70 p-6 text-sm text-zinc-400">
			You need a state leadership/logistics role to view state supply operations.
		</div>
	{:else}
		{#if data.summary.vulnerable > 0}
			<div
				class="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100 animate-rise-in flex flex-wrap items-center justify-between gap-3"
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
						class="rounded-md border border-amber-400/40 bg-amber-400/15 px-3 py-1.5 text-xs font-medium text-amber-100 hover:bg-amber-400/25 transition active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed"
					>
						{stabilizing ? "Stabilizing…" : "Stabilize critical regions"}
					</button>
				</form>
			</div>
		{/if}
		<div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-5 rise-stagger">
			<div
				class="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 animate-rise-in transition-all duration-200 hover:border-zinc-700 hover:bg-zinc-900/70"
			>
				<div class="text-xs tracking-widest text-zinc-500 uppercase">Network health</div>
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
				<div class="mt-2 h-1.5 rounded-full bg-zinc-800 overflow-hidden">
					<div
						class="h-full rounded-full transition-all duration-700 {networkHealth >= 85
							? 'bg-emerald-400'
							: networkHealth >= 65
								? 'bg-amber-300'
								: 'bg-red-400'}"
						style:width="{networkHealth}%"
					></div>
				</div>
			</div>
			<div
				class="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 animate-rise-in transition-all duration-200 hover:border-zinc-700 hover:bg-zinc-900/70"
			>
				<div class="text-xs tracking-widest text-zinc-500 uppercase">Average supply</div>
				<div
					class="mt-2 text-2xl font-semibold {factorTone(data.summary.avgFactor)}"
					use:countUp={{ value: data.summary.avgFactor * 100, format: (n) => `${Math.round(n)}%` }}
				>
					0%
				</div>
			</div>
			<div
				class="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 animate-rise-in transition-all duration-200 hover:border-zinc-700 hover:bg-zinc-900/70"
			>
				<div class="text-xs tracking-widest text-zinc-500 uppercase">Vulnerable regions</div>
				<div class="mt-2 text-2xl font-semibold text-amber-300" use:countUp={data.summary.vulnerable}>0</div>
				<div class="text-xs text-zinc-500">below 75% supply</div>
			</div>
			<div
				class="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 animate-rise-in transition-all duration-200 hover:border-zinc-700 hover:bg-zinc-900/70"
			>
				<div class="text-xs tracking-widest text-zinc-500 uppercase">Sea lift regions</div>
				<div class="mt-2 text-2xl font-semibold text-sky-300" use:countUp={data.summary.seaLift}>0</div>
				<div class="text-xs text-zinc-500">ports / ferries / RORO</div>
			</div>
			<div
				class="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 animate-rise-in transition-all duration-200 hover:border-zinc-700 hover:bg-zinc-900/70"
			>
				<div class="text-xs tracking-widest text-zinc-500 uppercase">Daily demand</div>
				<div class="mt-2 text-2xl font-semibold text-zinc-100" use:countUp={data.summary.totalDemand}>0</div>
				<div class="text-xs text-zinc-500">units + factories</div>
			</div>
		</div>

		<section class="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 animate-rise-in overflow-hidden">
			<div class="mb-3 flex items-center justify-between gap-2">
				<div>
					<h2 class="text-sm font-semibold tracking-widest text-zinc-300 uppercase">Supply flow</h2>
					<p class="text-xs text-zinc-500">Live route pulse — brighter/faster lines mean healthier logistics.</p>
				</div>
				<div class="text-xs text-zinc-500">{data.regions.length} nodes</div>
			</div>
			{#if data.regions.length > 0}
				{@const nodes = data.regions.map((r: any, i: number) => {
					const a = (Math.PI * 2 * i) / Math.max(1, data.regions.length) - Math.PI / 2;
					const radius = 34;
					return { ...r, x: 50 + Math.cos(a) * radius, y: 50 + Math.sin(a) * radius };
				})}
				<div class="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
					<div class="rounded-lg border border-zinc-800/80 bg-zinc-950/80 p-2">
						<svg viewBox="0 0 100 100" class="w-full h-auto max-h-[360px]">
							<defs>
								<filter id="glow">
									<feGaussianBlur stdDeviation="0.8" result="blur" /><feMerge>
										<feMergeNode in="blur" /><feMergeNode in="SourceGraphic" />
									</feMerge>
								</filter>
							</defs>
							{#each nodes as n, i (n.id)}
								{#each nodes.slice(i + 1) as m (m.id)}
									{@const health = Math.min(n.factor, m.factor)}
									{@const sea = n.routes.seaCapacity > 0 && m.routes.seaCapacity > 0}
									{@const recommended =
										data.recommendation &&
										((n.id === data.recommendation.originRegionId && m.id === data.recommendation.targetRegionId) ||
											(m.id === data.recommendation.originRegionId && n.id === data.recommendation.targetRegionId))}
									<line
										x1={n.x}
										y1={n.y}
										x2={m.x}
										y2={m.y}
										stroke={recommended ? "#fbbf24" : sea ? "#38bdf8" : "#34d399"}
										stroke-opacity={recommended ? 0.55 : 0.08 + health * 0.18}
										stroke-width={recommended ? 1.2 : 0.35 + health * 0.7}
										stroke-dasharray={recommended ? "1.5 1" : undefined}
									/>
									{#if recommended && data.recommendation}
										{@const rec = data.recommendation}
										<circle r="1" fill="#fde68a" filter="url(#glow)">
											<animateMotion
												dur="1.8s"
												repeatCount="indefinite"
												path={`M ${rec.originRegionId === n.id ? n.x : m.x} ${rec.originRegionId === n.id ? n.y : m.y} L ${rec.targetRegionId === n.id ? n.x : m.x} ${rec.targetRegionId === n.id ? n.y : m.y}`}
											/>
										</circle>
									{/if}
									<circle r={0.7 + health * 0.5} fill={sea ? "#7dd3fc" : "#6ee7b7"} filter="url(#glow)">
										<animateMotion
											dur="{Math.max(2.5, 7 - health * 4)}s"
											repeatCount="indefinite"
											path={`M ${n.x} ${n.y} L ${m.x} ${m.y}`}
										/>
									</circle>
									{#if health > 0.45}
										<circle r={0.45} fill={sea ? "#bae6fd" : "#a7f3d0"} opacity="0.8">
											<animateMotion
												dur="{Math.max(2.8, 8 - health * 4)}s"
												begin="1.2s"
												repeatCount="indefinite"
												path={`M ${m.x} ${m.y} L ${n.x} ${n.y}`}
											/>
										</circle>
									{/if}
								{/each}
							{/each}
							{#each nodes as n (n.id)}
								<g>
									<circle
										cx={n.x}
										cy={n.y}
										r="3.2"
										fill="#09090b"
										stroke={n.factor >= 0.75 ? "#34d399" : n.factor >= 0.5 ? "#fbbf24" : "#f87171"}
										stroke-width="0.6"
									/>
									<circle
										cx={n.x}
										cy={n.y}
										r="4.8"
										fill="none"
										stroke={n.factor >= 0.75 ? "#34d399" : n.factor >= 0.5 ? "#fbbf24" : "#f87171"}
										stroke-opacity="0.18"
									>
										<animate
											attributeName="r"
											values="4.2;5.4;4.2"
											dur="{2.5 + (1 - n.factor) * 2}s"
											repeatCount="indefinite"
										/>
										<animate
											attributeName="stroke-opacity"
											values="0.18;0.04;0.18"
											dur="{2.5 + (1 - n.factor) * 2}s"
											repeatCount="indefinite"
										/>
									</circle>
									<text x={n.x} y={n.y + 0.9} text-anchor="middle" font-size="2.1" fill="#e4e4e7">
										{Math.round(n.factor * 100)}
									</text>
									<text x={n.x} y={n.y + 6.2} text-anchor="middle" font-size="2" fill="#a1a1aa">
										{n.name.slice(0, 10)}
									</text>
								</g>
							{/each}
						</svg>
					</div>
					<div class="space-y-2 text-sm">
						<div class="rounded-lg border border-zinc-800/80 bg-zinc-900/40 p-3">
							<div class="text-xs tracking-widest text-zinc-500 uppercase mb-2">Flow legend</div>
							<div class="flex items-center gap-2 text-zinc-300">
								<span class="inline-block h-2 w-2 rounded-full bg-emerald-400"></span>Land corridor pulse
							</div>
							<div class="flex items-center gap-2 text-zinc-300 mt-1">
								<span class="inline-block h-2 w-2 rounded-full bg-sky-400"></span>Sea lift pulse (ports/ferries/RORO)
							</div>
							<div class="mt-2 text-xs text-zinc-500">
								Pulse speed is a physical proxy: healthier routes move supplies faster; damaged routes slow movement.
							</div>
						</div>
						<div class="rounded-lg border border-zinc-800/80 bg-zinc-900/40 p-3">
							<div class="text-xs tracking-widest text-zinc-500 uppercase mb-2">Most strained</div>
							{#each [...data.regions].sort((a: any, b: any) => a.factor - b.factor).slice(0, 3) as r (r.id)}
								<div class="flex items-center justify-between py-1 border-b border-zinc-800/60 last:border-0">
									<span class="text-zinc-300">{r.name}</span>
									<span class={factorTone(r.factor)}>{Math.round(r.factor * 100)}%</span>
								</div>
							{/each}
						</div>
					</div>
				</div>
			{/if}
		</section>

		<div class="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
			<section class="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 animate-rise-in">
				<div class="mb-3 flex items-center justify-between">
					<h2 class="text-sm font-semibold tracking-widest text-zinc-300 uppercase">Region supply network</h2>
					<span class="text-xs text-zinc-500">{data.regions.length} regions</span>
				</div>
				<div class="space-y-3 rise-stagger">
					{#each data.regions as r (r.id)}
						<div
							class="rounded-lg border border-zinc-800/80 bg-zinc-900/40 p-3 animate-rise-in transition-all duration-200 hover:border-zinc-700 hover:bg-zinc-900/60"
						>
							<div class="flex flex-wrap items-center justify-between gap-2">
								<div class="flex items-center gap-2">
									<img src={r.coat} alt="" class="h-6 w-6 rounded-sm object-cover" />
									<div>
										<div class="flex items-center gap-2">
											<div class="font-medium text-zinc-200">{r.name}</div>
											{#if r.factor < 0.5}
												<span
													class="rounded-full border border-red-500/30 bg-red-500/10 px-1.5 py-0.5 text-[10px] tracking-wide text-red-300"
												>
													CRITICAL
												</span>
											{:else if r.factor < 0.75}
												<span
													class="rounded-full border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] tracking-wide text-amber-300"
												>
													STRAINED
												</span>
											{/if}
										</div>
										<div class="text-xs text-zinc-500">{r.terrain} · infra {r.infrastructure}</div>
									</div>
								</div>
								<div class="text-right">
									<div class="font-semibold {factorTone(r.factor)}">{Math.round(r.factor * 100)}%</div>
									<div class="text-xs text-zinc-500">{r.capacity} cap / {r.demand} demand</div>
								</div>
							</div>
							<div class="mt-2 h-2 overflow-hidden rounded-full bg-zinc-800">
								<div
									class="h-full {barTone(r.factor)} progress-shine transition-[width] duration-700 ease-out"
									style:width="{Math.max(4, r.factor * 100)}%"
								></div>
							</div>
							<div class="mt-2 grid gap-2 text-xs text-zinc-400 sm:grid-cols-2 xl:grid-cols-4">
								<div><span class="text-zinc-500">Roads/streets:</span> {r.routes.roads}</div>
								<div><span class="text-zinc-500">Railways:</span> {r.routes.railways}</div>
								<div><span class="text-zinc-500">Bridges:</span> {r.routes.bridges}</div>
								<div>
									<span class="text-zinc-500">Route integrity:</span>
									<span class={r.routes.routeIntegrity < 1 ? "text-amber-300" : "text-zinc-300"}>
										{Math.round(r.routes.routeIntegrity * 100)}%
									</span>
								</div>
								<div><span class="text-zinc-500">Port:</span> {r.routes.port}</div>
								<div><span class="text-zinc-500">Ferries:</span> {r.routes.ferries}</div>
								<div><span class="text-zinc-500">RORO:</span> {r.routes.roro}</div>
								<div><span class="text-zinc-500">Sea lift:</span> {r.routes.seaCapacity}</div>
								<div><span class="text-zinc-500">Supply hub:</span> {r.hub.supplyHub}</div>
								<div><span class="text-zinc-500">Depot:</span> {r.hub.depot}</div>
								<div><span class="text-zinc-500">Factories:</span> {r.hub.factoryCount}</div>
								<div><span class="text-zinc-500">Blockade:</span> {Math.round(r.blockadeStrength * 100)}%</div>
							</div>
							{#if r.reasons.length}
								<div class="mt-2 flex flex-wrap gap-1.5">
									{#each r.reasons as reason}
										<span
											class="rounded-full border border-zinc-700/80 bg-zinc-900 px-2 py-0.5 text-[11px] text-zinc-400"
										>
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
										class="rounded-md border border-zinc-600 px-2 py-1 text-[11px] text-zinc-300 transition hover:border-zinc-400 hover:text-zinc-100"
									>
										Repair infrastructure
									</button>
								</form>
								<form method="POST" action="?/ration" use:enhance>
									<input type="hidden" name="regionId" value={r.id} />
									<button
										type="submit"
										class="rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px] text-amber-200 transition hover:bg-amber-500/20"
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
				<section class="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 animate-rise-in">
					<h2 class="mb-3 text-sm font-semibold tracking-widest text-zinc-300 uppercase">Convoy performance</h2>
					<div class="grid grid-cols-2 gap-2 text-sm">
						<div class="rounded-lg bg-zinc-900/60 p-2">
							<div class="text-[11px] text-zinc-500">Delivered</div>
							<div class="text-emerald-400 font-semibold">{data.summary.delivered}</div>
						</div>
						<div class="rounded-lg bg-zinc-900/60 p-2">
							<div class="text-[11px] text-zinc-500">Intercepted/Lost</div>
							<div class="text-amber-300 font-semibold">{data.summary.intercepted + data.summary.lost}</div>
						</div>
						<div class="rounded-lg bg-zinc-900/60 p-2">
							<div class="text-[11px] text-zinc-500">Cargo delivered</div>
							<div class="text-zinc-100 font-semibold">{data.summary.deliveredCargo}</div>
						</div>
						<div class="rounded-lg bg-zinc-900/60 p-2">
							<div class="text-[11px] text-zinc-500">Success rate</div>
							<div class="text-sky-300 font-semibold">{Math.round(data.summary.successRate * 100)}%</div>
						</div>
					</div>
					{#if data.recommendation}
						<div class="mt-3 rounded-lg border border-sky-500/20 bg-sky-500/5 p-3 text-xs">
							<div class="text-sky-200 font-medium">Recommended dispatch</div>
							<div class="mt-1 text-zinc-400">
								Send surplus from <span class="text-zinc-200">{data.recommendation.originName}</span> to
								<span class="text-zinc-200">{data.recommendation.targetName}</span>
								({Math.round(data.recommendation.targetFactor * 100)}% supply).
							</div>
							<button
								type="button"
								class="mt-2 rounded-md border border-sky-500/30 px-2 py-1 text-sky-200 hover:bg-sky-500/10 transition"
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

				<section class="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 animate-rise-in">
					<div class="mb-3 flex items-center justify-between gap-2">
						<h2 class="text-sm font-semibold tracking-widest text-zinc-300 uppercase">Dispatch convoy</h2>
						<button
							type="button"
							class="text-[11px] text-amber-300/90 hover:text-amber-200 transition"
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
							<span class="mb-1 flex items-center gap-2 text-xs text-zinc-500">
								Origin {#if data.recommendation && Number(originRegionId) === data.recommendation.originRegionId}<span
										class="rounded-full border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-[10px] text-sky-200"
									>
										recommended
									</span>{/if}
							</span>
							<select
								name="originRegionId"
								bind:value={originRegionId}
								class="w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-zinc-200"
							>
								{#each data.regions as r (r.id)}
									<option value={r.id}>{r.name} ({Math.round(r.factor * 100)}%)</option>
								{/each}
							</select>
						</label>
						<label class="block">
							<span class="mb-1 flex items-center gap-2 text-xs text-zinc-500">
								Target {#if data.recommendation && Number(targetRegionId) === data.recommendation.targetRegionId}<span
										class="rounded-full border border-sky-500/30 bg-sky-500/10 px-1.5 py-0.5 text-[10px] text-sky-200"
									>
										recommended
									</span>{/if}
							</span>
							<select
								name="targetRegionId"
								bind:value={targetRegionId}
								class="w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-zinc-200"
							>
								{#each data.regions as r (r.id)}
									<option value={r.id}>{r.name} ({Math.round(r.factor * 100)}%)</option>
								{/each}
							</select>
						</label>
						<label class="block">
							<span class="mb-1 block text-xs text-zinc-500">Cargo</span>
							<input
								name="cargo"
								type="number"
								min="1"
								max="500"
								bind:value={cargo}
								class="w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-zinc-200"
							/>
							<div class="mt-2 flex flex-wrap gap-1.5">
								{#each [50, 100, 200, 500] as preset}
									<button
										type="button"
										class="rounded-md border px-2 py-1 text-[11px] transition {cargo === preset
											? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
											: 'border-zinc-700 text-zinc-400 hover:border-zinc-500 hover:text-zinc-200'}"
										onclick={() => (cargo = preset)}
									>
										{preset}
									</button>
								{/each}
							</div>
						</label>

						<label class="block">
							<span class="mb-1 block text-xs text-zinc-500">Escort package</span>
							<div class="grid gap-2 sm:grid-cols-3">
								{#each Object.entries(ESCORT_PACKAGES) as [key, pkg] (key)}
									<button
										type="button"
										class="rounded-lg border px-3 py-2 text-left transition {escort === key
											? 'border-sky-400/50 bg-sky-500/12 ring-1 ring-sky-400/30'
											: 'border-zinc-700 bg-zinc-900/60 hover:border-zinc-500'}"
										onclick={() => (escort = key as "none" | "armed" | "heavy")}
									>
										<div class="flex items-center justify-between gap-2">
											<span class="text-xs font-medium text-zinc-100">{pkg.label}</span>
											{#if escort === key}<span class="text-[10px] text-sky-300">selected</span>{/if}
										</div>
										<div class="mt-1 text-[11px] text-zinc-400">{pkg.description}</div>
										<div class="mt-2 text-[10px] {pkg.riskReduction > 0 ? 'text-emerald-300' : 'text-zinc-500'}">
											{pkg.riskReduction > 0
												? `-${Math.round(pkg.riskReduction * 100)}% intercept risk`
												: "No extra protection"}
										</div>
									</button>
								{/each}
							</div>
							<input type="hidden" name="escort" value={escort} />
						</label>

						<div class="rounded-lg border border-zinc-800 bg-zinc-900/50 p-3 text-xs text-zinc-400">
							<div class="flex items-center justify-between">
								<span>Estimated cost</span><span class="text-zinc-200">{formatMoney(estCost)}</span>
							</div>
							<div class="mt-1 flex items-center justify-between">
								<span>Route mode</span><span class={canSeaLift ? "text-sky-300" : "text-emerald-300"}>
									{canSeaLift ? "Sea lift available" : "Land corridor"}
								</span>
							</div>
							<div class="mt-1 flex items-center justify-between">
								<span>Escort</span><span class="text-zinc-200">
									{escortPkg.label}{escortPkg.riskReduction > 0
										? ` (-${Math.round(escortPkg.riskReduction * 100)}% risk)`
										: ""}
								</span>
							</div>
							<div class="mt-1 flex items-center justify-between">
								<span>Target supply</span><span class={target ? factorTone(target.factor) : "text-zinc-400"}>
									{target ? `${Math.round(target.factor * 100)}%` : "—"}
								</span>
							</div>
							<div class="mt-1 flex items-center justify-between">
								<span>Estimated boost</span><span class="text-emerald-300">
									{estBoostPct > 0 ? `+${estBoostPct}% capacity` : "—"}
								</span>
							</div>
							{#if target}
								<div class="mt-2">
									<div class="flex justify-between text-[10px] text-zinc-500 mb-1">
										<span>Projected impact</span><span>
											{Math.round(target.factor * 100)}% → {Math.min(
												100,
												Math.round((target.factor + estBoost) * 100)
											)}%
										</span>
									</div>
									<div class="h-1.5 rounded-full bg-zinc-800 overflow-hidden flex">
										<div class="h-full bg-zinc-500/60" style:width="{Math.min(100, target.factor * 100)}%"></div>
										<div
											class="h-full bg-emerald-400/80 transition-all duration-300"
											style:width="{Math.max(0, Math.min(100 - target.factor * 100, estBoost * 100))}%"
										></div>
									</div>
								</div>
							{/if}
						</div>

						<button
							type="submit"
							disabled={dispatching || !originRegionId || !targetRegionId || originRegionId === targetRegionId}
							class="w-full rounded-md border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 font-medium text-emerald-200 transition hover:bg-emerald-500/25 active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed"
						>
							{#if dispatching}
								<span class="inline-flex items-center gap-2">
									<span class="size-3 rounded-full border-2 border-emerald-200/40 border-t-emerald-200 animate-spin"
									></span>Dispatching convoy…
								</span>
							{:else}
								Dispatch convoy
							{/if}
						</button>
						{#if originRegionId === targetRegionId}
							<p class="text-[11px] text-amber-300/90">Pick a different origin and target.</p>
						{/if}
					</form>
				</section>

				<section class="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 animate-rise-in">
					<h2 class="mb-3 text-sm font-semibold tracking-widest text-zinc-300 uppercase">Targetable logistics</h2>
					<ul class="space-y-2 text-sm text-zinc-400">
						<li>
							<span class="text-zinc-200">Bridges & roads:</span> strike to cut route integrity and slow land supply.
						</li>
						<li>
							<span class="text-zinc-200">Railways/streets:</span> represented by infrastructure and route integrity; damage
							lowers throughput.
						</li>
						<li>
							<span class="text-zinc-200">Supply hubs & depots:</span> targetable logistics nodes that degrade capacity for
							units and factories.
						</li>
						<li>
							<span class="text-zinc-200">Ports, ferries, RORO:</span> coastal sea lift can be strangled by blockades, port
							strikes and route damage.
						</li>
						<li>
							<span class="text-zinc-200">Supply lines:</span> logistics, supply hub, depot and port strikes lower supply
							like real war.
						</li>
					</ul>
				</section>

				<section class="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 animate-rise-in">
					<h2 class="mb-3 text-sm font-semibold tracking-widest text-zinc-300 uppercase">Recent convoys</h2>
					{#if data.convoys.length === 0}
						<div class="text-sm text-zinc-500">No convoy orders yet.</div>
					{:else}
						<div class="space-y-2 rise-stagger">
							{#each data.convoys as c (c.id)}
								{@const p = convoyProgress(c.createdAt, c.travelHours)}
								{@const arrived = p >= 1}
								<div
									class="rounded-lg border border-zinc-800/80 bg-zinc-900/40 p-3 text-xs animate-rise-in transition-all duration-200 hover:border-zinc-700"
								>
									<div class="flex items-center justify-between gap-2">
										<div class="text-zinc-300">#{c.id} · {c.originName} → {c.targetName}</div>
										<div
											class={c.outcome === "delivered"
												? "text-emerald-400"
												: c.outcome === "intercepted"
													? "text-amber-300"
													: "text-red-400"}
										>
											{c.outcome}
										</div>
									</div>
									<div class="mt-1 text-zinc-500">
										cargo {c.cargo} · {formatMoney(c.cost)} · {c.interceptionChance}% intercept · escort {c.escortPoints}
										· {c.travelHours}h · ETA {convoyEta(c.createdAt, c.travelHours)}
									</div>
									<div class="mt-2 h-2 rounded-full bg-zinc-800/90 relative overflow-hidden">
										<div
											class="absolute inset-y-0 left-0 rounded-full transition-[width] duration-1000 ease-linear {c.outcome ===
											'delivered'
												? 'bg-emerald-400/70'
												: c.outcome === 'intercepted'
													? 'bg-amber-300/70'
													: 'bg-red-400/70'}"
											style:width="{Math.max(4, p * 100)}%"
										></div>
										<div
											class="absolute top-1/2 -translate-y-1/2 h-3 w-3 rounded-full border border-zinc-950 shadow transition-[left] duration-1000 ease-linear {arrived
												? 'scale-90 opacity-70'
												: 'scale-100'} {c.outcome === 'delivered'
												? 'bg-emerald-300'
												: c.outcome === 'intercepted'
													? 'bg-amber-200'
													: 'bg-red-300'}"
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
</div>
