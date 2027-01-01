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
	import FluentTrophy20Filled from "~icons/fluent/trophy-20-filled";
	import FluentArrowRight20Filled from "~icons/fluent/arrow-right-20-filled";
	import FluentAdd20Filled from "~icons/fluent/add-20-filled";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import Button from "#lib/component/ui/Button.svelte";
	import Logo from "#lib/component/Logo.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import FormError from "#lib/component/FormError.svelte";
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
	const orderedBlocs = $derived(data.blocs.toSorted((a, b) => Number(b.isUserMember) - Number(a.isUserMember)));
	const yourBloc = $derived(data.blocs.find((b) => b.isUserMember) ?? null);

	const summary = $derived.by(() => {
		const largest = data.blocs.toSorted((a, b) => b.memberCount - a.memberCount)[0] ?? null;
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
	<title>Political Blocs · PsyOps</title>
	<meta name="description" content="Browse every political-military alliance in PsyOps." />
</svelte:head>

<PageContainer maxWidth="6xl">
	<!-- Header -->
	<PageHeader
		documentTitle={false}
		title="Political Blocs"
		icon={FluentFlag20Filled}
		subtitle="{data.blocs.length} {data.blocs.length === 1 ? 'alliance' : 'alliances'} in force"
	>
		{#snippet actions()}
			{#if data.canCreateBloc}
				<Button href="/bloc/create" icon={FluentAdd20Filled}>Found a bloc</Button>
			{/if}
		{/snippet}
	</PageHeader>
	<FormError message={form?.error} class="" />

	<!-- What the register adds up to -->
	<div class="paper rounded-sm px-4 py-3 sm:px-5">
		<dl
			class="grid grid-cols-2 gap-x-6 gap-y-1 font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted sm:grid-cols-4"
		>
			<div class="flex items-baseline gap-1.5">
				<dt class="flex items-center gap-1"><FluentFlag20Filled class="size-3" />Alliances</dt>
				<span class="min-w-4 flex-1 border-b border-dotted border-line/35"></span>
				<dd class="data text-fg">{summary.blocs.toLocaleString()}</dd>
			</div>
			<div class="flex items-baseline gap-1.5">
				<dt class="flex items-center gap-1"><FluentBuildingGovernment20Filled class="size-3" />States</dt>
				<span class="min-w-4 flex-1 border-b border-dotted border-line/35"></span>
				<dd class="data text-fg">{summary.memberStates.toLocaleString()}</dd>
			</div>
			<div class="flex items-baseline gap-1.5">
				<dt class="flex items-center gap-1"><FluentPeople20Filled class="size-3" />Citizens</dt>
				<span class="min-w-4 flex-1 border-b border-dotted border-line/35"></span>
				<dd class="data text-fg">{formatPopulation(summary.citizens)}</dd>
			</div>
			<div class="flex min-w-0 items-baseline gap-1.5">
				<dt class="flex items-center gap-1"><FluentTrophy20Filled class="size-3" />Largest</dt>
				<span class="min-w-4 flex-1 border-b border-dotted border-line/35"></span>
				<dd class="truncate text-fg">{summary.largestName ?? "—"}</dd>
			</div>
		</dl>
	</div>

	<!-- Your alliance, pinned above the register -->
	{#if yourBloc}
		<a
			href="/bloc/{yourBloc.id}"
			class="paper group relative flex items-center gap-3 overflow-hidden rounded-sm px-4 py-3"
		>
			<span
				class="relative grid size-11 shrink-0 place-items-center rounded-full border-2"
				style="border-color: {yourBloc.color};"
			>
				<span class="absolute inset-1 rounded-full border" style="border-color: {yourBloc.color}55;"></span>
				<FluentFlag20Filled class="size-5" style="color: {yourBloc.color}" />
			</span>
			<div class="min-w-0 flex-1">
				<p class="font-mono text-[9px] uppercase tracking-[0.2em] text-fg-muted">Your alliance</p>
				<p class="truncate font-serif text-lg font-bold text-fg group-hover:underline">{yourBloc.name}</p>
				<p class="text-xs text-fg-muted">
					{data.userPresidency?.stateName} is a signatory · {yourBloc.memberCount}
					{yourBloc.memberCount === 1 ? "state" : "states"}
				</p>
			</div>
			<span class="stamp mr-6 hidden sm:inline-block" style="--stamp-tilt: 5deg">Yours</span>
			<FluentArrowRight20Filled class="size-5 shrink-0 text-fg-muted" />
		</a>
	{/if}

	<!-- Filters -->
	<div class="panel flex flex-col gap-3 rounded-sm p-3 sm:flex-row sm:items-center sm:p-4">
		<!-- Search -->
		<div class="relative min-w-0 flex-1">
			<FluentSearch20Filled
				class="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-fg-muted"
			/>
			<input
				type="text"
				bind:value={searchInput}
				oninput={handleSearchInput}
				onkeydown={handleKeyPress}
				placeholder="Search blocs by name or charter..."
				aria-label="Search blocs"
				class="field-control w-full rounded-sm py-2.5 pr-10 pl-11"
			/>
			{#if searchInput}
				<button
					type="button"
					onclick={clearSearch}
					aria-label="Clear search"
					title="Clear search"
					class="tap-target absolute top-1/2 right-2.5 -translate-y-1/2 rounded-sm p-1 text-fg-muted transition-colors hover:bg-primary/10 hover:text-fg"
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
			{#each sortOptions as option (option.value)}
				<option value={option.value}>Sort: {option.label}</option>
			{/each}
		</select>
	</div>

	<!-- Active search indicator -->
	{#if data.search}
		<div class="flex flex-wrap items-center gap-2 text-sm text-fg-muted">
			<span>
				{data.blocs.length}
				{data.blocs.length === 1 ? "result" : "results"} for
				<span class="font-semibold text-fg">"{data.search}"</span>
			</span>
			<Button variant="ghost" size="xs" icon={FluentDismiss20Filled} onclick={clearSearch}>Clear</Button>
		</div>
	{/if}

	<!-- The register -->
	{#if orderedBlocs.length > 0}
		<div class="paper rounded-sm px-4 py-4 sm:px-6 sm:py-5">
			<div class="flex flex-wrap items-baseline justify-between gap-2 border-b-[3px] border-double border-line/50 pb-2">
				<p class="font-serif text-sm font-bold uppercase tracking-[0.22em]">Register of Alliances</p>
				<p class="font-mono text-[9px] uppercase tracking-[0.16em] text-fg-muted">
					{orderedBlocs.length} instrument{orderedBlocs.length === 1 ? "" : "s"} on file
				</p>
			</div>

			{#each orderedBlocs as bloc, i (bloc.id)}
				<article class="border-b border-line/25 py-4 last:border-0 last:pb-0">
					<div class="flex items-start gap-3 sm:gap-4">
						<!-- Roundel emblem -->
						<a href="/bloc/{bloc.id}" class="shrink-0" aria-label={bloc.name}>
							<span
								class="relative grid size-12 place-items-center rounded-full border-2 sm:size-14"
								style="border-color: {bloc.color};"
							>
								<span class="absolute inset-1 rounded-full border" style="border-color: {bloc.color}55;"></span>
								<FluentFlag20Filled class="size-6" style="color: {bloc.color}" />
							</span>
						</a>

						<div class="min-w-0 flex-1">
							<div class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
								<span class="font-mono text-[9px] uppercase tracking-[0.14em] text-fg-faint">
									No. {String(i + 1).padStart(2, "0")}
								</span>
								<h2 class="break-words font-serif text-xl leading-tight font-bold tracking-wide text-fg uppercase">
									<a href="/bloc/{bloc.id}" class="hover:underline">{bloc.name}</a>
								</h2>
								{#if bloc.isUserMember}
									<span
										class="stamp px-1.5! py-0! text-[9px]"
										style="--stamp-tilt: 4deg; --color-stamp: var(--color-positive-deep)"
									>
										Yours
									</span>
								{:else if bloc.isPendingApplication}
									<span class="stamp px-1.5! py-0! text-[9px]" style="--stamp-tilt: -4deg">Applied</span>
								{/if}
							</div>
							<p class="font-mono text-[9px] uppercase tracking-[0.16em] text-fg-muted">
								Founded {formatDate(bloc.createdAt)} · {getDurationText(bloc.createdAt)} old
							</p>

							{#if bloc.description}
								<p class="mt-1.5 line-clamp-2 font-serif text-sm italic leading-relaxed text-fg-soft">
									{bloc.description}
								</p>
							{/if}

							<dl
								class="mt-2 grid gap-x-8 gap-y-1 font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted sm:grid-cols-2"
							>
								<div class="flex items-baseline gap-1.5">
									<dt>Member states</dt>
									<span class="min-w-4 flex-1 border-b border-dotted border-line/35"></span>
									<dd class="data text-fg">{bloc.memberCount}</dd>
								</div>
								<div class="flex items-baseline gap-1.5">
									<dt>Regions</dt>
									<span class="min-w-4 flex-1 border-b border-dotted border-line/35"></span>
									<dd class="data text-fg">{bloc.regionCount}</dd>
								</div>
								<div class="flex items-baseline gap-1.5">
									<dt>Citizens</dt>
									<span class="min-w-4 flex-1 border-b border-dotted border-line/35"></span>
									<dd class="data text-fg">{formatPopulation(bloc.totalPopulation)}</dd>
								</div>
								<div class="flex min-w-0 items-center gap-1.5">
									<dt>Leader</dt>
									<span class="min-w-4 flex-1 border-b border-dotted border-line/35"></span>
									<dd class="min-w-0">
										{#if bloc.leader}
											<UserLink size="xs" id={bloc.leader.id} name={bloc.leader.name} avatar={bloc.leader.avatar} />
										{:else}
											<span class="text-fg-muted normal-case">none elected</span>
										{/if}
									</dd>
								</div>
							</dl>

							{#if bloc.members.length}
								<div class="mt-2 flex items-center">
									<div class="flex -space-x-1.5">
										{#each bloc.members.slice(0, 10) as m (m.id)}
											<Logo
												src={m.logo}
												alt={m.name}
												class="size-6 rounded-full border border-line/30"
												placeholderIcon={FluentBuildingGovernment20Filled}
											/>
										{/each}
									</div>
									{#if bloc.members.length > 10}
										<span class="ml-2 font-mono text-[10px] text-fg-muted">+{bloc.members.length - 10}</span>
									{/if}
								</div>
							{/if}
						</div>
					</div>

					{#if data.userPresidency && !data.userPresidency.blocId && !data.pendingApplicationBlocId}
						<div class="mt-2 flex justify-end">
							<form method="POST" action="?/apply" use:enhance>
								<input type="hidden" name="blocId" value={bloc.id} />
								<Button type="submit" variant="secondary" size="xs" icon={FluentFlag20Filled}>Apply</Button>
							</form>
						</div>
					{/if}
				</article>
			{/each}

			<p
				class="mt-4 border-t border-line/25 pt-2 text-center font-mono text-[9px] uppercase tracking-[0.22em] text-fg-faint"
			>
				Office of the Registrar · PsyOps alliance register
			</p>
		</div>
	{:else}
		<div class="paper rounded-sm px-6 py-10 text-center">
			<p class="font-serif text-lg italic text-fg-muted">
				{data.search ? `No alliances match "${data.search}".` : "No alliances on file yet."}
			</p>
			<div class="mt-4 flex justify-center gap-2">
				{#if data.search}
					<Button variant="secondary" size="sm" onclick={clearSearch}>Clear search</Button>
				{:else if data.canCreateBloc}
					<Button href="/bloc/create" size="sm" icon={FluentAdd20Filled}>Found the first bloc</Button>
				{/if}
			</div>
		</div>
	{/if}
</PageContainer>
