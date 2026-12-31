<!-- src/routes/(authenticated)/(dock)/user/[id]/reputation/+page.svelte -->
<!-- Why the profile shows that reputation number: civilian opinion in the
     player's region, built from services, patronage and losses. -->
<script lang="ts">
	import type { PageData } from "./$types";
	import FluentHeart20Filled from "~icons/fluent/heart-20-filled";
	import FluentHome20Filled from "~icons/fluent/home-20-filled";
	import FluentInfo20Filled from "~icons/fluent/info-20-filled";
	import FluentHistory20Filled from "~icons/fluent/history-20-filled";
	import FluentPeopleCommunity20Filled from "~icons/fluent/people-community-20-filled";
	import FluentArrowTrending20Filled from "~icons/fluent/arrow-trending-20-filled";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { Badge, type BadgeTone } from "#lib/component/ui/index.js";
	import { formatDate } from "#lib/utils/formatting.js";

	let { data }: { data: PageData } = $props();

	interface Tone {
		label: string;
		badge: BadgeTone;
		text: string;
		bar: string;
	}

	const tone = $derived.by((): Tone => {
		const score = data.reputation;
		if (score === null) return { label: "No region", badge: "neutral", text: "text-fg-muted", bar: "bg-fg-muted" };
		if (score >= 70) return { label: "Well liked", badge: "green", text: "text-positive-fg", bar: "bg-positive-fg" };
		if (score >= 45) return { label: "Mixed", badge: "amber", text: "text-primary-fg", bar: "bg-primary" };
		return { label: "Unpopular", badge: "red", text: "text-hostile-fg", bar: "bg-hostile-fg" };
	});

	const maxWeight = $derived(Math.max(1, ...data.components.map((component) => Math.abs(component.points))));
	const gains = $derived(data.components.filter((c) => c.points > 0).reduce((sum, c) => sum + c.points, 0));
	const losses = $derived(data.components.filter((c) => c.points < 0).reduce((sum, c) => sum + c.points, 0));

	const recentProjects = $derived(
		data.ownProjects.toSorted((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime())
	);

	const isClamped = $derived(
		data.rawReputation !== null && data.reputation !== null && Math.round(data.rawReputation) !== data.reputation
	);
</script>

<svelte:head>
	<title>{data.user.name || "User"} · Reputation · PsyOps</title>
</svelte:head>

<PageContainer maxWidth="5xl">
	<PageHeader
		title="Reputation"
		kicker={data.user.name || "Player"}
		subtitle="How civilians in this player's region feel about them, and what moves the number."
		backHref="/user/{data.user.id}"
		backLabel={data.user.name || "Profile"}
		icon={FluentPeopleCommunity20Filled}
		documentTitle={false}
	>
		{#snippet actions()}
			<div class="rounded-sm border border-line/15 bg-surface-2 px-3 py-2 text-right">
				<p class="font-mono text-[9px] tracking-[0.18em] text-fg-muted uppercase">Score</p>
				<p class="font-mono text-xl leading-none font-bold {tone.text}">{data.reputation ?? "—"}</p>
			</div>
		{/snippet}
	</PageHeader>

	<div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
		<div class="min-w-0 space-y-4">
			<!-- The headline number as a gauge, plus where it applies. -->
			<section class="panel rounded-sm p-4 sm:p-5 space-y-4">
				<div class="flex items-center justify-between gap-2">
					<h2 class="section-title flex items-center gap-2">
						<FluentPeopleCommunity20Filled class="size-4 text-primary-fg" /> Public standing
					</h2>
					<Badge tone={tone.badge} size="xs">{tone.label}</Badge>
				</div>

				<div class="space-y-1.5">
					<div
						class="relative h-2 overflow-hidden rounded-full bg-line/15"
						role="img"
						aria-label="Reputation {data.reputation ?? 0} out of 100"
					>
						<div
							class="h-full rounded-full {tone.bar} transition-all duration-700"
							style="width: {data.reputation ?? 0}%"
						></div>
					</div>
					<div class="flex justify-between font-mono text-[10px] uppercase tracking-wide text-fg-muted">
						<span>0 · hostile</span>
						<span>50</span>
						<span>100 · adored</span>
					</div>
				</div>

				{#if isClamped}
					<p class="text-xs text-fg-muted">
						The factors below add up to <span class="font-mono">{Math.round(data.rawReputation ?? 0)}</span>; the score
						is clamped to the 0–100 scale.
					</p>
				{/if}

				{#if data.region}
					<a
						href="/region/{data.region.id}"
						class="flex items-center gap-3 rounded-sm border border-line/20 bg-surface-2/40 p-3 text-sm hover:border-primary/40"
					>
						<FluentHome20Filled class="size-5 shrink-0 text-primary-fg" />
						<span class="min-w-0 flex-1">
							<strong class="block truncate text-fg">{data.region.name}</strong>
							<span class="text-xs text-fg-muted">
								region #{data.region.id}{data.region.since
									? ` · resident since ${formatDate(data.region.since)}`
									: ""}{#if data.homeRegionId && data.homeRegionId !== data.region.id}
									· citizenship in {data.homeRegionName ?? `region #${data.homeRegionId}`}
								{/if}
							</span>
						</span>
						<span class="font-mono text-lg font-bold text-fg">{data.reputation ?? "—"}</span>
					</a>
				{:else}
					<p class="text-sm text-fg-muted">
						This player has no residence region, so there is no local reputation to show.
					</p>
				{/if}
			</section>

			<!-- Every factor behind the score, as a signed bar. -->
			{#if data.components.length}
				<section class="panel rounded-sm p-4 sm:p-5 space-y-4">
					<div class="flex items-center justify-between gap-2">
						<h2 class="section-title flex items-center gap-2">
							<FluentArrowTrending20Filled class="size-4 text-primary-fg" /> Where it comes from
						</h2>
						<span class="font-mono text-xs text-fg-muted">{data.components.length} factors</span>
					</div>

					<div class="flex flex-wrap gap-x-4 gap-y-1 text-xs">
						<span class="text-positive-fg">+{gains} from services &amp; patronage</span>
						{#if losses}<span class="text-hostile-fg">{losses} from losses</span>{/if}
					</div>

					<ul class="space-y-3">
						{#each data.components as component (component.key)}
							<li>
								<div class="flex items-baseline justify-between gap-3">
									<span class="min-w-0 truncate text-sm text-fg">{component.label}</span>
									<span
										class="shrink-0 font-mono text-sm {component.points < 0
											? 'text-hostile-fg'
											: component.points > 0
												? 'text-positive-fg'
												: 'text-fg-muted'}"
									>
										{component.points > 0 ? "+" : ""}{component.points}
									</span>
								</div>
								<div class="mt-1 h-1.5 overflow-hidden rounded-full bg-line/10">
									<div
										class="h-full rounded-full {component.points < 0 ? 'bg-hostile-fg' : 'bg-positive-fg'}"
										style="width: {(Math.abs(component.points) / maxWeight) * 100}%"
									></div>
								</div>
								<p class="mt-0.5 text-[11px] text-fg-muted">{component.detail}</p>
							</li>
						{/each}
					</ul>

					<div class="flex items-center justify-between border-t border-line/15 pt-3 text-sm font-semibold text-fg">
						<span class="flex items-center gap-2"
							><FluentHeart20Filled class="size-4 text-primary-fg" /> Reputation</span
						>
						<span class="font-mono">{data.reputation ?? "—"}</span>
					</div>
				</section>
			{/if}
		</div>

		<aside class="min-w-0 space-y-4">
			<!-- Dated civic changes this player made in the region. -->
			<section class="panel rounded-sm p-4 sm:p-5 space-y-3">
				<div class="flex items-center justify-between gap-2">
					<h2 class="section-title flex items-center gap-2">
						<FluentHistory20Filled class="size-4 text-primary-fg" /> Recent changes here
					</h2>
					{#if data.ownProjects.length}
						<span class="text-xs text-fg-muted">
							{data.ownProjects.length}
							{data.ownProjects.length === 1 ? "project" : "projects"}
						</span>
					{/if}
				</div>
				{#if recentProjects.length}
					<ul class="divide-y divide-line/10">
						{#each recentProjects as project (project.id)}
							<li class="flex items-center justify-between gap-3 py-2 text-sm">
								<span class="flex min-w-0 items-center gap-2">
									<span class="shrink-0" aria-hidden="true">{project.icon}</span>
									<span class="truncate text-fg">{project.name}</span>
								</span>
								<span class="shrink-0 text-right">
									<span class="block font-mono text-positive-fg">+{project.goodwill}</span>
									<span class="block text-[10px] text-fg-muted">{formatDate(project.completedAt)}</span>
								</span>
							</li>
						{/each}
					</ul>
					<p class="text-xs text-fg-muted">
						Together these add <span class="font-mono text-positive-fg">+{data.ownGoodwill}</span> to the region's opinion.
						Buildings by other players count too.
					</p>
				{:else}
					<EmptyState
						title="No civic buildings completed here yet"
						subtitle="Funding a water works, clinic or school in this region is one way to win the locals over."
						class="p-6"
					/>
				{/if}
			</section>

			<!-- Compact legend, not a tutorial: what moves the number up and down. -->
			<section class="panel-muted rounded-sm p-4">
				<h2 class="flex items-center gap-2 text-sm font-semibold text-fg">
					<FluentInfo20Filled class="size-4 text-primary-fg" /> How reputation works
				</h2>
				<p class="mt-1.5 text-sm text-fg-body">
					It is not a personal score: it is how the civilians of the player's current region feel, on a 0–100 scale.
					Moving to another region changes the locals it reflects.
				</p>
				<dl class="mt-3 grid grid-cols-3 gap-2 text-center text-[10px] uppercase tracking-wide text-fg-muted">
					<div class="rounded-sm border border-line/10 bg-surface-2/50 p-2">
						<dt>Services</dt>
						<dd class="mt-0.5 font-mono text-positive-fg">raise</dd>
					</div>
					<div class="rounded-sm border border-line/10 bg-surface-2/50 p-2">
						<dt>Patronage</dt>
						<dd class="mt-0.5 font-mono text-positive-fg">raise</dd>
					</div>
					<div class="rounded-sm border border-line/10 bg-surface-2/50 p-2">
						<dt>Hardship</dt>
						<dd class="mt-0.5 font-mono text-hostile-fg">lower</dd>
					</div>
				</dl>
			</section>
		</aside>
	</div>
</PageContainer>
