<!-- src/routes/(authenticated)/(dock)/region/+page.svelte -->
<!-- The regions as an atlas gazetteer: coat of arms, name, owning state and
     the figure the list is sorted by. -->
<script lang="ts">
	import { untrack } from "svelte";
	import { goodLabel } from "#lib/config/index.js";
	import { getRegionName, regionCoatUrl } from "#lib/utils/formatting.js";
	import FluentSearch20Filled from "~icons/fluent/search-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentGlobe20Filled from "~icons/fluent/globe-20-filled";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { Badge, Button } from "#lib/component/ui/index.js";
	import { goto } from "$app/navigation";
	import { countUp } from "#lib/utils/count-up.js";

	const { data } = $props();

	let searchInput = $state(untrack(() => data.search));
	let selectedSort = $state(untrack(() => (data.sortBy === "rating" ? "population" : data.sortBy)));

	const sortOptions = [
		{ value: "population", label: "Population" },
		{ value: "infrastructure", label: "Infrastructure" },
		{ value: "economy", label: "Economy" },
		{ value: "education", label: "Education" },
		{ value: "hospitals", label: "Hospitals" },
		{ value: "fortifications", label: "Fortifications" },
		{ value: "oil", label: "Oil" },
		{ value: "aluminium", label: "Aluminium" },
		{ value: "rubber", label: "Rubber" },
		{ value: "tungsten", label: "Tungsten" },
		{ value: "steel", label: "Steel" },
		{ value: "chromium", label: "Chromium" }
	] as const;
	type SortKey = (typeof sortOptions)[number]["value"];

	const RESOURCES = ["oil", "steel", "chromium", "tungsten", "rubber", "aluminium"] as const;

	function applySort() {
		const params = new URLSearchParams();
		if (selectedSort) params.set("sort", selectedSort);
		goto(`/region?${params.toString()}`);
	}

	// Region names live in the translations, so search them here.
	const sortValue = (r: (typeof data.regions)[number]) => Number(r[(selectedSort as SortKey) ?? "population"] ?? 0);

	const filtered = $derived.by(() => {
		const q = (searchInput ?? "").trim().toLowerCase();
		const named = data.regions.map((r) => ({ ...r, name: getRegionName(r.id) }));
		const matched = q
			? named.filter((r) => r.name.toLowerCase().includes(q) || r.stateName?.toLowerCase().includes(q))
			: named;
		return matched.toSorted((a, b) => sortValue(b) - sortValue(a));
	});

	const sortLabel = $derived(sortOptions.find((o) => o.value === selectedSort)?.label ?? "Population");
</script>

<PageContainer maxWidth="6xl">
	<PageHeader title="Regions" icon={FluentGlobe20Filled} subtitle="{data.regions.length} regions" />

	<div class="panel flex animate-rise-in flex-col gap-3 rounded-sm p-3 sm:flex-row sm:items-center sm:p-4">
		<div class="relative min-w-0 flex-1">
			<FluentSearch20Filled
				class="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-fg-muted"
			/>
			<input
				type="text"
				bind:value={searchInput}
				placeholder="Find a region or state…"
				aria-label="Search regions"
				class="field-control w-full rounded-sm py-2.5 pr-10 pl-11"
			/>
			{#if searchInput}
				<button
					type="button"
					onclick={() => (searchInput = "")}
					aria-label="Clear search"
					title="Clear search"
					class="tap-target absolute top-1/2 right-2.5 -translate-y-1/2 rounded-sm p-1 text-fg-muted hover:text-fg"
				>
					<FluentDismiss20Filled class="size-4" />
				</button>
			{/if}
		</div>
		<select
			bind:value={selectedSort}
			onchange={applySort}
			aria-label="Sort regions"
			class="field-control rounded-sm px-4 py-2.5 sm:w-auto"
		>
			{#each sortOptions as option (option.value)}
				<option value={option.value}>By {option.label.toLowerCase()}</option>
			{/each}
		</select>
	</div>

	{#if filtered.length === 0}
		<EmptyState
			icon={FluentGlobe20Filled}
			title={searchInput.trim() ? "No region by that name" : "No regions yet"}
			subtitle={searchInput.trim()
				? "Try a different region or state, or clear the search."
				: "Regions appear here once states claim territory."}
		>
			{#snippet actions()}
				{#if searchInput.trim()}
					<Button variant="secondary" size="sm" onclick={() => (searchInput = "")}>Clear search</Button>
				{/if}
			{/snippet}
		</EmptyState>
	{:else}
		<section class="panel rounded-sm overflow-hidden">
			<div
				class="flex items-center gap-3 border-b border-line/15 bg-surface-4/70 px-4 py-2 text-[10px] uppercase tracking-[0.2em] text-fg-muted"
			>
				<span class="w-7 text-right">No.</span>
				<span class="flex-1">Region</span>
				<span class="w-24 shrink-0 text-right text-[9px] tracking-[0.12em]">{sortLabel}</span>
			</div>
			<ol class="divide-y divide-line/10 rise-stagger">
				{#each filtered as region, i (region.id)}
					{const resources = $derived(RESOURCES.filter((k) => region[k]))}
					<li>
						<a
							href="/region/{region.id}"
							class="group flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-primary/5"
						>
							<span class="w-7 shrink-0 text-right font-mono text-xs text-fg-muted">{i + 1}</span>
							<img
								loading="lazy"
								decoding="async"
								src={regionCoatUrl(region.id, 80)}
								alt=""
								class="size-10 shrink-0 object-contain transition-transform group-hover:-translate-y-0.5"
							/>
							<div class="min-w-0 flex-1">
								<p class="flex flex-wrap items-center gap-2">
									<span
										class="break-words font-serif font-bold text-fg group-hover:text-primary-hover transition-colors"
									>
										{region.name}
									</span>
									{#if data.userRegionIds.includes(region.id)}
										<Badge tone="green" size="xs" class="shrink-0">Home</Badge>
									{/if}
								</p>
								<p class="flex flex-wrap items-center gap-x-2 text-xs text-fg-muted">
									{#if region.stateName}
										<span class="break-words">{region.stateName}</span>
									{:else}
										<span class="text-primary-fg">Independent</span>
									{/if}
									<span class="flex items-center gap-1">
										<FluentPeople20Filled class="size-3 text-friendly" /><span class="data">
											<span use:countUp={{ value: region.population, format: (n) => Math.round(n).toLocaleString() }}>
												{region.population.toLocaleString()}
											</span>
										</span>
									</span>
									{#each resources as k (k)}
										<span class="hidden text-fg-soft sm:inline">· {goodLabel(k)} {region[k]}</span>
									{/each}
								</p>
							</div>
							<span class="w-24 shrink-0 text-right font-mono text-sm font-bold text-fg data">
								<span use:countUp={{ value: sortValue(region), format: (n) => Math.round(n).toLocaleString() }}>
									{sortValue(region).toLocaleString()}
								</span>
							</span>
						</a>
					</li>
				{/each}
			</ol>
		</section>
	{/if}
</PageContainer>
