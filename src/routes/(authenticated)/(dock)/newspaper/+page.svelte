<!-- src/routes/(authenticated)/(dock)/newspaper/+page.svelte -->
<!-- The newsstand: every paper as a publication card, yours first. -->
<script lang="ts">
	import FluentAdd20Filled from "~icons/fluent/add-20-filled";
	import FluentSearch20Filled from "~icons/fluent/search-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentDocument20Filled from "~icons/fluent/document-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentNews20Filled from "~icons/fluent/news-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import FluentHistory20Filled from "~icons/fluent/history-20-filled";
	import FluentPeopleTeam20Filled from "~icons/fluent/people-team-20-filled";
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
			{#if !data.ownsNewspaper}
				<Button variant="primary" href="/newspaper/create" icon={FluentAdd20Filled}>Found a paper</Button>
			{/if}
		{/snippet}
	</PageHeader>

	{#if data.newspapers.length > 0}
		<dl class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
			<div class="panel-muted rounded-sm p-3 min-w-0">
				<dt class="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-fg-muted">
					<FluentNews20Filled class="size-3.5 shrink-0 text-friendly" />
					<span class="truncate">Papers</span>
				</dt>
				<dd class="mt-1 font-mono text-xl font-bold text-fg">{data.newspapers.length}</dd>
			</div>
			<div class="panel-muted rounded-sm p-3 min-w-0">
				<dt class="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-fg-muted">
					<FluentPeople20Filled class="size-3.5 shrink-0 text-positive" />
					<span class="truncate">Readers</span>
				</dt>
				<dd class="mt-1 font-mono text-xl font-bold text-fg">{totalReaders.toLocaleString()}</dd>
			</div>
			<div class="panel-muted rounded-sm p-3 min-w-0">
				<dt class="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-fg-muted">
					<FluentDocument20Filled class="size-3.5 shrink-0 text-primary-fg" />
					<span class="truncate">Stories</span>
				</dt>
				<dd class="mt-1 font-mono text-xl font-bold text-fg">{totalStories.toLocaleString()}</dd>
			</div>
			<div class="panel-muted rounded-sm p-3 min-w-0">
				<dt class="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-fg-muted">
					<FluentCheckmark20Filled class="size-3.5 shrink-0 text-primary-fg" />
					<span class="truncate">Yours</span>
				</dt>
				<dd class="mt-1 font-mono text-xl font-bold text-fg">{owned.length}</dd>
			</div>
		</dl>
	{/if}

	{#if data.newspapers.length > 0}
		<div class="relative">
			<FluentSearch20Filled
				class="absolute left-3.5 top-1/2 -translate-y-1/2 size-4.5 text-fg-muted pointer-events-none"
			/>
			<input
				class="field-control w-full rounded-sm pl-10 pr-10 py-2 text-sm"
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
					class="tap-target absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-fg-muted transition-colors hover:bg-surface-7 hover:text-fg"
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
					<div class="flex items-start gap-3 p-3 sm:p-4">
						<Logo
							src={newspaper.logo}
							alt=""
							class="size-12 shrink-0 rounded-sm border border-line/15 sm:size-14"
							placeholderIcon={MdiNewspaper}
							placeholderGradient="from-surface-6 to-surface-6"
						/>
						<div class="min-w-0 flex-1">
							<div class="flex flex-wrap items-center gap-1.5">
								<h3
									class="min-w-0 truncate font-serif text-lg leading-tight text-fg transition-colors group-hover:text-primary-fg"
								>
									{newspaper.name}
								</h3>
								{#if newspaper.rank}
									<Badge tone={rankTone[newspaper.rank]} size="xs">{rankLabel[newspaper.rank]}</Badge>
								{/if}
								{#if newspaper.subscribed && !newspaper.rank}
									<Badge tone="green" size="xs" icon={FluentCheckmark20Filled}>Subscribed</Badge>
								{/if}
							</div>
							<p class="mt-1 flex items-center gap-1.5 truncate text-xs text-fg-muted">
								<FluentPeopleTeam20Filled class="size-3.5 shrink-0" />
								<span class="truncate">
									{newspaper.editor ? `Edited by ${newspaper.editor}` : "Independent desk"}
								</span>
							</p>
							{#if newspaper.background}
								<p class="mt-1.5 line-clamp-2 text-sm leading-snug text-fg-soft">{newspaper.background}</p>
							{/if}
						</div>
					</div>

					<div class="mt-auto grid grid-cols-3 divide-x divide-line/10 border-t border-line/10 text-center">
						<div class="px-2 py-2 min-w-0">
							<p class="font-mono text-sm text-fg">{newspaper.subscriberCount.toLocaleString()}</p>
							<p class="text-[10px] uppercase tracking-wide text-fg-muted">Readers</p>
						</div>
						<div class="px-2 py-2 min-w-0">
							<p class="font-mono text-sm text-fg">{newspaper.articleCount.toLocaleString()}</p>
							<p class="text-[10px] uppercase tracking-wide text-fg-muted">Stories</p>
						</div>
						<div class="px-2 py-2 min-w-0">
							<p class="font-mono text-sm text-fg">{newspaper.staffCount}</p>
							<p class="text-[10px] uppercase tracking-wide text-fg-muted">Staff</p>
						</div>
					</div>

					<div
						class="flex items-center justify-between gap-2 border-t border-line/10 px-3 py-2 text-[11px] text-fg-muted"
					>
						<span class="inline-flex min-w-0 items-center gap-1.5">
							<FluentHistory20Filled class="size-3.5 shrink-0" />
							<span class="truncate">Founded {formatDate(newspaper.foundedAt)}</span>
						</span>
						{#if newspaper.latestAt && newspaper.latestTitle}
							<span class="shrink-0 font-mono" title={newspaper.latestTitle}>
								{formatDate(newspaper.latestAt)}
							</span>
						{:else}
							<span class="shrink-0 font-mono">No issues yet</span>
						{/if}
					</div>
				</a>
			</li>
		{/each}
	</ul>
{/snippet}
