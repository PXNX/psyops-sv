<!-- Reactions under a message, an article or a battle. A press counts at once
     and is taken back if the server says no; other players' presses arrive
     over the live link. -->
<script lang="ts">
	import { fly } from "svelte/transition";
	import { prefersReducedMotion } from "svelte/motion";
	import FluentEmojiAdd20Regular from "~icons/fluent/emoji-add-20-regular";
	import { REACTIONS, type ReactionTally } from "#lib/config/game/social.config.js";
	import { onLive } from "#lib/live.svelte.js";
	import { toast } from "#lib/ui/toast.svelte.js";
	import { feedback } from "#lib/utils/feedback.js";

	interface Props {
		/** e.g. "article:12". */
		subject: string;
		tally: ReactionTally | undefined;
		/** Topic the reaction is announced on, when the page doesn't already pass updates down. */
		topic?: string | null;
		size?: "sm" | "md";
		/** Take no room until someone has reacted; `press` still works from outside. */
		hideEmpty?: boolean;
		class?: string;
	}

	let { subject, tally, topic = null, size = "md", hideEmpty = false, class: className = "" }: Props = $props();

	let picking = $state(false);
	let busy = $state(false);
	/**
	 * What this browser knows on top of the loaded page: own presses and live
	 * news. It holds for the tally it was built on, so fresh page data replaces
	 * it, while a refresh of anything else on the page leaves it alone.
	 */
	let news = $state.raw<{ subject: string; base: ReactionTally | undefined; tally: ReactionTally } | null>(null);
	let landed = $state<string | null>(null);

	const heard = $derived(news && news.subject === subject && news.base === tally ? news.tally : null);
	const current = $derived(heard ?? tally ?? { counts: {}, mine: [] });
	const hear = (next: ReactionTally) => (news = { subject, base: tally, tally: next });
	const visible = $derived(REACTIONS.filter((reaction) => (current.counts[reaction.id] ?? 0) > 0));
	const motion = $derived(prefersReducedMotion.current ? 0 : 1);

	onLive(
		() => topic,
		(event) => {
			if (event.kind !== "reaction" || event.data.subject !== subject || busy) return;
			hear({ counts: event.data.counts as Record<string, number>, mine: current.mine });
		}
	);

	export async function press(kind: string) {
		if (busy) return;
		picking = false;
		busy = true;
		const before = current;
		const had = before.mine.includes(kind);
		hear({
			counts: { ...before.counts, [kind]: Math.max(0, (before.counts[kind] ?? 0) + (had ? -1 : 1)) },
			mine: had ? before.mine.filter((id) => id !== kind) : [...before.mine, kind]
		});
		if (!had) {
			landed = kind;
			feedback("tap");
		}
		try {
			const response = await fetch("/api/reactions", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ subject, kind })
			});
			const answer = await response.json();
			if (!response.ok) throw new Error(answer.error ?? "Reaction not saved");
			hear(answer as ReactionTally);
		} catch (err) {
			hear(before);
			toast.error(err instanceof Error ? err.message : "Reaction not saved");
		} finally {
			busy = false;
		}
	}
</script>

{#if !hideEmpty || visible.length > 0}
	<div class={["flex flex-wrap items-center gap-1", size, className]} role="group" aria-label="Reactions">
		{#each visible as reaction (reaction.id)}
			{const mine = $derived(current.mine.includes(reaction.id))}
			<button
				type="button"
				class={["chip press-spring", { mine }]}
				aria-pressed={mine}
				aria-label="{reaction.label}, {current.counts[reaction.id]}"
				title={reaction.label}
				onclick={() => press(reaction.id)}
			>
				<span
					class={{ "animate-pop-in": landed === reaction.id }}
					onanimationend={() => (landed = null)}
					aria-hidden="true">{reaction.emoji}</span
				>
				<span class="data">{current.counts[reaction.id]}</span>
			</button>
		{/each}
		<button
			type="button"
			class="chip press-spring add"
			aria-label={picking ? "Close reactions" : "Add a reaction"}
			aria-expanded={picking}
			onclick={() => (picking = !picking)}
		>
			<FluentEmojiAdd20Regular class={size === "sm" ? "size-4" : "size-5"} />
		</button>
		{#if picking}
			<div
				class="flex items-center gap-0.5 rounded-sm border border-line/15 bg-surface-2 px-1"
				in:fly={{ x: -8, duration: 140 * motion }}
			>
				{#each REACTIONS as reaction (reaction.id)}
					<button
						type="button"
						class="press-spring grid size-9 place-items-center rounded-sm text-lg hover:bg-fg/10"
						aria-label={reaction.label}
						title={reaction.label}
						onclick={() => press(reaction.id)}
					>
						{reaction.emoji}
					</button>
				{/each}
			</div>
		{/if}
	</div>
{/if}

<style>
	@reference "../../../app.css";

	.chip {
		@apply relative inline-flex items-center gap-1.5 rounded-full border border-line/15 bg-surface-2 px-2.5 text-xs text-fg-soft hover:border-line/40 hover:text-fg;
		min-height: 2rem;
	}
	.chip::after {
		content: "";
		position: absolute;
		inset: -4px 0;
	}
	.sm .chip {
		@apply px-2 text-[11px];
		min-height: 1.5rem;
	}
	.sm .chip::after {
		inset: -8px -2px;
	}
	.chip.mine {
		@apply border-primary/60 bg-primary/15 text-fg;
	}
	.chip.add {
		@apply text-fg-muted;
	}
</style>
