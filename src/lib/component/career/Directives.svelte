<!-- Today's three directives, the streak and the state's weekly effort. Shown
     in the header panel and on the dashboard. -->
<script lang="ts">
	import FluentArrowSync from "~icons/fluent/arrow-sync-20-filled";
	import FluentCheckmark from "~icons/fluent/checkmark-circle-20-filled";
	import FluentFire from "~icons/fluent/fire-20-filled";
	import FluentPeopleTeam from "~icons/fluent/people-team-20-filled";
	import { CAREER, CAREER_KINDS, type CareerView, type DirectiveView } from "#lib/config/index.js";
	import { refreshSoon } from "#lib/live.svelte.js";
	import { toast } from "#lib/ui/toast.svelte.js";
	import { celebrate } from "#lib/utils/celebrate.js";
	import { feedback } from "#lib/utils/feedback.js";

	const { career, onnavigate }: { career: CareerView; onnavigate?: () => void } = $props();

	let busy = $state<string | null>(null);
	// Collected here but not confirmed by the next load yet.
	let collected = $state.raw<string[]>([]);
	const isDone = (directive: DirectiveView) => directive.claimed || collected.includes(directive.id);
	const done = $derived(career.directives.filter(isDone).length);
	const effort = $derived(career.effort);
	const effortReady = $derived(
		!!effort?.complete && !effort.claimed && effort.share >= CAREER.EFFORT_SHARE && !collected.includes(effort.week)
	);

	async function send(body: { do: string; slot?: number }): Promise<Record<string, number | null> | null> {
		busy = `${body.do}:${body.slot ?? ""}`;
		try {
			const res = await fetch("/api/career", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify(body)
			});
			const answer = await res.json().catch(() => null);
			if (res.ok) return answer;
			toast.error(answer?.error ?? "That didn't go through. Try again.");
		} catch {
			toast.error("No connection. Try again in a moment.");
		} finally {
			busy = null;
			refreshSoon("app:shell");
		}
		return null;
	}

	async function claim(directive: DirectiveView, row: Element | null) {
		const answer = await send({ do: "claim", slot: directive.slot });
		if (!answer) return;
		collected = [...collected, directive.id];
		celebrate(row);
		if (answer.streak) {
			feedback("win");
			toast.success(`All three done. Day ${answer.streak} of your streak: +${answer.cash?.toLocaleString()} cash.`);
		} else feedback("coin");
	}

	async function claimEffort(event: MouseEvent) {
		const target = (event.currentTarget as Element).closest(".effort");
		const answer = await send({ do: "effort" });
		if (!answer || !effort) return;
		collected = [...collected, effort.week];
		celebrate(target);
		toast.success(`Bonus drawn: +${answer.cash?.toLocaleString()} cash.`);
	}
</script>

