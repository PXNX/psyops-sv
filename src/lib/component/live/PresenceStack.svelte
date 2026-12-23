<!-- Who else is here: a few overlapping faces and a count, opening into the
     full list. Shows nothing while the player is alone, unless asked to. -->
<script lang="ts">
	import { flip } from "svelte/animate";
	import { scale } from "svelte/transition";
	import { prefersReducedMotion } from "svelte/motion";
	import UserLink from "#lib/component/UserLink.svelte";
	import { live, presenceAt } from "#lib/live.svelte.js";
	import Avatar from "./Avatar.svelte";

	interface Props {
		topic: string | null;
		/** What the count means: "here", "online", "listening". */
		label?: string;
		/** Faces shown before the count takes over. */
		max?: number;
		/** Also show the stack when only the player themselves is present. */
		evenAlone?: boolean;
		/** Open the list above the button (for the status bar). */
		above?: boolean;
		selfId?: string | null;
		class?: string;
	}

	let {
		topic,
		label = "here",
		max = 4,
		evenAlone = false,
		above = false,
		selfId = null,
		class: className = ""
	}: Props = $props();

	const id = $props.id();
	const present = presenceAt(() => topic);
	const faces = $derived(present.people.slice(0, max));
	const shown = $derived(
		evenAlone ? present.count > 0 : present.count > 1 || (present.count === 1 && present.people[0]?.id !== selfId)
	);
	const motion = $derived(prefersReducedMotion.current ? 0 : 220);

	let trigger = $state<HTMLButtonElement>();
	let list = $state<HTMLDivElement>();

	// Browsers without anchor positioning get the coordinates worked out here.
	function place(event: ToggleEvent) {
		if (event.newState !== "open" || !trigger || !list || CSS.supports("position-area: bottom")) return;
		const box = trigger.getBoundingClientRect();
		list.style.left = `${Math.max(8, Math.min(box.left, innerWidth - 248))}px`;
		if (above) list.style.bottom = `${innerHeight - box.top + 6}px`;
		else list.style.top = `${box.bottom + 6}px`;
	}
</script>

{#if shown}
	<button
		bind:this={trigger}
		type="button"
		popovertarget="{id}-list"
		class={["presence press-spring group", className]}
		style="--press-scale: 0.97"
		aria-label="{present.count} {label}. Show who"
	>
		<span class="flex -space-x-1.5" aria-hidden="true">
			{#each faces as person (person.id)}
				<span
					class="rounded-full ring-2 ring-surface-2"
					animate:flip={{ duration: motion }}
					in:scale={{ duration: motion, start: 0.4 }}
					out:scale={{ duration: motion / 2, start: 0.4 }}
				>
					<Avatar id={person.id} name={person.name} logo={person.logo} class="size-5" />
				</span>
			{/each}
		</span>
		<span class="data text-[11px] text-fg-soft"><b class="text-fg">{present.count}</b> {label}</span>
	</button>
	<div
		bind:this={list}
		id="{id}-list"
		popover="auto"
		onbeforetoggle={place}
		class={["presence-list panel", above ? "above" : "below"]}
	>
		<p class="section-title border-b border-line/10 px-3 py-2">
			<span class="size-1.5 rounded-full bg-positive" aria-hidden="true"></span>
			{present.count}
			{label}
		</p>
		<ul class="max-h-64 overflow-y-auto py-1">
			{#each present.people as person (person.id)}
				<li class="flex items-center gap-2 px-3 py-1.5">
					<UserLink id={person.id} name={person.name} avatar={person.logo} size="sm" class="min-w-0 flex-1" />
					{#if person.id === selfId}<span class="text-[11px] text-fg-muted">You</span>{/if}
				</li>
			{/each}
		</ul>
		{#if present.count > present.people.length}
			<p class="px-3 pb-2 text-[11px] text-fg-muted">and {present.count - present.people.length} more</p>
		{/if}
		{#if live.quiet}
			<p class="border-t border-line/10 px-3 py-2 text-[11px] text-fg-muted">You appear offline to others.</p>
		{/if}
	</div>
{/if}

<style>
	@reference "../../../app.css";

	.presence {
		@apply inline-flex min-h-8 items-center gap-2 rounded-sm px-1.5 hover:bg-fg/5 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary;
		position: relative;
	}
	/* A comfortable target on touch without a taller bar. */
	.presence::after {
		content: "";
		position: absolute;
		inset: -4px 0;
	}

	.presence-list {
		@apply w-60 p-0 text-fg shadow-xl;
		position: fixed;
		inset: auto;
		margin: 0;
	}
	.presence-list.below {
		position-area: bottom span-right;
		position-try-fallbacks: flip-inline;
		margin-top: 6px;
		transform-origin: top left;
	}
	.presence-list.above {
		position-area: top span-right;
		position-try-fallbacks: flip-inline;
		margin-bottom: 6px;
		transform-origin: bottom left;
	}
	@media (prefers-reduced-motion: no-preference) {
		.presence-list:popover-open {
			animation: presence-open 160ms ease-out both;
		}
	}
	@keyframes presence-open {
		from {
			opacity: 0;
			scale: 0.95;
		}
	}
</style>
