<!-- src/routes/(authenticated)/(dock)/glossary/+page.svelte -->
<!-- The in-game glossary: clientside search, area filter chips and an
     alphabetical list. Every entry has a stable #anchor so other pages can
     deep-link to it later. -->
<script lang="ts">
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import Badge from "#lib/component/ui/Badge.svelte";
	import Button from "#lib/component/ui/Button.svelte";
	import WordDrill from "./WordDrill.svelte";
	import FluentPlay20Filled from "~icons/fluent/play-20-filled";
	import FluentSearch20Filled from "~icons/fluent/search-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import FluentLink20Filled from "~icons/fluent/link-20-filled";
	import FluentArrowUpRight20Filled from "~icons/fluent/arrow-up-right-20-filled";
	import FluentBookQuestionMark20Filled from "~icons/fluent/book-question-mark-20-filled";
	import {
		GLOSSARY,
		GLOSSARY_AREAS,
		filterGlossary,
		glossaryAreaCounts,
		groupGlossaryAlphabetically,
		type GlossaryArea
	} from "#lib/config/glossary.js";

	let query = $state("");
	let areas = $state<GlossaryArea[]>([]);
	let drilling = $state(false);

	const labels: Record<GlossaryArea, string> = Object.fromEntries(
		GLOSSARY_AREAS.map((area) => [area.id, area.label])
	) as Record<GlossaryArea, string>;
	const tones = {
		economy: "green",
		military: "red",
		politics: "purple",
		map: "blue",
		society: "cyan",
		chronicle: "amber"
	} as const;

	const byId = new Map<string, (typeof GLOSSARY)[number]>(GLOSSARY.map((entry) => [entry.id, entry]));
	const counts = $derived(glossaryAreaCounts(GLOSSARY, query));
	const totalMatching = $derived(GLOSSARY_AREAS.reduce((sum, area) => sum + counts[area.id], 0));
	const filtered = $derived(filterGlossary(GLOSSARY, query, areas));
	const groups = $derived(groupGlossaryAlphabetically(filtered));
	const hasFilters = $derived(query.trim() !== "" || areas.length > 0);

	function toggleArea(area: GlossaryArea) {
		areas = areas.includes(area) ? areas.filter((entry) => entry !== area) : [...areas, area];
	}

	function clearAll() {
		query = "";
		areas = [];
	}

	function chipClass(active: boolean): string {
		return `press-spring inline-flex min-h-10 items-center gap-1.5 rounded-sm border px-3 py-1.5 text-xs transition-colors ${
			active
				? "border-primary/40 bg-primary/15 text-primary-fg"
				: "border-line/20 bg-surface-2 text-fg-muted hover:border-line/40 hover:text-fg"
		}`;
	}
</script>