<div class="space-y-3">
	<div class="flex items-center gap-2">
		<h3 class="font-mono text-[10px] tracking-[0.18em] text-fg-muted uppercase">Today's directives</h3>
		<span class="ml-auto flex items-center gap-1" aria-label="{done} of {career.directives.length} collected">
			{#each career.directives as directive (directive.slot)}
				<span
					class="h-1.5 w-4 rounded-full transition-colors duration-500 {isDone(directive)
						? 'bg-primary'
						: directive.progress >= directive.goal
							? 'bg-primary/50'
							: 'bg-line/25'}"
				></span>
			{/each}
		</span>
		<span
			class="flex items-center gap-0.5 text-xs font-semibold {career.streak > 0
				? career.streakAtRisk
					? 'text-fg-muted'
					: 'text-primary-fg'
				: 'text-fg-faint'}"
			title={career.streak === 0
				? "Collect all three to start a streak"
				: career.streakAtRisk
					? `${career.streak}-day streak. Collect all three today to keep it.`
					: `${career.streak}-day streak, safe until tomorrow`}
		>
			<FluentFire class="size-4 {career.streak > 0 && !career.streakAtRisk ? 'flame' : ''}" aria-hidden="true" />
			<span class="data">{career.streak}</span>
			<span class="sr-only">day streak</span>
		</span>
	</div>

	<ul class="space-y-1.5">
		{#each career.directives as directive (directive.slot)}
			{const ready = $derived(directive.progress >= directive.goal)}
			{const claimed = $derived(isDone(directive))}
			<li
				class="flex min-h-12 items-stretch overflow-hidden rounded-sm border transition-colors {ready && !claimed
					? 'border-primary/50 bg-primary/10'
					: 'border-line/15 bg-surface-4/50'}"
			>
				<a
					href={directive.href}
					onclick={onnavigate}
					class="group flex min-w-0 flex-1 items-center gap-2.5 px-3 py-2 {claimed ? 'opacity-60' : ''}"
				>
					{#if claimed}
						<FluentCheckmark class="size-5 shrink-0 text-positive" aria-hidden="true" />
					{:else}
						<span class="data w-7 shrink-0 text-center text-xs text-fg-muted" aria-hidden="true">
							{directive.progress}/{directive.goal}
						</span>
					{/if}
					<span class="min-w-0 flex-1">
						<span class="block text-sm leading-tight text-fg group-hover:text-primary-hover">{directive.title}</span>
						<span class="mt-1.5 block h-1 overflow-hidden rounded-full bg-line/20">
							<span
								class="block h-full origin-left rounded-full bg-primary transition-transform duration-700 motion-reduce:transition-none"
								style:transform="scaleX({directive.progress / directive.goal})"
							></span>
						</span>
						<span class="sr-only">{directive.progress} of {directive.goal} done</span>
					</span>
				</a>
				{#if ready && !claimed}
					<button
						type="button"
						class="press-spring min-w-20 bg-primary px-3 text-xs font-bold text-primary-content disabled:opacity-60"
						disabled={busy !== null}
						onclick={(event) => claim(directive, event.currentTarget.closest("li"))}
					>
						Collect
						<span class="block text-[10px] font-medium opacity-80">+{CAREER.DIRECTIVE_CASH}</span>
					</button>
				{:else if directive.canSwap && !claimed}
					<button
						type="button"
						class="grid w-11 shrink-0 place-items-center text-fg-faint transition-colors hover:bg-surface-7 hover:text-fg"
						disabled={busy !== null}
						onclick={() => send({ do: "swap", slot: directive.slot })}
						title="Exchange for another (once a day)"
						aria-label="Exchange “{directive.title}” for another"
					>
						<FluentArrowSync
							class="size-4 {busy === `swap:${directive.slot}` ? 'animate-spin' : ''}"
							aria-hidden="true"
						/>
					</button>
				{/if}
			</li>
		{/each}
	</ul>

	{#if effort}
		<div class="effort rounded-sm border border-line/15 bg-surface-4/50 p-3">
			<div class="flex items-center gap-2 text-xs">
				<FluentPeopleTeam class="size-4 shrink-0 text-politics-fg" aria-hidden="true" />
				<a
					href="/state/{effort.stateId}"
					onclick={onnavigate}
					class="min-w-0 truncate font-medium text-fg hover:underline"
				>
					{effort.stateName} this week
				</a>
				<span class="data ml-auto shrink-0 text-fg-muted">
					{effort.progress.toLocaleString()} / {effort.goal.toLocaleString()}
				</span>
			</div>
			<progress
				class="progress-fill mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-0 ring-1 ring-line/10"
				value={Math.min(effort.progress, effort.goal)}
				max={effort.goal}
				aria-label="Weekly effort of {effort.stateName}"
			></progress>
			{#if effortReady}
				<button
					type="button"
					class="press-spring mt-2 min-h-10 w-full rounded-sm bg-primary text-xs font-bold text-primary-content disabled:opacity-60"
					disabled={busy !== null}
					onclick={claimEffort}
				>
					Draw the bonus: +{CAREER.EFFORT_CASH.toLocaleString()} and {CAREER_KINDS.effort.xp} XP
				</button>
			{:else}
				<p class="mt-1.5 text-[11px] text-fg-muted">
					{#if effort.complete && effort.claimed}
						Complete. Your bonus is drawn.
					{:else if effort.share < CAREER.EFFORT_SHARE}
						Your part: {effort.share} of {CAREER.EFFORT_SHARE} XP needed for the {CAREER.EFFORT_CASH.toLocaleString()} bonus.
					{:else}
						Your part: {effort.share.toLocaleString()} XP. You share the bonus when everyone gets there.
					{/if}
				</p>
			{/if}
		</div>
	{/if}
</div>

<style>
	@media (prefers-reduced-motion: no-preference) {
		:global(.flame) {
			animation: flame 0.9s ease-out 2;
		}
	}
	@keyframes flame {
		40% {
			transform: scale(1.25, 1.35);
		}
	}
</style>
