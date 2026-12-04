<script lang="ts">
	import { enhance } from "$app/forms";
	import { countUp } from "#lib/utils/count-up.js";
	import { formatMoney } from "#lib/utils/money.js";

	const { data, form } = $props();
	let originRegionId = $state(data.regions[0]?.id ?? 0);
	let targetRegionId = $state(data.regions[1]?.id ?? data.regions[0]?.id ?? 0);
	let cargo = $state(100);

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
		<div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 rise-stagger">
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
							<form method="POST" action="?/repair" use:enhance class="mt-2">
								<input type="hidden" name="regionId" value={r.id} />
								<button
									type="submit"
									class="rounded-md border border-zinc-600 px-2 py-1 text-[11px] text-zinc-300 transition hover:border-zinc-400 hover:text-zinc-100"
								>
									Repair infrastructure
								</button>
							</form>
						</div>
					{/each}
				</div>
			</section>

			<div class="flex flex-col gap-4">
				<section class="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4 animate-rise-in">
					<h2 class="mb-3 text-sm font-semibold tracking-widest text-zinc-300 uppercase">Dispatch convoy</h2>
					<form method="POST" action="?/convoy" use:enhance class="space-y-3 text-sm">
						<label class="block">
							<span class="mb-1 block text-xs text-zinc-500">Origin</span>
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
							<span class="mb-1 block text-xs text-zinc-500">Target</span>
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
						</label>
						<button
							type="submit"
							class="w-full rounded-md border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 font-medium text-emerald-200 transition hover:bg-emerald-500/25"
						>
							Dispatch convoy
						</button>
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
										cargo {c.cargo} · {formatMoney(c.cost)} · {c.interceptionChance}% intercept · {c.travelHours}h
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