<PageContainer maxWidth="4xl">
	<PageHeader
		title="Glossary"
		kicker="Reference"
		icon={FluentBookQuestionMark20Filled}
		subtitle="The game's vocabulary in plain words - search it, filter by area, or jump straight to a term."
	>
		{#snippet actions()}
			{#if !drilling}
				<Button type="button" size="sm" icon={FluentPlay20Filled} onclick={() => (drilling = true)}>Word drill</Button>
			{/if}
		{/snippet}
	</PageHeader>

	{#if drilling}
		<WordDrill entries={filterGlossary(GLOSSARY, "", areas)} onclose={() => (drilling = false)} />
	{/if}

	<!-- Alphabet index: the manual's edge tabs -->
	{#if groups.length > 0}
		<nav aria-label="Glossary letters" class="flex flex-wrap gap-1">
			{#each groups as group (group.letter)}
				<a
					href="#glossary-letter-{group.letter}"
					class="flex size-10 items-center justify-center rounded-sm border border-line/15 bg-surface-2 font-serif text-sm text-fg-muted transition-colors hover:border-line/30 hover:text-fg"
				>
					{group.letter}
				</a>
			{/each}
		</nav>
	{/if}

	<div class="paper relative space-y-3 rounded-sm border-t-2 border-t-hostile/60 p-4 sm:p-5">
		<div class="flex items-baseline justify-between gap-3 border-b border-line/25 pb-2">
			<p class="font-mono text-[10px] tracking-[0.26em] text-fg-muted uppercase">Subject index · Glossary</p>
			<span class="font-mono text-[10px] tracking-[0.16em] text-fg-faint uppercase">{GLOSSARY.length} entries</span>
		</div>
		<div class="relative">
			<FluentSearch20Filled
				class="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-fg-muted"
			/>
			<input
				class="field-control w-full rounded-sm py-2 pr-12 pl-10 text-sm"
				placeholder="Search terms and definitions"
				type="search"
				aria-label="Search the glossary"
				bind:value={query}
			/>
			{#if query}
				<button
					type="button"
					aria-label="Clear search"
					onclick={() => (query = "")}
					class="tap-target absolute top-1/2 right-1 grid size-10 -translate-y-1/2 place-items-center rounded-sm text-fg-muted transition-colors hover:bg-surface-7 hover:text-fg"
				>
					<FluentDismiss20Filled class="size-4" />
				</button>
			{/if}
		</div>

		<div class="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by area">
			<button
				type="button"
				class={chipClass(areas.length === 0)}
				aria-pressed={areas.length === 0}
				onclick={() => (areas = [])}
			>
				All
				<span class="font-mono text-[10px] opacity-70">{totalMatching}</span>
			</button>
			{#each GLOSSARY_AREAS as area (area.id)}
				{const active = $derived(areas.includes(area.id))}
				<button
					type="button"
					class={chipClass(active)}
					aria-pressed={active}
					title={area.blurb}
					onclick={() => toggleArea(area.id)}
				>
					{area.label}
					<span class="font-mono text-[10px] opacity-70">{counts[area.id]}</span>
				</button>
			{/each}
		</div>
	</div>

	<p class="text-xs text-fg-muted" aria-live="polite">
		{filtered.length}
		{filtered.length === 1 ? "term" : "terms"}
		{hasFilters ? "match your filters" : "in the glossary"}
	</p>

	{#if filtered.length === 0}
		<EmptyState
			icon={FluentSearch20Filled}
			title="Nothing matches"
			subtitle={query.trim()
				? `No term or definition contains “${query.trim()}”${areas.length ? " in the selected areas" : ""}.`
				: "No terms in the selected areas."}
		>
			{#snippet actions()}
				<Button type="button" variant="secondary" icon={FluentDismiss20Filled} onclick={clearAll}>
					Clear search and filters
				</Button>
			{/snippet}
		</EmptyState>
	{:else}
		{#each groups as group (group.letter)}
			<section class="relative pl-10 sm:pl-12" aria-labelledby="glossary-letter-{group.letter}">
				<h2
					id="glossary-letter-{group.letter}"
					class="absolute top-0 left-0 flex w-8 flex-col items-center gap-0.5 border border-line/20 bg-surface-3 py-1.5 font-serif text-lg leading-none text-fg"
				>
					{group.letter}
					<span class="font-mono text-[9px] font-normal text-fg-faint">{group.entries.length}</span>
				</h2>
				<div class="border-t border-line/15">
					{#each group.entries as entry (entry.id)}
						<article id={entry.id} class="scroll-mt-6 border-b border-line/10 py-3">
							<div class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
								<h3 class="font-serif text-lg leading-tight text-fg">{entry.term}</h3>
								<Badge tone={tones[entry.area]} size="xs">{labels[entry.area]}</Badge>
								<a
									href="#{entry.id}"
									class="tap-target ml-auto grid size-10 shrink-0 place-items-center rounded-sm text-fg-faint transition-colors hover:bg-surface-7 hover:text-fg"
									aria-label="Link to {entry.term}"
								>
									<FluentLink20Filled class="size-4" />
								</a>
							</div>
							<p class="mt-1 max-w-3xl pl-2.5 -indent-2.5 text-sm leading-relaxed text-fg-soft">
								<span class="mr-1 inline-block size-1.5 rounded-full bg-fg-faint align-middle" aria-hidden="true"
								></span>{entry.definition}
							</p>
							{#if entry.seeAlso?.length || entry.href}
								<div class="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 pl-2.5 text-xs">
									{#if entry.seeAlso?.length}
										<p class="flex flex-wrap items-center gap-1 text-fg-muted">
											<span class="text-fg-faint">See also</span>
											{#each entry.seeAlso ?? [] as id, index (id)}
												{#if index > 0}<span aria-hidden="true">·</span>{/if}
												<a class="link" href="#{id}">{byId.get(id)?.term ?? id}</a>
											{/each}
										</p>
									{/if}
									{#if entry.href}
										<a
											class="tap-target inline-flex min-h-10 items-center gap-0.5 text-fg-muted transition-colors hover:text-fg"
											href={entry.href}
										>
											Where it matters
											<FluentArrowUpRight20Filled class="size-3" />
										</a>
									{/if}
								</div>
							{/if}
						</article>
					{/each}
				</div>
			</section>
		{/each}
	{/if}
</PageContainer>
