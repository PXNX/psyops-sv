<!-- The wire: world news one line at a time. `bar` sits in the status bar and
     keeps turning until paused; `flash` is the phone version, which shows only
     news that arrives while the page is open and then folds away. -->
<script lang="ts">
	import { fly, slide } from "svelte/transition";
	import { prefersReducedMotion } from "svelte/motion";
	import FluentPause16Filled from "~icons/fluent/pause-16-filled";
	import FluentPlay16Filled from "~icons/fluent/play-16-filled";
	import { describeLiveEvent, liveTopic, type LiveEvent, type LiveTone } from "#lib/config/game/live.config.js";
	import { live, onLive } from "#lib/live.svelte.js";
	import { settings } from "#lib/settings.svelte.js";

	interface Props {
		mode?: "bar" | "flash";
		/** Events from before this page was opened, newest first. */
		recent?: LiveEvent[];
		selfId?: string | null;
	}

	let { mode = "bar", recent = [], selfId = null }: Props = $props();

	const TONES: Record<LiveTone, string> = {
		neutral: "bg-fg-muted",
		good: "bg-positive",
		bad: "bg-hostile",
		politics: "bg-politics",
		gold: "bg-primary"
	};
	const TURN_MS = 7_000;

	const lines = $derived.by(() => {
		const known = new Set<number>();
		return [...live.headlines, ...recent]
			.filter((event) => !known.has(event.id) && known.add(event.id))
			.map((event) => ({ id: event.id, at: event.at, line: describeLiveEvent(event) }))
			.filter((entry) => entry.line !== null)
			.slice(0, 10);
	});

	let index = $state(0);
	let held = $state(false);
	const current = $derived(lines[index % Math.max(1, lines.length)]);
	const motion = $derived(prefersReducedMotion.current ? 0 : 1);

	$effect(() => {
		if (mode !== "bar" || !settings.ambient || held || lines.length < 2) return;
		const timer = setInterval(() => (index = (index + 1) % lines.length), TURN_MS);
		return () => clearInterval(timer);
	});

	let flash = $state<LiveEvent | null>(null);
	let flashTimer: ReturnType<typeof setTimeout> | undefined;
	onLive(
		() => liveTopic.world,
		(event) => {
			index = 0;
			if (mode !== "flash" || event.actorId === selfId || !describeLiveEvent(event)) return;
			flash = event;
			clearTimeout(flashTimer);
			flashTimer = setTimeout(() => (flash = null), 4_800);
		}
	);
	$effect(() => () => clearTimeout(flashTimer));
	const flashLine = $derived(flash && describeLiveEvent(flash));
</script>

{#if mode === "bar"}
	{#if current?.line}
		<div
			class="flex min-w-0 flex-1 items-center gap-2 tracking-normal normal-case"
			role="group"
			aria-label="World wire"
			onpointerenter={() => (held = true)}
			onpointerleave={() => (held = false)}
			onfocusin={() => (held = true)}
			onfocusout={() => (held = false)}
		>
			{#if lines.length > 1}
				<button
					type="button"
					class="press-spring tap-target grid size-6 shrink-0 place-items-center rounded-sm text-fg-muted hover:bg-fg/10 hover:text-fg"
					aria-label={settings.ambient ? "Pause the wire" : "Resume the wire"}
					onclick={() => settings.setAmbient(!settings.ambient)}
				>
					{#if settings.ambient}<FluentPause16Filled class="size-3.5" />{:else}<FluentPlay16Filled
							class="size-3.5"
						/>{/if}
				</button>
			{/if}
			<div class="relative h-5 min-w-0 flex-1 overflow-hidden">
				{#key current.id}
					<a
						href={current.line.href ?? "/#wire"}
						class="absolute inset-0 flex items-center gap-2 text-fg-soft hover:text-fg"
						in:fly={{ y: 16 * motion, duration: 260 * motion }}
						out:fly={{ y: -16 * motion, duration: 200 * motion }}
					>
						<span class={["size-1.5 shrink-0 rounded-full", TONES[current.line.tone]]} aria-hidden="true"></span>
						<span class="truncate">{current.line.text}</span>
					</a>
				{/key}
			</div>
		</div>
	{/if}
{:else if flashLine}
	<a
		href={flashLine.href ?? "/"}
		class="flex min-h-10 items-center gap-2 border-b border-line/15 bg-surface-3 px-3 text-xs text-fg-soft md:hidden"
		transition:slide={{ duration: 220 * motion }}
		onclick={() => (flash = null)}
	>
		<span class={["size-1.5 shrink-0 rounded-full", TONES[flashLine.tone]]} aria-hidden="true"></span>
		<span class="truncate">{flashLine.text}</span>
	</a>
{/if}
