<script lang="ts">
	import PageContainer from "#lib/component/PageContainer.svelte";
	import Seo from "#lib/component/Seo.svelte";
	import AboutHeader from "#lib/component/about/AboutHeader.svelte";
	import { Badge } from "#lib/component/ui/index.js";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import FluentHistory20Filled from "~icons/fluent/history-20-filled";
	import FluentSearch20Regular from "~icons/fluent/search-20-regular";
	import FluentDismiss20Regular from "~icons/fluent/dismiss-20-regular";
	import { highlight, searchChangelog } from "#lib/utils/changelog-search.js";
	import type { PageData } from "./$types";

	let { data }: { data: PageData } = $props();

	// One entry per UTC day; the Unreleased heading has nothing to show yet.
	const releases = $derived(data.releases.filter((release) => release.groups.length > 0));
	let query = $state("");
	const q = $derived(query.trim().toLowerCase());
	// Matches keep the release/group/component structure and only the items
	// that hit, so searching "navy" shows the navy changes, not collapsed dates.
	const results = $derived(searchChangelog(releases, query));
	const matchedChanges = $derived(results.reduce((sum, release) => sum + release.matches, 0));
	const totalChanges = $derived(
		releases.reduce(
			(sum, release) =>
				sum + release.groups.reduce((n, group) => n + group.components.reduce((m, c) => m + c.items.length, 0), 0),
			0
		)
	);
</script>

<Seo
	title="Changelog · PsyOps"
	description="Every PsyOps release, grouped by features, changes and fixes. See what's new in the global political simulation."
/>

<PageContainer maxWidth="4xl" class="py-12">
	<div class="animate-soft-in space-y-6">
		<AboutHeader
			title="Changelog"
			description="New features and fixes, one entry per day. Folded entries show just the date."
			section="Releases"
			icon={FluentHistory20Filled}
			tone="primary"
			meta="{releases.length} releases · {totalChanges} changes"
		/>

		{#if releases.length === 0}
			<div class="panel rounded-sm p-6 text-sm text-fg-muted">No changelog available.</div>
		{:else}
			<div class="panel-muted flex flex-col gap-2 rounded-sm p-3 sm:flex-row sm:items-center">
				<div
					class="flex min-w-0 flex-1 items-center gap-2 rounded-sm border border-line/20 bg-surface-1 px-2.5 py-2 text-sm focus-within:border-primary/50"
				>
					<FluentSearch20Regular class="size-4 shrink-0 text-fg-muted" />
					<input
						bind:value={query}
						type="search"
						placeholder="Search releases and changes…"
						aria-label="Search the changelog"
						class="w-full bg-transparent text-sm text-fg outline-none placeholder:text-fg-faint"
						onkeydown={(event) => {
							if (event.key === "Escape") query = "";
						}}
					/>
					{#if query}
						<button
							type="button"
							class="text-fg-muted hover:text-fg"
							onclick={() => (query = "")}
							aria-label="Clear search"
						>
							<FluentDismiss20Regular class="size-4" />
						</button>
					{/if}
				</div>
				<span class="text-xs tabular-nums text-fg-muted">
					{q
						? `${matchedChanges} changes in ${results.length} releases`
						: `${releases.length} releases · ${totalChanges} changes`}
				</span>
			</div>

			{#if results.length === 0}
				<div class="panel flex flex-col items-start gap-3 rounded-sm p-6">
					<p class="text-sm text-fg-muted">No release matches “{query}”.</p>
					<button type="button" class="text-xs text-primary-fg hover:underline" onclick={() => (query = "")}>
						Show every release
					</button>
				</div>
			{:else}
				<!-- A timeline rail: each day is a dot, newest at the top. -->
				<div class="relative before:absolute before:inset-y-2 before:left-[5px] before:w-px before:bg-line/25">
					{#each results as release, i (release.version)}
						<details
							open={!!q || i === 0}
							class="group animate-rise-in relative pb-6 pl-7 last:pb-0"
							style="--rise-delay: {Math.min(i, 10) * 40}ms"
						>
							<span
								class="absolute top-1.5 left-0 size-[11px] rounded-full border-2 border-surface-1 {i === 0
									? 'bg-primary shadow-[0_0_8px_var(--color-primary)]'
									: 'bg-line'}"
							></span>
							<summary
								class="flex cursor-pointer list-none flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-line/20 pb-2 [&::-webkit-details-marker]:hidden"
							>
								<FluentChevronRight20Filled
									class="size-3.5 shrink-0 self-center text-fg-muted transition-transform duration-200 group-open:rotate-90"
								/>
								<h2 class="font-serif text-xl text-heading">{release.version}</h2>
								{#if release.title}
									<span class="text-sm text-fg-soft">{release.title}</span>
								{/if}
								{#if q}
									<span class="ml-auto text-[11px] tabular-nums text-fg-muted">
										{release.matches}
										{release.matches === 1 ? "change" : "changes"}
									</span>
								{:else if i === 0}
									<span class="ml-auto text-xs text-primary-fg">latest</span>
								{/if}
							</summary>

							<div class="mt-4 space-y-5">
								{#each release.groups as group (group.title)}
									<div>
										<div class="flex items-center gap-2">
											<Badge tone={group.type === "fix" ? "amber" : "green"} size="xs">{group.title}</Badge>
										</div>
										<div class="mt-2 space-y-3">
											{#each group.components as component (component.name)}
												<div class="pl-4">
													{#if component.name !== "General"}
														<div class="mb-1 text-xs font-medium text-fg">{component.name}</div>
													{/if}
													<ul class="space-y-1.5">
														{#each component.items as item}
															{@const parts = highlight(item, query)}
															<li class="flex gap-2 text-sm leading-relaxed text-fg-soft">
																<span class="mt-2 size-1 shrink-0 rounded-full bg-fg-faint"></span>
																<span>
																	{#each parts as part}
																		{#if part.match}<mark class="rounded-[2px] bg-primary/30 px-0.5 text-fg">
																				{part.text}
																			</mark>{:else}{part.text}{/if}
																	{/each}
																</span>
															</li>
														{/each}
													</ul>
												</div>
											{/each}
										</div>
									</div>
								{/each}
							</div>
						</details>
					{/each}
				</div>
			{/if}
		{/if}
	</div>
</PageContainer>
