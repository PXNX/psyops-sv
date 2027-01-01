<!-- src/routes/(authenticated)/(dock)/state/+page.svelte -->
<script lang="ts">
	import { untrack } from "svelte";
	import { goto } from "$app/navigation";
	import FluentSearch20Filled from "~icons/fluent/search-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentStar20Filled from "~icons/fluent/star-20-filled";
	import FluentMap20Filled from "~icons/fluent/map-20-filled";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import FluentBuildingBank20Filled from "~icons/fluent/building-bank-20-filled";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import Button from "#lib/component/ui/Button.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import { countUp } from "#lib/utils/count-up.js";

	const { data } = $props();

	let searchInput = $state(untrack(() => data.search || ""));
	let sortBy = $state(untrack(() => data.sortBy || "rating"));

	const sortOptions = [
		{ value: "rating", label: "Rating" },
		{ value: "population", label: "Population" }
	];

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

	// The almanac is set by bloc: one register section per alliance, the
	// unaffiliated states in their own section at the end.
	const blocGroups = $derived.by(() => {
		type Entry = (typeof data.regions)[number];
		const groups = new Map<string, { key: string; name: string; color: string | null; states: Entry[] }>();
		for (const s of data.regions) {
			const key = s.bloc ? `bloc-${s.bloc.id}` : "independent";
			const group = groups.get(key) ?? {
				key,
				name: s.bloc?.name ?? "Unaffiliated",
				color: s.bloc?.color ?? null,
				states: [] as Entry[]
			};
			group.states.push(s);
			groups.set(key, group);
		}
		return [...groups.values()].sort((a, b) =>
			a.key === "independent" ? 1 : b.key === "independent" ? -1 : b.states.length - a.states.length
		);
	});
</script>

<svelte:head>
	<title>States · PsyOps</title>
	<meta name="description" content="Browse every state in PsyOps." />
</svelte:head>

