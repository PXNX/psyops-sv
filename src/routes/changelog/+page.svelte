<script lang="ts">
	import PageContainer from "#lib/component/PageContainer.svelte";
	import Seo from "#lib/component/Seo.svelte";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import type { PageData } from "./$types";

	let { data }: { data: PageData } = $props();

	// One entry per UTC day; the Unreleased heading has nothing to show yet.
	const releases = $derived(data.releases.filter((r) => r.groups.length > 0));
	const countChanges = (release: (typeof releases)[number]) =>
		release.groups.reduce((n, g) => n + g.components.reduce((m, c) => m + c.items.length, 0), 0);
</script>

<Seo
	title="Changelog · PsyOps"
	description="Every PsyOps release, grouped by features, changes and fixes. See what's new in the global political simulation."
/>

<PageContainer maxWidth="3xl" class="py-12">
	<div class="animate-soft-in">
		<h1 class="font-serif text-3xl text-heading">Changelog</h1>
		<p class="mt-1 text-sm text-fg-muted">
			New features and fixes, one entry per day. Folded entries show just the date.
		</p>

		{#if releases.length === 0}
			<p class="mt-8 text-sm text-fg-muted">No changelog available.</p>
		{:else}
			<!-- A timeline rail: each day is a dot, newest at the top. -->
			<div class="relative mt-10 before:absolute before:inset-y-2 before:left-[5px] before:w-px before:bg-line/25">
				{#each releases as release, i (release.version)}
					<details
						open={i === 0}
						class="group animate-rise-in relative pb-6 pl-7 last:pb-0"
						style="--rise-delay: {Math.min(i, 10) * 40}ms"
					>
						<span
							class="absolute left-0 top-1.5 size-[11px] rounded-full border-2 border-surface-1 {i === 0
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
							<span
								class="rounded-full border border-line/20 px-2 py-0.5 text-[10px] uppercase tracking-wider text-fg-muted"
							>
								{countChanges(release)} change{countChanges(release) === 1 ? "" : "s"}
							</span>
							{#if i === 0}<span class="ml-auto text-xs text-primary-fg">latest</span>{/if}
						</summary>

						<div class="mt-4 space-y-5">
							{#each release.groups as group (group.title)}
								<div>
									<h3 class="text-xs uppercase tracking-[0.16em] text-fg-muted">{group.title}</h3>
									<div class="mt-2 space-y-3">
										{#each group.components as component (component.name)}
											<div class="pl-4">
												{#if component.name !== "General"}
													<div class="mb-1 text-xs font-medium text-fg">{component.name}</div>
												{/if}
												<ul class="space-y-1.5">
													{#each component.items as item}
														<li class="flex gap-2 text-sm leading-relaxed text-fg-soft">
															<span class="mt-2 size-1 shrink-0 rounded-full bg-fg-faint"></span>
															<span>{item}</span>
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
	</div>
</PageContainer>
