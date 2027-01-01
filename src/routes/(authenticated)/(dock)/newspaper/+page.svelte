<!-- src/routes/(authenticated)/(dock)/newspaper/+page.svelte -->
<!-- The newsstand: every paper as a publication card, yours first. -->
<script lang="ts">
	import FluentAdd20Filled from "~icons/fluent/add-20-filled";
	import FluentSearch20Filled from "~icons/fluent/search-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentNews20Filled from "~icons/fluent/news-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import MdiNewspaper from "~icons/mdi/newspaper";
	import Logo from "#lib/component/Logo.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { Badge, Button } from "#lib/component/ui/index.js";
	import { formatDate } from "#lib/utils/formatting.js";

	const { data } = $props();

	let searchQuery = $state("");

	const query = $derived(searchQuery.trim().toLowerCase());
	const filtered = $derived.by(() => {
		if (!query) return data.newspapers;
		return data.newspapers.filter(
			(n) =>
				n.name.toLowerCase().includes(query) ||
				n.editor?.toLowerCase().includes(query) ||
				n.background?.toLowerCase().includes(query) ||
				n.latestTitle?.toLowerCase().includes(query)
		);
	});
	const mine = $derived(filtered.filter((n) => n.rank));
	const rest = $derived(filtered.filter((n) => !n.rank));
	const owned = $derived(data.newspapers.filter((n) => n.rank));

	const totalReaders = $derived(data.newspapers.reduce((sum, n) => sum + n.subscriberCount, 0));
	const totalStories = $derived(data.newspapers.reduce((sum, n) => sum + n.articleCount, 0));

	const rankTone = { owner: "blue", editor: "purple", author: "neutral" } as const;
	const rankLabel = { owner: "Publisher", editor: "Editor", author: "Writer" } as const;
</script>

