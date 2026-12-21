<!-- src/routes/(authenticated)/(dock)/domains/LogisticsPanel.svelte -->
<!-- Land logistics: supply reaching the regions, where strategic inputs come
     from, convoys and infrastructure repair. -->
<script lang="ts">
	import { enhance } from "$app/forms";
	import FluentVehicleTruckProfile20Regular from "~icons/fluent/vehicle-truck-profile-20-regular";
	import { Badge, Button, SearchSelect } from "#lib/component/ui/index.js";
	import ResourceRequirements from "#lib/component/ResourceRequirements.svelte";
	import { CONVOY, REPAIR, convoyCost, repairCost } from "#lib/config/index.js";
	import Meter from "./Meter.svelte";
	import { humanize, outcomeTone, pct, submitOrder, type Planner } from "./shared";

	let { p }: { p: Planner } = $props();

	let origin = $state("");
	let target = $state("");
	let cargo = $state(100);
	let repairRegion = $state("");

	const repairTarget = $derived(p.ownRegions.find((r) => String(r.id) === repairRegion));
	const repairItems = $derived(
		p.ownRegions.map((r) => ({ ...r, hint: `infra ${r.infrastructure ?? 0}/${REPAIR.MAX_LEVEL}` }))
	);

	// Stacked bar of where each strategic input comes from.
	const sourcing = $derived(
		[
			{ key: "Domestic", n: p.autonomy.domestic, cls: "bg-positive" },
			{ key: "Bloc", n: p.autonomy.bloc, cls: "bg-secondary" },
			{ key: "Trade", n: p.autonomy.trade, cls: "bg-accent" },
			{ key: "Unsourced", n: p.autonomy.shortage, cls: "bg-error" }
		].filter((s) => s.n > 0)
	);
</script>

