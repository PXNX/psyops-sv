<!-- src/routes/(authenticated)/(dock)/region/[id]/construction/+page.svelte -->
<script lang="ts">
	import { enhance } from "$app/forms";
	import FluentWrench20Filled from "~icons/fluent/wrench-20-filled";
	import FluentBuildingFactory20Filled from "~icons/fluent/building-factory-20-filled";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import SectionCard from "#lib/component/SectionCard.svelte";
	import ConstructionProgress from "#lib/component/ConstructionProgress.svelte";
	import ResourceRequirements from "#lib/component/ResourceRequirements.svelte";
	import ResourceIcon from "#lib/component/ResourceIcon.svelte";
	import { Badge, Button } from "#lib/component/ui/index.js";
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import { confirmSubmit } from "#lib/ui/confirm-submit.js";
	import { celebrate } from "#lib/utils/celebrate.js";
	import { formatDate, getRegionName } from "#lib/utils/formatting.js";

	const { data } = $props();

	const regionName = $derived(getRegionName(data.region.id));
	const canOrderAny = $derived(data.buildings.some((b) => b.canOrder));
	const ROLE_LABELS: Record<string, string> = {
		president: "President",
		governor: "Governor",
		economy: "Economy Minister",
		defense: "Defense Minister"
	};

	let busy = $state<string | null>(null);
	let query = $state("");
	let onlyAvailable = $state(false);

	const isBuildable = (b: (typeof data.buildings)[number]) =>
		b.canOrder && b.problems.length === 0 && !b.underway && b.level < b.maxLevel;
	const visibleBuildings = $derived(
		data.buildings.filter((b) => {
			const text = `${b.name} ${b.description} ${b.statLabel}`.toLowerCase();
			return text.includes(query.trim().toLowerCase()) && (!onlyAvailable || isBuildable(b));
		})
	);
	const costsOf = (b: (typeof data.buildings)[number]) => ({
		...Object.fromEntries(b.costs.map((c) => [c.resource, c.needed])),
		days: b.days
	});
	const stockOf = (b: (typeof data.buildings)[number]) =>
		Object.fromEntries(b.costs.map((c) => [c.resource, c.available]));
</script>