<PageContainer maxWidth="6xl">
	<!-- Header -->
	<PageHeader
		documentTitle={false}
		title="States"
		icon={FluentFlag20Filled}
		subtitle="{data.regions.length} {data.regions.length === 1 ? 'state' : 'states'}"
	>
		{#snippet actions()}
			<Button variant="secondary" href="/fallen" icon={FluentBuildingBank20Filled}>Fallen States</Button>
		{/snippet}
	</PageHeader>

	<!-- Filters -->
	<div class="panel flex animate-rise-in flex-col gap-3 rounded-sm p-3 sm:flex-row sm:items-center sm:p-4">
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
				placeholder="Search states by name..."
				aria-label="Search states"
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
			aria-label="Sort states"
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
				{data.regions.length}
				{data.regions.length === 1 ? "result" : "results"} for
				<span class="font-semibold text-fg">"{data.search}"</span>
			</span>
			<Button variant="ghost" size="xs" icon={FluentDismiss20Filled} onclick={clearSearch}>Clear</Button>
		</div>
	{/if}

	<!-- Almanac register -->
	{#if data.regions.length > 0}
		<div class="paper rounded-sm px-4 py-4 sm:px-6 sm:py-5">
			<div class="flex flex-wrap items-baseline justify-between gap-2 border-b-[3px] border-double border-line/50 pb-2">
				<p class="font-serif text-sm font-bold uppercase tracking-[0.22em]">Roll of States</p>
				<p class="font-mono text-[9px] uppercase tracking-[0.16em] text-fg-muted">
					{data.regions.length} entries · {blocGroups.length} sections{data.search ? ` · filter "${data.search}"` : ""}
				</p>
			</div>

			{#each blocGroups as group, g (group.key)}
				<div class="mt-4 first:mt-2">
					<!-- Ribbon divider -->
					<div class="flex items-center gap-2 border-b border-line/25 pb-1">
						<span class="h-3 w-1.5 shrink-0" style:background-color={group.color ?? "var(--color-ink)"}></span>
						<h2 class="font-serif text-xs font-bold uppercase tracking-[0.22em] text-fg">{group.name}</h2>
						<span class="font-mono text-[9px] text-fg-muted">{group.states.length}</span>
						<span class="flex-1"></span>
						<span class="font-mono text-[9px] uppercase tracking-[0.16em] text-fg-faint">
							Section {String(g + 1).padStart(2, "0")}
						</span>
					</div>

					<ol class="divide-y divide-line/15">
						{#each group.states as state (state.id)}
							{const home = $derived(data.userRegionIds.includes(state.id))}
							<li class="py-3">
								<a href="/state/{state.id}" class="group flex items-start gap-3">
									<!-- Crest medallion -->
									<span
										class="grid size-12 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-double p-0.5 sm:size-14"
										style="border-color: {state.stateColor || 'var(--color-line)'}99;"
									>
										{#if state.logo}
											<img
												loading="lazy"
												decoding="async"
												src={state.logo}
												alt=""
												class="size-full rounded-full object-cover"
											/>
										{:else}
											<span
												class="grid size-full place-items-center rounded-full"
												style="background-color: {state.stateColor || 'var(--color-surface-4)'}33;"
											>
												<FluentFlag20Filled class="size-6 text-fg-muted" />
											</span>
										{/if}
									</span>

									<div class="min-w-0 flex-1">
										<div class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
											<span class="font-mono text-[9px] uppercase tracking-[0.14em] text-fg-faint">
												No. {String(state.id).padStart(3, "0")}
											</span>
											<h3
												class="break-words font-serif text-lg leading-tight font-bold text-fg group-hover:underline sm:text-xl"
											>
												{state.name}
											</h3>
											{#if home}
												<span class="stamp shrink-0 px-1.5! py-0! text-[9px]!" style="--stamp-tilt: 4deg">Home</span>
											{/if}
										</div>

										<!-- Dotted-leader fields -->
										<dl
											class="mt-1.5 grid gap-x-8 gap-y-1 font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted sm:grid-cols-2"
										>
											<div class="flex items-baseline gap-1.5">
												<dt class="flex items-center gap-1"><FluentPeople20Filled class="size-3" />Population</dt>
												<span class="min-w-4 flex-1 border-b border-dotted border-line/35"></span>
												<dd class="data text-fg">
													<span
														use:countUp={{ value: state.population, format: (n) => Math.round(n).toLocaleString() }}
													>
														{state.population.toLocaleString()}
													</span>
												</dd>
											</div>
											<div class="flex items-baseline gap-1.5">
												<dt class="flex items-center gap-1"><FluentMap20Filled class="size-3" />Regions</dt>
												<span class="min-w-4 flex-1 border-b border-dotted border-line/35"></span>
												<dd class="data text-fg">
													<span
														use:countUp={{ value: state.regionCount, format: (n) => Math.round(n).toLocaleString() }}
													>
														{state.regionCount}
													</span>
												</dd>
											</div>
											<div class="flex items-baseline gap-1.5">
												<dt class="flex items-center gap-1"><FluentStar20Filled class="size-3" />Rating</dt>
												<span class="min-w-4 flex-1 border-b border-dotted border-line/35"></span>
												<dd class="data text-fg">
													<span
														use:countUp={{ value: state.rating || 0, format: (n) => Math.round(n).toLocaleString() }}
													>
														{state.rating || 0}
													</span>
												</dd>
											</div>
											{#if state.bloc}
												<div class="flex items-baseline gap-1.5">
													<dt class="flex items-center gap-1"><FluentFlag20Filled class="size-3" />Alliance</dt>
													<span class="min-w-4 flex-1 border-b border-dotted border-line/35"></span>
													<dd class="truncate text-fg">{state.bloc.name}</dd>
												</div>
											{/if}
										</dl>
									</div>
								</a>

								{#if state.president}
									<div class="mt-1.5 flex items-center gap-2 pl-[3.75rem] text-[11px] text-fg-muted sm:pl-[4.25rem]">
										<span class="font-mono text-[9px] uppercase tracking-[0.14em]">Head of state</span>
										<span class="w-6 border-b border-dotted border-line/40"></span>
										<UserLink
											size="xs"
											id={state.president.id}
											name={state.president.name}
											avatar={state.president.avatar}
										/>
									</div>
								{/if}
							</li>
						{/each}
					</ol>
				</div>
			{/each}

			<p
				class="mt-4 border-t border-line/25 pt-2 text-center font-mono text-[9px] uppercase tracking-[0.22em] text-fg-faint"
			>
				Office of the Registrar · PsyOps almanac
			</p>
		</div>
	{:else}
		<div class="paper rounded-sm px-6 py-10 text-center">
			<p class="font-serif text-lg italic text-fg-muted">
				{data.search ? `No entries match "${data.search}".` : "The register has no entries yet."}
			</p>
			{#if data.search}
				<Button variant="secondary" size="sm" class="mt-4" onclick={clearSearch}>Clear search</Button>
			{/if}
		</div>
	{/if}
</PageContainer>
