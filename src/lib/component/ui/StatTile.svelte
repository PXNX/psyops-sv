<script lang="ts">
	// A command-deck readout: one number that matters, its label, and a link
	// to where it is acted on. Shared so every dashboard and detail page reads
	// the same, instead of each screen hand-rolling its own stat card.
	import type { Component } from "svelte";

	interface Props {
		label: string;
		value: string;
		hint?: string;
		href: string;
		icon?: Component;
		tone?: "primary" | "positive" | "friendly" | "hostile" | "politics";
	}

	let { label, value, hint, href, icon: Icon, tone = "primary" }: Props = $props();

	// Literal class names so Tailwind generates them.
	const TONES: Record<string, { icon: string; edge: string }> = {
		primary: { icon: "text-primary-fg", edge: "from-primary/70" },
		positive: { icon: "text-positive", edge: "from-positive/70" },
		friendly: { icon: "text-friendly", edge: "from-friendly/70" },
		hostile: { icon: "text-red-400", edge: "from-red-500/70" },
		politics: { icon: "text-politics", edge: "from-politics/70" }
	};
	const toneClass = $derived(TONES[tone] ?? TONES.primary);
</script>

<a {href} class="panel group relative block overflow-hidden rounded-sm p-3 soft-lift sm:p-4">
	<span
		class="absolute inset-x-0 top-0 h-px bg-gradient-to-r {toneClass.edge} via-line/20 to-transparent"
		aria-hidden="true"
	></span>
	<span class="flex items-center gap-2 text-fg-muted">
		{#if Icon}
			<Icon class="size-4 shrink-0 {toneClass.icon}" />
		{/if}
		<span class="truncate text-[10px] font-bold tracking-wide uppercase">{label}</span>
	</span>
	<span class="data mt-1 block truncate text-lg font-bold text-fg transition-colors group-hover:text-primary-hover">
		{value}
	</span>
	{#if hint}
		<span class="block truncate text-[10px] text-fg-muted">{hint}</span>
	{/if}
</a>
