<!-- src/routes/(authenticated)/(dock)/state/[id]/region/+page.svelte -->
<script lang="ts">
	import { untrack } from "svelte";
	import { regionCoatUrl } from "#lib/utils/formatting.js";
	import FluentSearch20Filled from "~icons/fluent/search-20-filled";
	import FluentHome20Filled from "~icons/fluent/home-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentMap20Filled from "~icons/fluent/map-20-filled";
	import Logo from "#lib/component/Logo.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { Badge } from "#lib/component/ui/index.js";
	import { goodLabel } from "#lib/config/index.js";
	import { goto } from "$app/navigation";

	const { data } = $props();

	let searchInput = $state(untrack(() => data.search));
	let selectedSort = $state(untrack(() => (data.sortBy === "rating" ? "population" : data.sortBy)));

	const sortOptions = [
		{ value: "population", label: "Population" },
		{ value: "infrastructure", label: "Infrastructure" },
		{ value: "economy", label: "Economy" },
		{ value: "education", label: "Education" },
		{ value: "hospitals", label: "Hospitals" },
		{ value: "fortifications", label: "Fortifications" }
	];

	// Every resource a region can hold, with its chip tone. Iterating the
	// list keeps the chips complete when a resource is added.
	const resourceChips = [
		{ key: "oil", tone: "bg-primary/15 border-primary/30 text-primary-fg" },
		{ key: "steel", tone: "bg-surface-6 border-line/20 text-fg-soft" },
		{ key: "chromium", tone: "bg-friendly-bg/20 border-friendly/30 text-friendly-fg" },
		{ key: "tungsten", tone: "bg-politics-bg/20 border-politics/30 text-politics-fg" },
		{ key: "rubber", tone: "bg-surface-6 border-line/20 text-fg-soft" },
		{ key: "aluminium", tone: "bg-surface-6 border-line/20 text-fg-soft" }
	] as const;

	const displayedRegions = $derived(
		data.sortBy === "rating" ? [...data.regions].sort((a, b) => b.population - a.population) : data.regions
	);

	function applyFilters() {
		const params = new URLSearchParams();
		if (searchInput) params.set("search", searchInput);
		if (selectedSort) params.set("sort", selectedSort);
		goto(`/state/${data.state.id}/region?${params.toString()}`);
	}
</script>

<PageContainer maxWidth="6xl">
	<!-- Header -->
	<PageHeader
		title="Regions"
		subtitle="{data.regions.length} regions"
		icon={FluentMap20Filled}
		backHref="/state/{data.state.id}"
		backLabel={data.state.name}
	/>

	<!-- Search and Filters -->
	<div class="panel flex flex-col gap-3 rounded-sm p-3 sm:flex-row sm:items-center sm:p-4">
		<!-- Search -->
		<div class="relative min-w-0 flex-1">
			<FluentSearch20Filled class="absolute left-3 top-1/2 -translate-y-1/2 size-5 text-fg-muted" />
			<input
				type="text"
				bind:value={searchInput}
				onkeydown={(e) => e.key === "Enter" && applyFilters()}
				placeholder="Search regions..."
				aria-label="Search regions"
				class="w-full pl-10 pr-4 py-2.5 field-control rounded-sm"
			/>
		</div>

		<!-- Sort Dropdown -->
		<select
			bind:value={selectedSort}
			onchange={() => applyFilters()}
			aria-label="Sort regions"
			class="px-4 py-2.5 field-control rounded-sm md:w-auto"
		>
			{#each sortOptions as option}
				<option value={option.value}>{option.label}</option>
			{/each}
		</select>
	</div>

	<!-- Regions Grid -->
	{#if displayedRegions.length > 0}
		<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 rise-stagger">
			{#each displayedRegions as region (region.id)}
				{const resources = $derived(resourceChips.filter((chip) => region[chip.key]))}
				<a href="/region/{region.id}" class="group panel-interactive rounded-sm overflow-hidden">
					<!-- Region Header -->
					<div class="h-24 relative bg-surface-4/70 border-b border-line/10">
						<!-- Region Logo -->
						<div class="absolute bottom-0 left-4 translate-y-1/2">
							<div class="rounded-sm">
								<Logo
									src={regionCoatUrl(region.id, 128)}
									alt={region.name}
									class="size-16 rounded-sm"
									placeholderIcon={FluentShield20Filled}
									placeholderGradient="from-friendly-bg to-friendly-bg"
								/>
							</div>
						</div>

						<!-- Residence Badge -->
						{#if data.userRegionIds.includes(region.id)}
							<div class="absolute top-3 right-3">
								<Badge tone="green" icon={FluentHome20Filled}>Resident</Badge>
							</div>
						{/if}
					</div>

					<!-- Region Content -->
					<div class="px-4 pt-10 pb-4 space-y-3">
						<div>
							<h3 class="text-lg font-bold text-fg group-hover:text-primary-hover transition-colors">
								{region.name}
							</h3>
						</div>

						<!-- Quick Stats -->
						<dl class="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
							<div class="min-w-0">
								<dt class="flex items-center gap-1 text-[10px] uppercase tracking-wide text-fg-muted">
									<FluentPeople20Filled class="size-3 shrink-0" /> Population
								</dt>
								<dd class="font-mono text-fg-soft truncate">{region.population.toLocaleString()}</dd>
							</div>
							<div class="min-w-0">
								<dt class="text-[10px] uppercase tracking-wide text-fg-muted">Infrastructure</dt>
								<dd class="font-mono text-fg-soft truncate">{region.infrastructure || 0}</dd>
							</div>
							<div class="min-w-0">
								<dt class="text-[10px] uppercase tracking-wide text-fg-muted">Economy</dt>
								<dd class="font-mono text-fg-soft truncate">{region.economy || 0}</dd>
							</div>
							<div class="min-w-0">
								<dt class="text-[10px] uppercase tracking-wide text-fg-muted">Education</dt>
								<dd class="font-mono text-fg-soft truncate">{region.education || 0}</dd>
							</div>
						</dl>

						<!-- Resources (if any) -->
						{#if resources.length}
							<div class="pt-2 border-t border-line/10">
								<div class="flex flex-wrap gap-1">
									{#each resources as resource (resource.key)}
										<span class="px-2 py-0.5 border rounded-sm text-xs {resource.tone}">
											{goodLabel(resource.key)}
										</span>
									{/each}
								</div>
							</div>
						{/if}
					</div>
				</a>
			{/each}
		</div>
	{:else}
		<EmptyState
			icon={FluentSearch20Filled}
			title={data.search ? "No regions found" : "No regions yet"}
			subtitle={data.search ? "Try a different search." : "This state does not hold any regions yet."}
		/>
	{/if}
</PageContainer>
