<!-- src/routes/company/+page.svelte -->
<!-- The commercial register: a seal and count in the header, search and
     filters, an A–Z index, then ruled entries with the objects of each firm in italic. -->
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
	import { Button, SearchSelect, Badge, buttonClass } from "#lib/component/ui/index.js";
	import { formatDate } from "#lib/utils/formatting.js";

	let { data } = $props();

	let selectedState = $state("all");
	let selectedSector = $state("all");
	let selectedLetter = $state<string | null>(null);
	let searchQuery = $state("");

	const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

	const entryNo = (id: number) => `HRB ${String(id).padStart(4, "0")}`;
	const money = (n: number) => n.toLocaleString();

	const sectorOptions = $derived(
		[...new Set(data.companies.map((c) => c.sector).filter((s): s is string => !!s))].sort((a, b) => a.localeCompare(b))
	);

	const letterCounts = $derived.by(() => {
		const counts = new Map<string, number>();
		for (const company of data.companies) {
			const letter = company.name.trim().charAt(0).toUpperCase();
			counts.set(letter, (counts.get(letter) ?? 0) + 1);
		}
		return counts;
	});

	const filtering = $derived(
		searchQuery.trim() !== "" || selectedState !== "all" || selectedSector !== "all" || selectedLetter !== null
	);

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
		if (selectedLetter) {
			filtered = filtered.filter((c) => c.name.trim().charAt(0).toUpperCase() === selectedLetter);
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
		selectedLetter = null;
	}
</script>