<PageContainer maxWidth="6xl">
	<PageHeader
		title="Newspapers"
		subtitle="{data.newspapers.length} {data.newspapers.length === 1 ? 'paper' : 'papers'} on the stand"
		backHref="/posts"
		backLabel="Posts"
	>
		{#snippet actions()}
			{#if owned.length > 0}
				<Button variant="secondary" href="/newspaper/{owned[0].id}" icon={FluentNews20Filled}>Open your paper</Button>
			{/if}
			{#if data.newspapers.length > 0 && !data.ownsNewspaper}
				<Button variant="primary" href="/newspaper/create" icon={FluentAdd20Filled}>Found a paper</Button>
			{/if}
		{/snippet}
	</PageHeader>

	{#if data.newspapers.length > 0}
		<!-- The stand line: every figure, set as one small-caps line -->
		<p
			class="flex flex-wrap items-center gap-x-3 gap-y-1 border-y border-line/15 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-fg-muted"
		>
			<span>Papers <b class="font-bold text-fg">{data.newspapers.length}</b></span>
			<span aria-hidden="true" class="text-fg-faint">·</span>
			<span>Readers <b class="font-bold text-fg">{totalReaders.toLocaleString()}</b></span>
			<span aria-hidden="true" class="text-fg-faint">·</span>
			<span>Stories <b class="font-bold text-fg">{totalStories.toLocaleString()}</b></span>
			<span aria-hidden="true" class="text-fg-faint">·</span>
			<span>Yours <b class="font-bold text-fg">{owned.length}</b></span>
			<span class="ml-auto hidden sm:inline">The PsyOps Press · all editions</span>
		</p>
	{/if}

	{#if data.newspapers.length > 0}
		<div class="relative">
			<FluentSearch20Filled
				class="absolute left-3.5 top-1/2 -translate-y-1/2 size-4.5 text-fg-muted pointer-events-none"
			/>
			<input
				class="field-control w-full rounded-sm pl-10 pr-12 py-2 text-sm"
				placeholder="Search papers, editors, headlines"
				type="search"
				aria-label="Search newspapers"
				bind:value={searchQuery}
			/>
			{#if searchQuery}
				<button
					type="button"
					aria-label="Clear search"
					onclick={() => (searchQuery = "")}
					class="tap-target absolute right-1 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-sm text-fg-muted transition-colors hover:bg-surface-7 hover:text-fg"
				>
					<FluentDismiss20Filled class="size-4" />
				</button>
			{/if}
		</div>
	{/if}

	{#if data.newspapers.length === 0}
		<EmptyState
			icon={MdiNewspaper}
			title="The stand is empty"
			subtitle="No newspapers have been founded yet. Be the first to put one on the press."
		>
			{#snippet actions()}
				{#if !data.ownsNewspaper}
					<Button variant="primary" href="/newspaper/create" icon={FluentAdd20Filled}>Found a paper</Button>
				{/if}
			{/snippet}
		</EmptyState>
	{:else if filtered.length === 0}
		<EmptyState icon={FluentSearch20Filled} title="Nothing matches “{searchQuery.trim()}”">
			{#snippet actions()}
				<Button type="button" variant="secondary" onclick={() => (searchQuery = "")} icon={FluentDismiss20Filled}>
					Clear search
				</Button>
			{/snippet}
		</EmptyState>
	{:else}
		{#if mine.length > 0}
			<section class="space-y-2">
				<h2 class="section-title">
					{mine.length === 1 ? "The paper you write for" : "The papers you write for"}
				</h2>
				{@render stand(mine)}
			</section>
		{/if}
		{#if rest.length > 0}
			<section class="space-y-2">
				<div class="flex items-center justify-between gap-2">
					<h2 class="section-title">{query ? "More matches" : "On the stand"}</h2>
					<span class="font-mono text-xs text-fg-muted">{rest.length}</span>
				</div>
				{@render stand(rest)}
			</section>
		{/if}
	{/if}
</PageContainer>

{#snippet stand(items: typeof data.newspapers)}
	<ul class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 rise-stagger">
		{#each items as newspaper (newspaper.id)}
			<li class="min-w-0">
				<a
					href="/newspaper/{newspaper.id}"
					class="group panel-interactive flex h-full min-w-0 flex-col overflow-hidden rounded-sm"
				>
					<!-- Folio strip -->
					<div
						class="flex items-center justify-between gap-2 border-b border-line/10 px-3 py-1 font-mono text-[8px] uppercase tracking-[0.18em] text-fg-muted"
					>
						<span class="truncate">Founded {formatDate(newspaper.foundedAt)}</span>
						<span class="shrink-0">No. {String(newspaper.id).padStart(4, "0")}</span>
					</div>

					<!-- Miniature masthead -->
					<div class="px-3 pt-3 text-center">
						<p class="font-mono text-[7px] uppercase tracking-[0.3em] text-fg-muted">The PsyOps Press</p>
						<div class="mt-1.5 flex items-center justify-center gap-2">
							<Logo
								src={newspaper.logo}
								alt=""
								class="size-7 shrink-0"
								placeholderIcon={MdiNewspaper}
								placeholderGradient="from-surface-6 to-surface-6"
							/>
							<h3
								class="min-w-0 truncate font-serif text-xl leading-none text-fg transition-colors group-hover:text-primary-fg"
							>
								{newspaper.name}
							</h3>
						</div>
						<div
							class="mt-2 border-y-[3px] border-double border-line/25 py-0.5 font-mono text-[8px] uppercase tracking-[0.16em] text-fg-muted"
						>
							{newspaper.latestAt ? `Edition of ${formatDate(newspaper.latestAt)}` : "Awaiting first edition"}
						</div>
						<div
							class="mt-1 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 font-mono text-[8px] uppercase tracking-[0.12em] text-fg-muted"
						>
							{#if newspaper.rank}
								<Badge tone={rankTone[newspaper.rank]} size="xs">{rankLabel[newspaper.rank]}</Badge>
							{:else if newspaper.subscribed}
								<Badge tone="green" size="xs" icon={FluentCheckmark20Filled}>Subscribed</Badge>
							{/if}
							<span class="min-w-0 truncate">
								{newspaper.editor ? `Ed. ${newspaper.editor}` : "Independent desk"}
							</span>
						</div>
					</div>

					<!-- Headline and tiny column lines -->
					{#if newspaper.latestTitle}
						<p class="mt-2 line-clamp-2 px-3 font-serif text-sm leading-snug text-fg-soft">
							{newspaper.latestTitle}
						</p>
					{:else if newspaper.background}
						<p class="mt-2 line-clamp-2 px-3 font-serif text-xs italic leading-snug text-fg-muted">
							{newspaper.background}
						</p>
					{/if}
					<div class="mt-2 grid grid-cols-2 gap-2 px-3 pb-2.5" aria-hidden="true">
						<div class="space-y-1">
							<div class="h-1.5 w-5/6 bg-line/25"></div>
							<div class="h-0.5 w-full bg-line/15"></div>
							<div class="h-0.5 w-full bg-line/15"></div>
							<div class="h-0.5 w-3/4 bg-line/15"></div>
						</div>
						<div class="space-y-1 border-l border-line/15 pl-2">
							<div class="h-0.5 w-full bg-line/15"></div>
							<div class="h-0.5 w-5/6 bg-line/15"></div>
							<div class="h-1.5 w-2/3 bg-line/25"></div>
							<div class="h-0.5 w-full bg-line/15"></div>
						</div>
					</div>

					<!-- Stand line -->
					<div
						class="mt-auto flex items-center gap-2 border-t border-line/10 px-3 py-1.5 font-mono text-[8px] uppercase tracking-[0.14em] text-fg-muted"
					>
						<span class="truncate">
							{newspaper.subscriberCount.toLocaleString()} readers · {newspaper.articleCount.toLocaleString()}
							stories · {newspaper.staffCount} staff
						</span>
					</div>
				</a>
			</li>
		{/each}
	</ul>
{/snippet}
