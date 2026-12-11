<!-- src/routes/company/+page.svelte -->
<!-- The commercial register as a business directory: summary tiles, your own
     firm pinned first, then every other company as a card you can filter. -->
<script lang="ts">
	import Logo from "#lib/component/Logo.svelte";
	import FluentBuilding20Filled from "~icons/fluent/building-20-filled";
	import FluentAdd20Filled from "~icons/fluent/add-20-filled";
	import FluentFactory20Filled from "~icons/fluent/building-factory-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentLocation20Filled from "~icons/fluent/location-20-filled";
	import FluentSearch20Filled from "~icons/fluent/search-20-filled";
	import FluentArrowTrending20Filled from "~icons/fluent/arrow-trending-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";

	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import { Button, SearchSelect, Badge } from "#lib/component/ui/index.js";
	import { formatDate } from "#lib/utils/formatting.js";

	let { data } = $props();

	let selectedState = $state("all");
	let selectedSector = $state("all");
	let searchQuery = $state("");

	const entryNo = (id: number) => `HRB ${String(id).padStart(4, "0")}`;
	const money = (n: number) => n.toLocaleString();

	const sectorOptions = $derived(
		[...new Set(data.companies.map((c) => c.sector).filter((s): s is string => !!s))].sort((a, b) => a.localeCompare(b))
	);

	const filtering = $derived(searchQuery.trim() !== "" || selectedState !== "all" || selectedSector !== "all");

	// Your own firm is pinned above the directory, so it only joins the list
	// once a filter is active (then it is just another matching entry).
	const filteredCompanies = $derived.by(() => {
		let filtered = filtering ? data.companies : data.companies.filter((c) => c.id !== data.userCompany?.id);

		if (selectedState !== "all") {
			filtered = filtered.filter((c) => c.states.some((s) => String(s.id) === selectedState));
		}
		if (selectedSector !== "all") {
			filtered = filtered.filter((c) => c.sector === selectedSector);
		}
		if (searchQuery.trim()) {
			const query = searchQuery.trim().toLowerCase();
			filtered = filtered.filter(
				(c) =>
					c.name.toLowerCase().includes(query) ||
					c.ownerName?.toLowerCase().includes(query) ||
					c.sector?.toLowerCase().includes(query)
			);
		}
		return filtered;
	});

	const stateItems = $derived([
		{ id: "all", name: "All states" },
		...data.states.map((s) => ({ id: s.id, name: s.name, logo: s.logo }))
	]);

	const totalFactories = $derived(data.companies.reduce((n, c) => n + c.factoryCount, 0));
	const totalWorkers = $derived(data.companies.reduce((n, c) => n + c.workerCount, 0));
	const listedCount = $derived(data.companies.filter((c) => c.isListed).length);

	function clearFilters() {
		searchQuery = "";
		selectedState = "all";
		selectedSector = "all";
	}
</script>

