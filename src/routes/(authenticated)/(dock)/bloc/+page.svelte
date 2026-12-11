<!-- src/routes/(authenticated)/(dock)/bloc/+page.svelte -->
<script lang="ts">
	import { untrack } from "svelte";
	import { goto } from "$app/navigation";
	import { enhance } from "$app/forms";
	import FluentSearch20Filled from "~icons/fluent/search-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import FluentBuildingGovernment20Filled from "~icons/fluent/building-government-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentLocation20Filled from "~icons/fluent/location-20-filled";
	import FluentTrophy20Filled from "~icons/fluent/trophy-20-filled";
	import FluentArrowRight20Filled from "~icons/fluent/arrow-right-20-filled";
	import FluentAdd20Filled from "~icons/fluent/add-20-filled";
	import FluentCheckmarkCircle20Filled from "~icons/fluent/checkmark-circle-20-filled";
	import FluentGlobe20Filled from "~icons/fluent/globe-20-filled";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import Button from "#lib/component/ui/Button.svelte";
	import Badge from "#lib/component/ui/Badge.svelte";
	import Logo from "#lib/component/Logo.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import FormError from "#lib/component/FormError.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { formatDate, getDurationText } from "#lib/utils/formatting.js";

	const { data, form } = $props();

	let searchInput = $state(untrack(() => data.search || ""));
	let sortBy = $state(untrack(() => data.sortBy || "members"));

	const sortOptions = [
		{ value: "members", label: "Member States" },
		{ value: "population", label: "Total Population" },
		{ value: "name", label: "Name" }
	];

	// Your own alliance leads the directory; the server's order is kept for the rest
	// (Array.sort is stable).
	const orderedBlocs = $derived([...data.blocs].sort((a, b) => Number(b.isUserMember) - Number(a.isUserMember)));
	const yourBloc = $derived(data.blocs.find((b) => b.isUserMember) ?? null);

	const summary = $derived.by(() => {
		const largest = [...data.blocs].sort((a, b) => b.memberCount - a.memberCount)[0] ?? null;
		return {
			blocs: data.blocs.length,
			memberStates: data.blocs.reduce((n, b) => n + b.memberCount, 0),
			citizens: data.blocs.reduce((n, b) => n + b.totalPopulation, 0),
			regions: data.blocs.reduce((n, b) => n + b.regionCount, 0),
			largestName: largest?.name ?? null,
			largestMembers: largest?.memberCount ?? 0
		};
	});

	let debounceTimer: ReturnType<typeof setTimeout>;

	function applyFilters() {
		const params = new URLSearchParams();
		if (searchInput) params.set("search", searchInput.trim());
		if (sortBy) params.set("sort", sortBy);
		goto(`?${params.toString()}`, { reset: false });
	}

	function handleSearchInput() {
		clearTimeout(debounceTimer);
		debounceTimer = setTimeout(applyFilters, 300);
	}

	function handleKeyPress(e: KeyboardEvent) {
		if (e.key === "Enter") {
			clearTimeout(debounceTimer);
			applyFilters();
		}
	}

	function clearSearch() {
		searchInput = "";
		clearTimeout(debounceTimer);
		applyFilters();
	}

	function formatPopulation(n: number) {
		if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
		if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
		return String(n);
	}
</script>

<svelte:head>
	<title>Political Blocs</title>
	<meta name="description" content="Browse every political-military alliance in PsyOps." />
</svelte:head>