<PageContainer maxWidth="6xl">
	<PageHeader
		title="Commercial Register"
		kicker="Commerce · Register"
		subtitle="{data.companies.length} {data.companies.length === 1 ? 'entry' : 'entries'} · filed in the order received"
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

	<section class="panel overflow-hidden rounded-sm">
		<!-- Register head: title, running totals, seal -->
		<div class="flex flex-wrap items-center gap-4 border-b-2 border-double border-line/25 px-4 py-3">
			<div class="min-w-0 flex-1">
				<h2 class="font-serif text-xl font-bold leading-none text-fg">Register of Companies</h2>
				<p class="mt-1 font-mono text-[9px] uppercase tracking-[0.22em] text-fg-muted">
					Public extract · PsyOps commercial register
				</p>
			</div>
			<dl class="flex flex-wrap items-baseline gap-x-5 gap-y-1 font-mono text-[10px]">
				<div class="flex items-baseline gap-1.5">
					<dt class="uppercase tracking-wide text-fg-faint">Entries</dt>
					<dd class="text-sm font-bold text-fg">{data.companies.length}</dd>
				</div>
				<div class="flex items-baseline gap-1.5">
					<dt class="flex items-center gap-1 uppercase tracking-wide text-fg-faint">
						<FluentArrowTrending20Filled class="size-3 text-positive" /> Listed
					</dt>
					<dd class="text-sm font-bold text-positive-fg">{listedCount}</dd>
				</div>
				<div class="flex items-baseline gap-1.5">
					<dt class="flex items-center gap-1 uppercase tracking-wide text-fg-faint">
						<FluentFactory20Filled class="size-3 text-politics" /> Works
					</dt>
					<dd class="text-sm font-bold text-fg">{totalFactories}</dd>
				</div>
				<div class="flex items-baseline gap-1.5">
					<dt class="flex items-center gap-1 uppercase tracking-wide text-fg-faint">
						<FluentPeople20Filled class="size-3 text-friendly" /> Staff
					</dt>
					<dd class="text-sm font-bold text-fg">{totalWorkers}</dd>
				</div>
			</dl>
			<!-- Register seal -->
			<div
				class="hidden shrink-0 rotate-[-8deg] rounded-full border-2 border-double border-primary/45 p-1 sm:block"
				aria-hidden="true"
			>
				<div class="grid size-16 place-items-center rounded-full border border-primary/35 text-center leading-none">
					<div>
						<p class="font-serif text-[8px] font-black uppercase tracking-wide text-primary-fg">
							Commercial<br />Register
						</p>
						<p class="mt-1 font-mono text-[6px] uppercase tracking-[0.25em] text-fg-muted">PsyOps</p>
						<p class="mt-0.5 text-[8px] text-primary-fg">★</p>
					</div>
				</div>
			</div>
		</div>

		<!-- Search and filters -->
		<div class="space-y-2 border-b border-line/15 px-3 py-2.5">
			<div class="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_14rem]">
				<label class="relative block">
					<span class="sr-only">Search company, owner or sector</span>
					<FluentSearch20Filled
						class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-muted"
					/>
					<input
						type="search"
						bind:value={searchQuery}
						placeholder="Company, owner or sector…"
						class="field-control w-full rounded-sm py-2.5 pr-3 pl-9"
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
				<div class="flex flex-wrap gap-1" role="group" aria-label="Filter by sector">
					<button
						type="button"
						class={buttonClass({ variant: selectedSector === "all" ? "soft-amber" : "subtle", size: "xs" })}
						onclick={() => (selectedSector = "all")}
					>
						All sectors
					</button>
					{#each sectorOptions as sector (sector)}
						<button
							type="button"
							class={buttonClass({ variant: selectedSector === sector ? "soft-amber" : "subtle", size: "xs" })}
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
					class="tap-target inline-flex items-center gap-1 py-1 text-xs text-fg-muted transition-colors hover:text-fg"
					onclick={clearFilters}
				>
					<FluentDismiss20Filled class="size-3.5" /> Clear filters
				</button>
			{/if}
		</div>

		<!-- A–Z index strip -->
		<div
			class="flex flex-wrap items-center gap-0.5 border-b border-line/15 bg-surface-0/30 px-3 py-1.5"
			role="group"
			aria-label="Alphabetical index"
		>
			<span class="mr-1.5 font-mono text-[9px] uppercase tracking-[0.2em] text-fg-faint">Index</span>
			{#each ALPHABET as letter (letter)}
				{const count = $derived(letterCounts.get(letter) ?? 0)}
				<button
					type="button"
					disabled={count === 0}
					aria-pressed={selectedLetter === letter}
					onclick={() => (selectedLetter = selectedLetter === letter ? null : letter)}
					class="tap-target inline-flex min-h-7 min-w-7 items-center justify-center rounded-xs px-1 py-1 font-mono text-[10px] uppercase transition-colors {selectedLetter ===
					letter
						? 'bg-primary text-primary-content'
						: count > 0
							? 'text-fg-soft hover:bg-surface-7 hover:text-fg'
							: 'cursor-default text-fg-faint/40'}"
					title={count > 0 ? `${count} entr${count === 1 ? "y" : "ies"}` : "No entries"}
				>
					{letter}
				</button>
			{/each}
			{#if selectedLetter}
				<button
					type="button"
					class="tap-target ml-1 inline-flex min-h-7 items-center gap-0.5 px-1 text-[10px] text-fg-muted transition-colors hover:text-fg"
					onclick={() => (selectedLetter = null)}
				>
					<FluentDismiss20Filled class="size-3" /> clear
				</button>
			{/if}
		</div>

		<!-- Your own entry, pinned above the list -->
		{#if data.userCompany && !filtering}
			<a
				href="/company/{data.userCompany.id}"
				class="group relative block border-b border-line/20 border-l-4 border-l-primary bg-primary/5 px-4 py-3 transition-colors hover:bg-primary/10"
			>
				<div class="flex flex-wrap items-start gap-3">
					<Logo
						src={data.userCompany.logo}
						alt=""
						placeholderIcon={FluentBuilding20Filled}
						placeholderGradient="from-surface-13 to-surface-6"
						class="size-11 shrink-0 rounded-sm"
					/>
					<div class="min-w-0 flex-1">
						<p class="font-mono text-[9px] uppercase tracking-[0.2em] text-primary-fg">
							Your firm · <span class="font-mono">{entryNo(data.userCompany.id)}</span>
						</p>
						<h3
							class="mt-0.5 font-serif text-lg font-bold break-words text-fg transition-colors group-hover:text-primary-hover"
						>
							{data.userCompany.name}
						</h3>
						<p class="font-serif text-sm text-fg-muted italic break-words">
							{data.userCompany.sector ?? "Objects not yet filed"} · Est. {formatDate(data.userCompany.foundedAt)}
						</p>
						<div class="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-[11px] text-fg-soft">
							<span class="flex items-center gap-1">
								<FluentFactory20Filled class="size-3.5 text-politics" />
								{data.userCompany.factoryCount}
								{data.userCompany.factoryCount === 1 ? "factory" : "factories"}
							</span>
							<span class="flex items-center gap-1">
								<FluentPeople20Filled class="size-3.5 text-friendly" />
								{data.userCompany.workerCount}
								{data.userCompany.workerCount === 1 ? "worker" : "workers"}
							</span>
							{#if data.userCompany.states.length}
								<span class="flex min-w-0 items-center gap-1">
									<FluentLocation20Filled class="size-3.5 shrink-0 text-fg-muted" />
									<span class="min-w-0 break-words">{data.userCompany.states.map((s) => s.name).join(", ")}</span>
								</span>
							{/if}
						</div>
					</div>
					<div class="flex shrink-0 flex-col items-end gap-1.5">
						<Badge
							tone={data.userCompany.isListed ? "green" : data.userCompany.isPublic ? "amber" : "neutral"}
							size="xs"
						>
							{data.userCompany.isListed ? "Listed" : data.userCompany.isPublic ? "IPO filed" : "Private"}
						</Badge>
						<div class="text-right font-mono">
							{#if data.userCompany.sharePrice !== null}
								<p class="text-sm font-bold text-primary-fg">${money(data.userCompany.sharePrice)}</p>
								<p class="text-[9px] uppercase tracking-wide text-fg-muted">per share</p>
								{#if data.userCompany.marketCap !== null}
									<p class="mt-1 text-[10px] text-positive-fg">cap ${money(data.userCompany.marketCap)}</p>
								{/if}
							{:else}
								<p class="text-[9px] uppercase tracking-wide text-fg-muted">No shares issued</p>
							{/if}
						</div>
					</div>
				</div>
				<p class="mt-2 text-right text-[10px] font-semibold uppercase tracking-wide text-primary-fg">
					Open the register →
				</p>
			</a>
		{/if}

		<!-- Ruled register entries -->
		{#if filteredCompanies.length > 0}
			<ol class="divide-y divide-line/10">
				{#each filteredCompanies as company (company.id)}
					<li
						class="group relative grid gap-x-4 gap-y-1 px-4 py-3 transition-colors hover:bg-surface-3/40 sm:grid-cols-[6.5rem_minmax(0,1fr)_8.5rem_8rem]"
					>
						<!-- Filing column -->
						<div class="font-mono text-[10px] leading-tight text-fg-muted">
							<p class="font-bold text-fg-soft">{entryNo(company.id)}</p>
							<p class="mt-0.5">Filed {formatDate(company.foundedAt)}</p>
						</div>

						<!-- Entry body -->
						<div class="min-w-0">
							<h3 class="font-serif text-base leading-tight font-bold text-fg">
								<a
									href="/company/{company.id}"
									class="block break-words transition-colors after:absolute after:inset-0 group-hover:text-primary-hover"
								>
									{company.name}
								</a>
							</h3>
							<p class="mt-0.5 font-serif text-sm text-fg-muted italic break-words">
								{company.sector ?? "Objects not yet filed"}
							</p>
							<div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-fg-faint">
								<UserLink
									class="relative z-10"
									id={company.ownerId}
									name={company.ownerName}
									avatar={company.ownerAvatar}
									party={{ abbreviation: company.ownerPartyAbbreviation, color: company.ownerPartyColor }}
									size="xs"
								/>
								{#if company.states.length}
									<span class="inline-flex min-w-0 items-center gap-1">
										<FluentLocation20Filled class="size-3 shrink-0" />
										<span class="min-w-0 break-words">{company.states.map((s) => s.name).join(", ")}</span>
									</span>
								{/if}
							</div>
						</div>

						<!-- Capital column -->
						<div class="font-mono sm:text-right">
							<p class="text-[9px] uppercase tracking-wide text-fg-faint">Capital</p>
							{#if company.sharePrice !== null}
								<p class="text-sm font-bold text-primary-fg">${money(company.sharePrice)}</p>
								<p class="text-[9px] text-fg-muted">per share</p>
								{#if company.marketCap !== null}
									<p class="text-[9px] text-positive-fg">cap ${money(company.marketCap)}</p>
								{/if}
							{:else}
								<p class="text-xs text-fg-muted">Unissued</p>
							{/if}
						</div>

						<!-- Works and status -->
						<div class="flex flex-wrap items-center gap-2 sm:justify-end">
							<span class="inline-flex items-center gap-1 font-mono text-[10px] text-fg-soft" title="Factories">
								<FluentFactory20Filled class="size-3.5 text-politics" />{company.factoryCount}
							</span>
							<span class="inline-flex items-center gap-1 font-mono text-[10px] text-fg-soft" title="Workers">
								<FluentPeople20Filled class="size-3.5 text-friendly" />{company.workerCount}
							</span>
							<Badge tone={company.isListed ? "green" : company.isPublic ? "amber" : "neutral"} size="xs">
								{company.isListed ? "Listed" : company.isPublic ? "IPO" : "Private"}
							</Badge>
						</div>
					</li>
				{/each}
			</ol>
			<div
				class="flex items-center justify-between border-t border-line/15 bg-surface-0/30 px-4 py-2 font-mono text-[9px] uppercase tracking-[0.16em] text-fg-faint"
			>
				<span>{filteredCompanies.length} of {data.companies.length} entries shown</span>
				<span>Extract ends</span>
			</div>
		{:else}
			<div class="p-4">
				<EmptyState
					icon={filtering ? FluentSearch20Filled : FluentBuilding20Filled}
					title={filtering ? "No matching entries" : "The register is empty"}
					subtitle={filtering
						? "Try a different name, state, sector or letter."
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
			</div>
		{/if}
	</section>
</PageContainer>