<PageContainer maxWidth="6xl">
	<PageHeader
		title="Companies"
		subtitle="{data.companies.length} {data.companies.length === 1 ? 'firm' : 'firms'} on the register"
		icon={FluentBuilding20Filled}
	>
		{#snippet actions()}
			{#if data.userCompany}
				<Button variant="secondary" href="/company/{data.userCompany.id}">Your company</Button>
			{:else}
				<Button variant="primary" href="/company/create" icon={FluentAdd20Filled}>Register company</Button>
			{/if}
		{/snippet}
	</PageHeader>

	<!-- Register at a glance -->
	<dl class="grid grid-cols-2 gap-2 sm:grid-cols-4">
		<div class="panel-muted rounded-sm p-3">
			<dt class="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-fg-muted">
				<FluentBuilding20Filled class="size-3.5" /> Companies
			</dt>
			<dd class="mt-1 font-mono text-xl font-bold text-fg">{data.companies.length}</dd>
		</div>
		<div class="panel-muted rounded-sm p-3">
			<dt class="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-fg-muted">
				<FluentArrowTrending20Filled class="size-3.5 text-positive" /> Listed
			</dt>
			<dd class="mt-1 font-mono text-xl font-bold text-positive-fg">{listedCount}</dd>
		</div>
		<div class="panel-muted rounded-sm p-3">
			<dt class="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-fg-muted">
				<FluentFactory20Filled class="size-3.5 text-politics" /> Factories
			</dt>
			<dd class="mt-1 font-mono text-xl font-bold text-fg">{totalFactories}</dd>
		</div>
		<div class="panel-muted rounded-sm p-3">
			<dt class="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-fg-muted">
				<FluentPeople20Filled class="size-3.5 text-friendly" /> Workforce
			</dt>
			<dd class="mt-1 font-mono text-xl font-bold text-fg">{totalWorkers}</dd>
		</div>
	</dl>

	<!-- Your own entry, pinned to the top of the register -->
	{#if data.userCompany && !filtering}
		<a
			href="/company/{data.userCompany.id}"
			class="block panel-interactive rounded-sm p-4 sm:p-5 group border-l-4 border-l-primary"
		>
			<div class="flex items-center justify-between gap-3">
				<p class="text-[10px] uppercase tracking-[0.2em] text-primary-fg">
					Your firm · <span class="font-mono">{entryNo(data.userCompany.id)}</span>
				</p>
				<Badge tone={data.userCompany.isListed ? "green" : data.userCompany.isPublic ? "amber" : "neutral"} size="xs">
					{data.userCompany.isListed ? "Listed" : data.userCompany.isPublic ? "IPO filed" : "Private"}
				</Badge>
			</div>

			<div class="mt-3 flex items-start gap-4">
				<Logo
					src={data.userCompany.logo}
					alt=""
					placeholderIcon={FluentBuilding20Filled}
					placeholderGradient="from-surface-13 to-surface-6"
					class="size-14 sm:size-16 rounded-sm shrink-0"
				/>
				<div class="min-w-0 flex-1">
					<h2
						class="font-serif text-xl sm:text-2xl font-bold text-fg group-hover:text-primary-hover transition-colors truncate"
					>
						{data.userCompany.name}
					</h2>
					<p class="mt-0.5 text-xs sm:text-sm text-fg-muted">
						{data.userCompany.sector ?? "No works filed yet"} · Est. {formatDate(data.userCompany.foundedAt)}
					</p>
					<div class="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs sm:text-sm text-fg-soft">
						<span class="flex items-center gap-1.5">
							<FluentFactory20Filled class="size-4 text-politics" />
							{data.userCompany.factoryCount}
							{data.userCompany.factoryCount === 1 ? "factory" : "factories"}
						</span>
						<span class="flex items-center gap-1.5">
							<FluentPeople20Filled class="size-4 text-friendly" />
							{data.userCompany.workerCount}
							{data.userCompany.workerCount === 1 ? "worker" : "workers"}
						</span>
						{#if data.userCompany.states.length}
							<span class="flex min-w-0 items-center gap-1.5">
								<FluentLocation20Filled class="size-4 shrink-0 text-fg-muted" />
								<span class="truncate">{data.userCompany.states.map((s) => s.name).join(", ")}</span>
							</span>
						{/if}
					</div>
				</div>
			</div>

			<div class="mt-3 flex items-center justify-between gap-3 border-t border-line/10 pt-3">
				<span class="text-xs text-fg-muted">
					{#if data.userCompany.sharePrice !== null}
						Share price <span class="font-mono font-bold text-primary-fg">${money(data.userCompany.sharePrice)}</span>
						{#if data.userCompany.marketCap !== null}
							· cap <span class="font-mono text-positive-fg">${money(data.userCompany.marketCap)}</span>
						{/if}
					{:else}
						No shares issued yet
					{/if}
				</span>
				<span class="text-xs font-semibold text-primary-fg">Open the register →</span>
			</div>
		</a>
	{/if}

	<!-- Directory search and filters -->
	<section class="panel rounded-sm p-3 sm:p-4 space-y-3">
		<div class="grid grid-cols-1 sm:grid-cols-[1fr_14rem] gap-3">
			<label class="relative block">
				<span class="sr-only">Search company, owner or sector</span>
				<FluentSearch20Filled
					class="size-4 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
				/>
				<input
					type="search"
					bind:value={searchQuery}
					placeholder="Company, owner or sector…"
					class="field-control rounded-sm pl-9 pr-3 py-2.5 w-full"
				/>
			</label>
			<div class="min-w-0">
				<SearchSelect
					items={stateItems}
					bind:value={selectedState}
					id="register-state"
					placeholder="All states"
					searchPlaceholder="Search states…"
				/>
			</div>
		</div>

		{#if sectorOptions.length > 1}
			<div class="flex flex-wrap gap-1.5" role="group" aria-label="Filter by sector">
				<button
					type="button"
					class="press-spring rounded-sm border px-2.5 py-1 text-xs transition-colors {selectedSector === 'all'
						? 'border-primary/40 bg-primary/15 text-primary-fg'
						: 'border-line/15 text-fg-soft hover:border-line/30 hover:text-fg'}"
					onclick={() => (selectedSector = "all")}
				>
					All sectors
				</button>
				{#each sectorOptions as sector (sector)}
					<button
						type="button"
						class="press-spring rounded-sm border px-2.5 py-1 text-xs transition-colors {selectedSector === sector
							? 'border-primary/40 bg-primary/15 text-primary-fg'
							: 'border-line/15 text-fg-soft hover:border-line/30 hover:text-fg'}"
						onclick={() => (selectedSector = selectedSector === sector ? "all" : sector)}
					>
						{sector}
					</button>
				{/each}
			</div>
		{/if}

		{#if filtering}
			<button
				type="button"
				class="inline-flex items-center gap-1 text-xs text-fg-muted hover:text-fg transition-colors"
				onclick={clearFilters}
			>
				<FluentDismiss20Filled class="size-3.5" /> Clear filters
			</button>
		{/if}
	</section>

	{#if filteredCompanies.length > 0}
		<section class="space-y-2">
			<div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
				{#each filteredCompanies as company (company.id)}
					<div class="panel-interactive rounded-sm p-4 relative group flex min-h-40 flex-col gap-3">
						<div class="flex items-start gap-3">
							<Logo
								src={company.logo}
								alt=""
								placeholderIcon={FluentBuilding20Filled}
								placeholderGradient="from-surface-13 to-surface-6"
								class="size-12 rounded-sm shrink-0"
							/>
							<div class="min-w-0 flex-1">
								<p class="font-mono text-[10px] uppercase tracking-[0.18em] text-fg-muted">{entryNo(company.id)}</p>
								<h3 class="font-serif text-lg font-bold leading-tight text-fg">
									<a
										href="/company/{company.id}"
										class="block truncate transition-colors after:absolute after:inset-0 group-hover:text-primary-hover"
									>
										{company.name}
									</a>
								</h3>
								<p class="mt-0.5 truncate text-xs text-fg-muted">{company.sector ?? "No works filed yet"}</p>
							</div>
							<Badge tone={company.isListed ? "green" : company.isPublic ? "amber" : "neutral"} size="xs">
								{company.isListed ? "Listed" : company.isPublic ? "IPO" : "Private"}
							</Badge>
						</div>

						<div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-fg-soft">
							<span class="inline-flex items-center gap-1" title="Factories">
								<FluentFactory20Filled class="size-3.5 text-politics" />{company.factoryCount}
							</span>
							<span class="inline-flex items-center gap-1" title="Workers">
								<FluentPeople20Filled class="size-3.5 text-friendly" />{company.workerCount}
							</span>
							{#if company.states.length}
								<span class="inline-flex min-w-0 items-center gap-1">
									<FluentLocation20Filled class="size-3.5 shrink-0 text-fg-muted" />
									<span class="truncate">{company.states.map((s) => s.name).join(", ")}</span>
								</span>
							{/if}
						</div>

						<div class="mt-auto flex items-end justify-between gap-2 border-t border-line/10 pt-3">
							<UserLink
								class="relative z-10"
								id={company.ownerId}
								name={company.ownerName}
								avatar={company.ownerAvatar}
								party={{ abbreviation: company.ownerPartyAbbreviation, color: company.ownerPartyColor }}
								size="xs"
							/>
							<div class="shrink-0 text-right">
								{#if company.sharePrice !== null}
									<p class="font-mono text-sm font-bold text-primary-fg">${money(company.sharePrice)}</p>
									<p class="text-[10px] uppercase tracking-wide text-fg-muted">per share</p>
								{:else}
									<p class="text-[10px] uppercase tracking-wide text-fg-muted">No shares issued</p>
								{/if}
							</div>
						</div>
					</div>
				{/each}
			</div>
			<p class="text-xs text-fg-muted">
				{filteredCompanies.length} of {data.companies.length} entries
			</p>
		</section>
	{:else}
		<EmptyState
			icon={filtering ? FluentSearch20Filled : FluentBuilding20Filled}
			title={filtering ? "No matching entries" : "The register is empty"}
			subtitle={filtering
				? "Try a different name, state or sector."
				: "The first company filed here gets entry HRB 0001."}
		>
			{#snippet actions()}
				{#if filtering}
					<Button variant="secondary" onclick={clearFilters}>Clear filters</Button>
				{:else if !data.userCompany}
					<Button variant="primary" href="/company/create" icon={FluentAdd20Filled}>Register company</Button>
				{/if}
			{/snippet}
		</EmptyState>
	{/if}
</PageContainer>