<section id="logistics" class="panel scroll-mt-20 p-4" aria-labelledby="logistics-title">
	<header class="mb-3 flex items-center justify-between gap-2">
		<h2 id="logistics-title" class="section-title">
			<FluentVehicleTruckProfile20Regular class="size-4" />Land · Logistics
		</h2>
	</header>

	<div class="divide-y divide-line/15">
		<div class="grid gap-x-6 gap-y-4 pb-4 md:grid-cols-2">
			<div class="space-y-2.5">
				<Meter
					label="Average supply"
					value={p.supply.average}
					title="Food, fuel and ammunition reaching active regions. Low supply weakens units and slows factories."
				/>
				<Meter label="Worst region" value={p.supply.worst} />
				<p class="flex flex-wrap items-center gap-2 text-xs text-fg-muted">
					<span class="data text-fg-soft">{p.supply.regions}</span> active regions
					{#if p.supply.blockaded}<Badge tone="amber" size="xs">Blockade throttles supply</Badge>{/if}
				</p>
			</div>
			<div class="space-y-2.5">
				<Meter
					label="Supply autonomy"
					value={p.autonomy.score}
					title="Domestic inputs run factories at full output; bloc and trade cost a little; unsourced inputs degrade quality."
				/>
				{#if p.autonomy.total > 0}
					<div class="flex h-1 overflow-hidden rounded-full bg-surface-8" aria-hidden="true">
						{#each sourcing as s (s.key)}
							<div class={s.cls} style="width: {(s.n / p.autonomy.total) * 100}%"></div>
						{/each}
					</div>
					<ul class="flex flex-wrap gap-x-3 gap-y-1 text-xs text-fg-muted">
						{#each sourcing as s (s.key)}
							<li class="flex items-center gap-1.5">
								<span class="size-2 rounded-full {s.cls}"></span>{s.key}
								<span class="data text-fg-soft">{s.n}</span>
							</li>
						{/each}
						<li class="text-fg-faint">of {p.autonomy.total} inputs</li>
					</ul>
				{/if}
			</div>
		</div>

		{#if p.roles.convoy}
			<form method="POST" action="?/convoy" use:enhance={submitOrder} class="space-y-2 py-4">
				<h3 class="text-sm font-medium text-fg">Dispatch a convoy</h3>
				<div class="grid gap-2 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center">
					<div class="min-w-0 lg:w-48">
						<SearchSelect
							name="originRegionId"
							items={p.ownRegions}
							bind:value={origin}
							showId
							placeholder="From region…"
							searchPlaceholder="Search your regions…"
						/>
					</div>
					<div class="min-w-0 lg:w-48">
						<SearchSelect
							name="targetRegionId"
							items={p.ownRegions}
							bind:value={target}
							showId
							placeholder="To region…"
							searchPlaceholder="Search your regions…"
						/>
					</div>
					<label class="flex items-center gap-2 text-xs text-fg-muted">
						Cargo
						<input
							class="field-control data h-8 w-20 px-2 text-sm"
							type="number"
							name="cargo"
							bind:value={cargo}
							min="1"
							max={CONVOY.MAX_CARGO}
						/>
					</label>
					<div class="flex items-center justify-between gap-3 sm:col-span-2 lg:ml-auto">
						<ResourceRequirements inline costs={{ cost: convoyCost(cargo || 0) }} available={{}} />
						<Button type="submit" size="sm" disabled={!origin || !target}>Dispatch</Button>
					</div>
				</div>
			</form>

			<form method="POST" action="?/repair" use:enhance={submitOrder} class="space-y-2 py-4">
				<h3 class="text-sm font-medium text-fg">Rebuild infrastructure</h3>
				<div class="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
					<div class="min-w-0 sm:max-w-xs">
						<SearchSelect
							name="regionId"
							items={repairItems}
							bind:value={repairRegion}
							showId
							placeholder="Region to rebuild…"
							searchPlaceholder="Search your regions…"
						/>
					</div>
					<div class="flex items-center justify-between gap-3">
						<ResourceRequirements
							inline
							costs={{ cost: repairCost(repairTarget?.infrastructure ?? 0), machine_tools: REPAIR.TOOLS }}
							available={{}}
						/>
						<Button type="submit" size="sm" variant="secondary" disabled={!repairRegion}>Rebuild</Button>
					</div>
				</div>
			</form>
		{:else}
			<p class="py-3 text-xs text-fg-muted">Convoys and repairs are ordered by the president or economy minister.</p>
		{/if}

		{#if p.convoys.length}
			<div class="pt-4">
				<p class="section-title mb-2">Recent convoys</p>
				<ul class="space-y-1.5">
					{#each p.convoys.slice(0, 5) as c (c.id)}
						<li class="panel-muted rounded-sm px-2.5 py-2 text-xs">
							<!-- Route line: origin → target with the cargo on the wire -->
							<div class="flex items-center gap-2">
								<span class="max-w-24 truncate text-fg-soft" title={c.origin}>{c.origin}</span>
								<span class="relative flex h-3 min-w-10 flex-1 items-center" aria-hidden="true">
									<span class="absolute inset-x-0 top-1/2 border-t border-dashed border-line/40"></span>
									<span class="absolute top-1/2 left-0 size-1 -translate-y-1/2 rounded-full bg-fg-faint"></span>
									<span class="absolute top-1/2 right-0 -translate-y-1/2 font-mono text-[8px] text-fg-faint">▶</span>
									<span class="relative mx-auto bg-surface-2 px-1 font-mono text-[9px] text-fg-muted">
										{c.cargo}
									</span>
								</span>
								<span class="max-w-24 truncate text-right text-fg-soft" title={c.target}>{c.target}</span>
							</div>
							<div
								class="mt-1 flex items-center justify-between font-mono text-[9px] tracking-wide text-fg-faint uppercase"
							>
								<span>
									Risk
									<span class={c.interceptionChance > 30 ? "text-hostile-fg" : "text-fg-soft"}>
										{c.interceptionChance}%
									</span>
								</span>
								<Badge tone={outcomeTone(c.outcome)} size="xs">{humanize(c.outcome)}</Badge>
							</div>
						</li>
					{/each}
				</ul>
			</div>
		{/if}
	</div>
</section>
