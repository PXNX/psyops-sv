<!-- A submit button for orders that can't be called back: press and hold until
     it fills, let go to think again. The keyboard submits with one press, since
     nobody brushes past Enter by accident. -->
<script lang="ts">
	import type { ComponentProps } from "svelte";
	import { feedback } from "#lib/utils/feedback.js";
	import Button from "./Button.svelte";

	type Props = Omit<ComponentProps<typeof Button>, "type" | "href" | "onclick"> & {
		/** How long to hold, in milliseconds. */
		holdMs?: number;
	};
	const { holdMs = 900, class: className = "", children, disabled, loading, ...rest }: Props = $props();

	let holding = $state(false);
	/** A short tap says what to do instead of doing nothing. */
	let hint = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;
	let hintTimer: ReturnType<typeof setTimeout> | undefined;

	$effect(() => () => {
		clearTimeout(timer);
		clearTimeout(hintTimer);
	});

	function start(event: PointerEvent & { currentTarget: EventTarget & HTMLElement }) {
		if (event.button !== 0 || disabled || loading) return;
		const button = event.currentTarget as HTMLButtonElement;
		holding = true;
		hint = false;
		feedback("tap");
		clearTimeout(timer);
		timer = setTimeout(() => {
			holding = false;
			feedback("success");
			// The order may have become impossible while the button was held.
			if (!button.disabled) button.form?.requestSubmit(button);
		}, holdMs);
	}

	function stop(event: PointerEvent) {
		if (!holding) return;
		holding = false;
		clearTimeout(timer);
		if (event.type !== "pointerup") return;
		hint = true;
		clearTimeout(hintTimer);
		hintTimer = setTimeout(() => (hint = false), 1_600);
	}

	/** Presses of a pointer were handled above; `detail` is 0 for keys and assistive technology. */
	function click(event: MouseEvent) {
		if (event.detail > 0) event.preventDefault();
	}
</script>

<Button
	{...rest}
	type="submit"
	{disabled}
	{loading}
	class="hold relative isolate overflow-hidden select-none {holding ? 'holding' : ''} {className}"
	style="--hold: {holdMs}ms"
	title="Press and hold"
	onpointerdown={start}
	onpointerup={stop}
	onpointerleave={stop}
	onpointercancel={stop}
	oncontextmenu={(event: MouseEvent) => event.preventDefault()}
	onclick={click}
>
	{#if hint}Hold to confirm{:else}{@render children?.()}{/if}
</Button>

<style>
	:global(.hold) {
		touch-action: manipulation;
		-webkit-touch-callout: none;
	}
	:global(.hold)::before {
		content: "";
		position: absolute;
		inset: 0;
		z-index: -1;
		background: color-mix(in oklab, currentColor 32%, transparent);
		transform: scaleX(0);
		transform-origin: left;
		transition: transform 0.18s ease-out;
	}
	/* The fill is the control's only progress display, so it also runs with reduced motion. */
	:global(.hold.holding)::before {
		transform: scaleX(1);
		transition: transform var(--hold) linear !important;
	}
</style>
