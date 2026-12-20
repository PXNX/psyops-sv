<!-- The achievement board: overall completion, then the unlocked, in-progress
     and locked groups, with the decoration honours folded in as one compact
     ledger. Shown on the career record. -->
<script lang="ts">
	import SectionCard from "#lib/component/SectionCard.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import AchievementBar from "./AchievementBar.svelte";
	import AchievementIcon from "./AchievementIcon.svelte";
	import Button from "#lib/component/ui/Button.svelte";
	import {
		achievementById,
		achievementRatio,
		completionSummary,
		type AchievementProgress
	} from "#lib/config/achievements.js";
	import { formatDate } from "#lib/utils/formatting.js";
	import FluentTrophy20Filled from "~icons/fluent/trophy-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentLockClosed20Filled from "~icons/fluent/lock-closed-20-filled";

	/** One cabinet decoration: the same shape the server's DecorationView has. */
	interface DecorationEntry {
		id: string;
		label: string;
		emoji: string;
		criterion: string;
		earned: boolean;
		earnedAt: string | null;
	}

	let { achievements, decorations = [] }: { achievements: AchievementProgress[]; decorations?: DecorationEntry[] } =
		$props();

	const completion = $derived(completionSummary(achievements));

	const unlocked = $derived(achievements.filter((entry) => entry.unlocked));

	const inProgress = $derived(
		achievements
			.filter((entry) => !entry.unlocked && entry.progress > 0)
			.toSorted((a, b) => achievementRatio(b) - achievementRatio(a))
	);

	const locked = $derived(achievements.filter((entry) => !entry.unlocked && entry.progress === 0));

	const hasAnything = $derived(unlocked.length > 0 || inProgress.length > 0);

	// Earned honours first, then the ones still open; each group keeps its order.
	const honours = $derived(decorations.toSorted((a, b) => Number(b.earned) - Number(a.earned)));
	const earnedHonours = $derived(honours.filter((decoration) => decoration.earned).length);

	const groups = $derived([
		{ id: "unlocked", label: "Unlocked", hint: "milestones reached", items: unlocked },
		{ id: "in-progress", label: "In progress", hint: "closest to the next unlock", items: inProgress },
		{ id: "locked", label: "Locked", hint: "no first step yet", items: locked }
	]);
</script>

{#snippet achievementCard(item: AchievementProgress)}
	{const definition = $derived(achievementById(item.id))}
	{#if definition}
		<article
			class="panel flex flex-col gap-2.5 rounded-sm p-3.5 {item.unlocked ? 'border-positive/25' : ''}"
			data-achievement={item.id}
		>
			<div class="flex items-start gap-2.5">
				<span
					class="grid size-9 shrink-0 place-items-center rounded-sm border {item.unlocked
						? 'border-positive/30 bg-positive/10 text-positive'
						: item.progress > 0
							? 'border-primary/30 bg-primary/10 text-primary-fg'
							: 'border-line/15 bg-surface-4 text-fg-muted'}"
				>
					<AchievementIcon name={definition.icon} class="size-4" />
				</span>
				<div class="min-w-0 flex-1">
					<div class="flex items-start justify-between gap-2">
						<h3 class="text-sm leading-tight font-semibold text-fg">{definition.name}</h3>
						{#if item.unlocked}
							<FluentCheckmark20Filled class="size-4 shrink-0 text-positive" />
						{:else if item.progress === 0}
							<FluentLockClosed20Filled class="size-3.5 shrink-0 text-fg-faint" />
						{/if}
					</div>
					<p class="mt-0.5 text-xs text-fg-muted">{definition.description}</p>
				</div>
			</div>
			<AchievementBar progress={item.progress} target={item.target} unlocked={item.unlocked} />
		</article>
	{/if}
{/snippet}

<!-- Overall completion: one figure, then the meter behind it. -->
<SectionCard class="border-primary/20">
	<div class="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 sm:flex sm:flex-wrap sm:gap-6">
		<div class="grid size-16 shrink-0 place-items-center rounded-sm border border-primary/30 bg-primary/10 sm:size-20">
			<span class="data text-xl font-bold text-primary-fg sm:text-2xl">{completion.percent}%</span>
		</div>
		<div class="min-w-0 flex-1 space-y-2">
			<p class="text-sm text-fg-soft">
				<span class="font-semibold text-fg">{completion.unlocked}</span>
				of
				<span class="font-semibold text-fg">{completion.total}</span>
				achievements unlocked
			</p>
			<div class="h-2 w-full overflow-hidden rounded-full bg-surface-0 ring-1 ring-line/10" aria-hidden="true">
				<div
					class="h-full rounded-full bg-gradient-to-r from-primary to-friendly transition-[width] duration-700"
					style:width="{completion.percent}%"
				></div>
			</div>
			<p class="text-xs text-fg-muted">
				Every milestone is earned by playing: posts, parties, units, offices, bonds and battles all count.
			</p>
		</div>
	</div>
</SectionCard>

<!-- Honours: the decorations the career ledger grants, folded into the same
     board as a compact strip instead of a second cabinet. -->
{#if decorations.length > 0}
	<section class="space-y-3" aria-labelledby="achievements-honours">
		<div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
			<h3 id="achievements-honours" class="section-title">Honours</h3>
			<span class="text-[11px] text-fg-muted">
				{earnedHonours}/{decorations.length} · decorations for the milestones behind you
			</span>
		</div>
		<div class="flex flex-wrap gap-1.5">
			{#each honours as decoration (decoration.id)}
				<span
					class="inline-flex items-center gap-1.5 rounded-sm border px-2 py-1 text-[11px] {decoration.earned
						? 'border-positive/30 bg-positive/8 text-fg'
						: 'border-line/12 bg-surface-4/40 text-fg-muted'}"
					title={decoration.earned ? `Earned ${formatDate(decoration.earnedAt!)}` : decoration.criterion}
				>
					<span aria-hidden="true" class={decoration.earned ? "" : "opacity-50"}>{decoration.emoji}</span>
					{decoration.label}
					{#if decoration.earned}
						<FluentCheckmark20Filled class="size-3 shrink-0 text-positive" />
					{:else}
						<FluentLockClosed20Filled class="size-3 shrink-0 text-fg-faint" />
					{/if}
				</span>
			{/each}
		</div>
	</section>
{/if}

{#if !hasAnything}
	<EmptyState
		icon={FluentTrophy20Filled}
		title="No milestones yet"
		subtitle="Your first post, party, unit or battle starts the board."
	>
		{#snippet actions()}
			<Button href="/" variant="primary" size="sm">Pick a next step</Button>
		{/snippet}
	</EmptyState>
{/if}

{#each groups as group (group.id)}
	<section class="space-y-3" aria-labelledby="achievements-{group.id}">
		<div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
			<h3 id="achievements-{group.id}" class="section-title">{group.label}</h3>
			<span class="text-[11px] text-fg-muted">{group.items.length} · {group.hint}</span>
		</div>
		{#if group.items.length === 0}
			<p class="panel-muted rounded-sm px-4 py-3 text-xs text-fg-muted">Nothing here yet.</p>
		{:else}
			<div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
				{#each group.items as item (item.id)}
					{@render achievementCard(item)}
				{/each}
			</div>
		{/if}
	</section>
{/each}