<PageContainer maxWidth="5xl">
	<PageHeader
		title="Construction"
		subtitle={data.roles.length ? `${regionName} · as ${data.roles.map((r) => ROLE_LABELS[r]).join(", ")}` : regionName}
		icon={FluentWrench20Filled}
		backHref="/region/{data.region.id}"
		backLabel={regionName}
	/>

	{#if !data.state}
		<div class="panel-muted rounded-sm p-4 text-sm text-fg-body">
			Independent regions can't build. Once a state governs {regionName}, its leaders can build here.
		</div>
	{:else}
		<!-- What the state has to spend -->
		<div class="panel rounded-sm p-4">
			{#if data.isGovernor && data.canPayFromTreasury}
				<!-- A governor who also holds a state office picks who pays. -->
				<div class="flex flex-wrap items-center gap-2 mb-3" role="group" aria-label="Pay from">
					<span class="text-[10px] text-fg-muted uppercase tracking-wide">Pay from</span>
					<a
						href="?fund=treasury"
						data-sveltekit-noscroll
						aria-current={data.payFrom === "treasury" ? "true" : undefined}
						class="tap-target rounded-sm border px-2.5 py-1.5 text-xs {data.payFrom === 'treasury'
							? 'border-positive/50 bg-positive/12 text-positive-fg'
							: 'border-line/20 text-fg-body hover:border-line/40'}"
					>
						State treasury
					</a>
					<a
						href="?fund=region"
						data-sveltekit-noscroll
						aria-current={data.payFrom === "region" ? "true" : undefined}
						class="tap-target rounded-sm border px-2.5 py-1.5 text-xs {data.payFrom === 'region'
							? 'border-primary/50 bg-primary/12 text-primary-fg'
							: 'border-line/20 text-fg-body hover:border-line/40'}"
					>
						Regional budget
					</a>
				</div>
			{/if}
			<div class="flex flex-wrap items-center justify-between gap-3">
				<div>
					{#if data.payFrom === "region"}
						<p class="text-[10px] text-fg-muted uppercase tracking-wide">Regional budget of {regionName}</p>
						<p class="text-2xl font-bold font-mono text-primary-fg">${data.regionBudget.toLocaleString()}</p>
						<p class="text-xs text-fg-muted">Materials come from the regional stockpile.</p>
					{:else}
						<p class="text-[10px] text-fg-muted uppercase tracking-wide">Treasury of {data.state.name}</p>
						<p class="text-2xl font-bold font-mono text-positive-fg">${data.treasury.toLocaleString()}</p>
					{/if}
				</div>
				<div class="flex flex-wrap gap-2">
					{#each Object.entries(data.stockpile).filter(([, q]) => q > 0) as [resource, quantity]}
						<span class="panel-muted rounded-sm px-2 py-1 text-xs text-fg-body flex items-center gap-1">
							<ResourceIcon name={resource} class="size-4" />
							<span class="font-mono">{quantity.toLocaleString()}</span>
						</span>
					{:else}
						<span class="text-xs text-fg-muted">
							{data.payFrom === "region"
								? "The regional stockpile is empty."
								: "The state stockpile is empty. Buy materials on the state market."}
						</span>
					{/each}
				</div>
			</div>
			{#if !canOrderAny && data.canPropose}
				<p class="text-xs text-fg-muted mt-3">
					Only the president, governor and responsible ministers build directly. You can
					<a href="/state/{data.state.id}/proposal/create" class="text-primary-fg hover:text-primary-hover">
						propose a building to parliament
					</a>.
				</p>
			{/if}
		</div>

		<!-- Building space: a bigger region holds more -->
		<div class="panel rounded-sm p-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
			<span class="section-title">Building space</span>
			<span class="font-mono text-fg">{data.space.used} / {data.space.capacity} levels</span>
			<span class="text-fg-muted">
				{data.space.free} free · scales with the region's land area and infrastructure
			</span>
			<div class="ml-auto h-1.5 w-32 overflow-hidden rounded-full bg-line/40" aria-hidden="true">
				<div
					class="h-full rounded-full {data.space.free === 0 ? 'bg-red-400' : 'bg-positive'}"
					style="width: {Math.min(100, (data.space.used / Math.max(1, data.space.capacity)) * 100)}%"
				></div>
			</div>
		</div>

		<!-- Building menu -->
		<div class="panel-muted flex flex-wrap items-center gap-2 rounded-sm p-3">
			<label class="min-w-0 flex-1 sm:max-w-xs">
				<span class="sr-only">Find a building</span>
				<input
					type="search"
					bind:value={query}
					placeholder="Find a building…"
					aria-label="Find a building"
					class="field-control rounded-sm h-10 w-full px-3 text-sm"
				/>
			</label>
			<button
				type="button"
				class="tap-target rounded-sm border px-3 py-2 text-xs transition-colors {onlyAvailable
					? 'border-positive/50 bg-positive/12 text-positive-fg'
					: 'border-line/25 text-fg-muted hover:text-fg'}"
				aria-pressed={onlyAvailable}
				onclick={() => (onlyAvailable = !onlyAvailable)}
			>
				Buildable only
			</button>
			<span class="ml-auto font-mono text-xs text-fg-muted">
				{visibleBuildings.length}/{data.buildings.length} works
			</span>
		</div>

		<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
			{#each visibleBuildings as b (b.type)}
				{const full = $derived(b.level >= b.maxLevel)}
				<div
					id="building-{b.type}"
					class="panel rounded-sm p-4 flex flex-col gap-3 transition-colors {b.underway ? 'border-primary/45' : ''}"
				>
					<div class="flex items-start gap-3">
						<div
							class="size-12 shrink-0 rounded-sm border flex items-center justify-center text-3xl {b.underway
								? 'bg-primary/12 border-primary/35'
								: 'bg-surface-2 border-line/15'}"
							aria-hidden="true"
						>
							{b.icon}
						</div>
						<div class="min-w-0 flex-1">
							<div class="flex items-center justify-between gap-2">
								<h2 class="font-bold text-fg">{b.name}</h2>
								<span class="font-mono text-sm text-fg shrink-0">
									<span class="text-[10px] text-fg-muted uppercase tracking-wide font-sans">Lv</span>
									{b.level}<span class="text-fg-muted">/{b.maxLevel}</span>
								</span>
							</div>
							<p class="text-sm text-fg-muted">{b.description}</p>
						</div>
					</div>

					<!-- One pip per level: built, building, still to come -->
					<div class="flex gap-0.5" aria-label="{b.statLabel} level {b.level} of {b.maxLevel}">
						{#each Array(b.maxLevel) as _, i}
							<div
								class="h-2 flex-1 rounded-full transition-colors {i < b.level
									? 'bg-positive'
									: i === b.level && b.underway
										? 'bg-warning motion-safe:animate-pulse'
										: 'bg-surface-2'}"
							></div>
						{/each}
					</div>

					{#if b.underway}
						<div class="panel-muted rounded-sm p-3">
							<ConstructionProgress
								startedAt={b.underway.startedAt}
								completesAt={b.underway.completesAt}
								toLevel={b.level + 1}
							/>
						</div>
					{/if}

					<ul class="text-sm text-fg-body space-y-0.5">
						{#each b.benefits as benefit}
							<li>• {benefit}</li>
						{/each}
					</ul>

					{#if !b.underway && !full}
						<div class="space-y-2">
							<ResourceRequirements
								inline
								title="Cost of level {b.level + 1}"
								costs={costsOf(b)}
								available={stockOf(b)}
							/>
							{#if b.infrastructureRequired}
								<Badge tone={data.region.infrastructure >= b.infrastructureRequired ? "neutral" : "red"}>
									needs infrastructure {b.infrastructureRequired}
								</Badge>
							{/if}
						</div>
					{/if}

					<div class="mt-auto pt-1">
						{#if full}
							<Button variant="subtle" block disabled>Maximum level reached</Button>
						{:else if b.underway}
							<p class="text-xs text-fg-muted">The next level can be ordered once this one is finished.</p>
						{:else if !b.canOrder}
							<p class="text-xs text-fg-muted">
								{b.stateOnly && data.payFrom === "region"
									? "Built by the state's government, not from the regional budget."
									: (b.problems[0] ?? "Built by the state's government.")}
							</p>
						{:else if b.problems.length}
							<p class="text-xs text-red-300">{b.problems.join(" ")}</p>
						{:else}
							<form
								method="POST"
								action="?/build"
								use:confirmSubmit={{
									title: `Build ${b.name.toLowerCase()} in ${regionName}?`,
									body: `It costs ${data.payFrom === "region" ? "the region" : "the state"} ${b.costs.map((c) => `${c.needed.toLocaleString()} ${c.resource === "currency" ? "money" : c.resource}`).join(", ")} and takes ${b.days} days.`,
									confirmLabel: "Build"
								}}
								use:enhance={() => {
									busy = b.type;
									return async ({ result, update }) => {
										await update();
										busy = null;
										if (result.type === "success") celebrate(document.getElementById(`building-${b.type}`));
										else toastResult(result);
									};
								}}
							>
								<input type="hidden" name="buildingType" value={b.type} />
								<input type="hidden" name="quantity" value="1" />
								<input type="hidden" name="payFrom" value={data.payFrom} />
								<Button
									type="submit"
									variant="soft-emerald"
									block
									icon={FluentWrench20Filled}
									loading={busy === b.type}
								>
									Build level {b.level + 1}
								</Button>
							</form>
						{/if}
					</div>
				</div>
			{/each}
		</div>
		{#if visibleBuildings.length === 0}
			<p class="panel-muted rounded-sm px-4 py-6 text-center text-sm text-fg-muted">
				No works match this filter. Clear the search or switch back to all buildings.
			</p>
		{/if}

		{#if data.finished.length}
			<SectionCard>
				<h2 class="section-title mb-3">Recently finished</h2>
				<ul class="divide-y divide-line/10">
					{#each data.finished as f (f.id)}
						<li class="py-2 flex items-center justify-between gap-3 text-sm">
							<span class="text-fg-body truncate">{f.name}</span>
							<span class="text-xs text-fg-muted shrink-0">{f.at ? formatDate(f.at) : ""}</span>
						</li>
					{/each}
				</ul>
			</SectionCard>
		{/if}
	{/if}
</PageContainer>