<PageContainer maxWidth="6xl">
	<FormError message={form?.error} />
	<!-- Header -->
	<PageHeader
		documentTitle={false}
		title="Political Blocs"
		subtitle="{data.blocs.length} {data.blocs.length === 1 ? 'alliance' : 'alliances'} in force"
	>
		{#snippet actions()}
			{#if data.canCreateBloc}
				<Button href="/bloc/create" icon={FluentAdd20Filled}>Found a bloc</Button>
			{/if}
		{/snippet}
	</PageHeader>

	<!-- What the directory adds up to -->
	<dl class="grid grid-cols-2 gap-2 sm:grid-cols-4">
		<div class="panel-muted rounded-sm p-3">
			<dt class="flex items-center gap-1.5 text-[10px] tracking-wide text-fg-muted uppercase">
				<FluentFlag20Filled class="size-3.5 text-primary-fg" /> Alliances
			</dt>
			<dd class="mt-1 font-mono text-xl font-bold text-fg">{summary.blocs.toLocaleString()}</dd>
		</div>
		<div class="panel-muted rounded-sm p-3">
			<dt class="flex items-center gap-1.5 text-[10px] tracking-wide text-fg-muted uppercase">
				<FluentBuildingGovernment20Filled class="size-3.5 text-friendly" /> Member states
			</dt>
			<dd class="mt-1 font-mono text-xl font-bold text-fg">{summary.memberStates.toLocaleString()}</dd>
		</div>
		<div class="panel-muted rounded-sm p-3">
			<dt class="flex items-center gap-1.5 text-[10px] tracking-wide text-fg-muted uppercase">
				<FluentPeople20Filled class="size-3.5 text-primary-fg" /> Citizens
			</dt>
			<dd class="mt-1 font-mono text-xl font-bold text-fg">{formatPopulation(summary.citizens)}</dd>
			<dd class="text-[11px] text-fg-faint">{summary.regions.toLocaleString()} regions</dd>
		</div>
		<div class="panel-muted min-w-0 rounded-sm p-3">
			<dt class="flex items-center gap-1.5 text-[10px] tracking-wide text-fg-muted uppercase">
				<FluentTrophy20Filled class="size-3.5 text-primary-fg" /> Largest
			</dt>
			{#if summary.largestName}
				<dd class="mt-1 truncate font-serif text-base font-bold text-fg">{summary.largestName}</dd>
				<dd class="text-[11px] text-fg-faint">{summary.largestMembers} states</dd>
			{:else}
				<dd class="mt-1 font-mono text-xl font-bold text-fg">—</dd>
			{/if}
		</div>
	</dl>

	<!-- Your alliance, pinned above the filters -->
	{#if yourBloc}
		<a
			href="/bloc/{yourBloc.id}"
			class="panel-interactive flex items-center gap-3 rounded-sm p-3 sm:p-4"
			style="border-left: 3px solid {yourBloc.color};"
		>
			<div
				class="grid size-10 shrink-0 place-items-center rounded-full border"
				style="border-color: {yourBloc.color}80; background-color: {yourBloc.color}26;"
			>
				<FluentFlag20Filled class="size-5" style="color: {yourBloc.color}" />
			</div>
			<div class="min-w-0 flex-1">
				<p class="text-[10px] tracking-[0.2em] text-fg-muted uppercase">Your alliance</p>
				<p class="truncate font-serif text-lg font-bold text-fg">{yourBloc.name}</p>
				<p class="text-xs text-fg-muted">
					{data.userPresidency?.stateName} is a signatory · {yourBloc.memberCount}
					{yourBloc.memberCount === 1 ? "state" : "states"}
				</p>
			</div>
			<FluentArrowRight20Filled class="size-5 shrink-0 text-fg-muted" />
		</a>
	{/if}

	<!-- Filters -->
	<div class="flex flex-col gap-3 sm:flex-row">
		<!-- Search -->
		<div class="relative flex-1">
			<FluentSearch20Filled class="absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-fg-muted" />
			<input
				type="text"
				bind:value={searchInput}
				oninput={handleSearchInput}
				onkeypress={handleKeyPress}
				placeholder="Search blocs by name or charter..."
				aria-label="Search blocs"
				class="field-control w-full rounded-sm py-2.5 pr-4 pl-11"
			/>
			{#if searchInput}
				<button
					type="button"
					onclick={clearSearch}
					aria-label="Clear search"
					class="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-sm p-1 text-fg-muted transition-colors hover:bg-primary/10 hover:text-fg"
				>
					<FluentDismiss20Filled class="size-4" />
				</button>
			{/if}
		</div>

		<!-- Sort -->
		<select
			bind:value={sortBy}
			onchange={applyFilters}
			aria-label="Sort blocs"
			class="field-control rounded-sm px-4 py-2.5 sm:w-auto"
		>
			{#each sortOptions as option}
				<option value={option.value}>Sort: {option.label}</option>
			{/each}
		</select>
	</div>

	<!-- Active search indicator -->
	{#if data.search}
		<div class="flex items-center gap-2 text-sm text-fg-muted">
			<span>
				{data.blocs.length}
				{data.blocs.length === 1 ? "result" : "results"} for
				<span class="font-semibold text-fg">"{data.search}"</span>
			</span>
			<Button variant="ghost" size="xs" icon={FluentDismiss20Filled} onclick={clearSearch}>Clear</Button>
		</div>
	{/if}

	<!-- Blocs -->
	{#if orderedBlocs.length > 0}
		<div class="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
			{#each orderedBlocs as bloc (bloc.id)}
				<article
					class="panel-interactive flex flex-col overflow-hidden rounded-sm {bloc.isUserMember
						? 'border-positive/40'
						: ''}"
				>
					<div class="h-1.5 shrink-0" style:background-color={bloc.color}></div>
					<a href="/bloc/{bloc.id}" class="group flex-1 space-y-3 p-4">
						<div class="flex items-center gap-3">
							<div
								class="grid size-12 shrink-0 place-items-center rounded-full border-2"
								style="border-color: {bloc.color}; background-color: {bloc.color}26;"
							>
								<FluentFlag20Filled class="size-6" style="color: {bloc.color}" />
							</div>
							<div class="min-w-0 flex-1">
								<h2
									class="truncate font-serif text-lg leading-tight font-bold text-fg transition-colors group-hover:text-primary-hover"
								>
									{bloc.name}
								</h2>
								<p class="text-[10px] tracking-[0.2em] text-fg-muted uppercase">
									Founded {formatDate(bloc.createdAt)}
								</p>
							</div>
							{#if bloc.isUserMember}
								<Badge tone="green" icon={FluentCheckmarkCircle20Filled}>Yours</Badge>
							{:else if bloc.isPendingApplication}
								<Badge tone="amber" icon={FluentFlag20Filled}>Applied</Badge>
							{/if}
						</div>

						{#if bloc.description}
							<p class="line-clamp-2 font-serif text-sm italic text-fg-soft">{bloc.description}</p>
						{/if}

						<!-- Member flags -->
						{#if bloc.members.length}
							<div class="flex items-center">
								<div class="flex -space-x-1.5">
									{#each bloc.members.slice(0, 8) as m (m.id)}
										<Logo
											src={m.logo}
											alt={m.name}
											class="size-7 rounded-sm"
											placeholderIcon={FluentBuildingGovernment20Filled}
										/>
									{/each}
								</div>
								{#if bloc.members.length > 8}
									<span class="ml-2 text-xs text-fg-muted">+{bloc.members.length - 8}</span>
								{/if}
							</div>
						{/if}

						<p class="flex flex-wrap gap-x-3 gap-y-1 text-xs text-fg-muted">
							<span class="flex items-center gap-1">
								<FluentBuildingGovernment20Filled class="size-3.5 text-friendly" />
								<span class="font-bold text-fg">{bloc.memberCount}</span>
								{bloc.memberCount === 1 ? "state" : "states"}
							</span>
							<span class="flex items-center gap-1">
								<FluentLocation20Filled class="size-3.5 text-primary-fg" />
								<span class="font-bold text-fg">{bloc.regionCount}</span> regions
							</span>
							<span class="flex items-center gap-1">
								<FluentPeople20Filled class="size-3.5 text-primary-fg" />
								<span class="font-bold text-fg">{formatPopulation(bloc.totalPopulation)}</span> citizens
							</span>
						</p>
					</a>

					{#if bloc.leader || bloc.isPendingApplication || (data.userPresidency && !data.userPresidency.blocId && !data.pendingApplicationBlocId)}
						<div class="flex items-center justify-between gap-2 border-t border-line/10 px-4 py-2.5">
							{#if bloc.leader}
								<UserLink
									size="sm"
									id={bloc.leader.id}
									name={bloc.leader.name}
									avatar={bloc.leader.avatar}
									subtitle="Bloc leader"
								/>
							{:else}
								<span class="text-xs text-fg-muted">No leader elected · {getDurationText(bloc.createdAt)} old</span>
							{/if}

							{#if bloc.isPendingApplication}
								<Badge tone="amber" icon={FluentFlag20Filled}>Applied</Badge>
							{:else if data.userPresidency && !data.userPresidency.blocId && !data.pendingApplicationBlocId}
								<form method="POST" action="?/apply" use:enhance>
									<input type="hidden" name="blocId" value={bloc.id} />
									<Button type="submit" variant="soft-amber" size="xs" icon={FluentFlag20Filled}>Apply</Button>
								</form>
							{/if}
						</div>
					{/if}
				</article>
			{/each}
		</div>
	{:else}
		<EmptyState icon={FluentGlobe20Filled} title={data.search ? `No blocs match "${data.search}"` : "No blocs yet"}>
			{#snippet actions()}
				{#if data.search}
					<Button variant="secondary" size="sm" onclick={clearSearch}>Clear search</Button>
				{:else if data.canCreateBloc}
					<Button href="/bloc/create" size="sm" icon={FluentAdd20Filled}>Found the first bloc</Button>
				{/if}
			{/snippet}
		</EmptyState>
	{/if}
</PageContainer>
