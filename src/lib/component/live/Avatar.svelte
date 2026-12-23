<!-- A player's face in a tight spot: their logo, or initials on a colour that
     is always the same for the same player. Decorative on its own; whoever
     uses it names the player next to it or in a label. -->
<script lang="ts">
	import { settings } from "#lib/settings.svelte.js";

	interface Props {
		id: string;
		name: string;
		logo?: string | null;
		class?: string;
	}

	let { id, name, logo = null, class: className = "size-6" }: Props = $props();

	const TONES = [
		"bg-friendly/25 text-friendly-fg",
		"bg-primary/25 text-primary-fg",
		"bg-positive/25 text-positive-fg",
		"bg-politics/25 text-politics-fg",
		"bg-hostile/25 text-hostile-fg"
	];

	let broken = $state(false);
	const tone = $derived(TONES[[...id].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7) % TONES.length]);
	const initials = $derived(
		name
			.trim()
			.split(/\s+/)
			.slice(0, 2)
			.map((word) => [...word][0]?.toUpperCase() ?? "")
			.join("") || "?"
	);
</script>

{#if logo && settings.loadImages && !broken}
	<img
		src={logo}
		alt=""
		loading="lazy"
		decoding="async"
		onerror={() => (broken = true)}
		class={["shrink-0 rounded-full object-cover", className]}
	/>
{:else}
	<span
		class={[
			"grid shrink-0 place-items-center rounded-full bg-surface-7 font-mono text-[0.625rem] leading-none font-bold",
			className
		]}
		aria-hidden="true"
	>
		<span class={["grid size-full place-items-center rounded-full", tone]}>{initials}</span>
	</span>
{/if}
