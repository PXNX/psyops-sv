<!-- src/lib/component/Logo.svelte -->
<script lang="ts">
	import type { Component } from "svelte";
	import FluentImage24Regular from "~icons/fluent/image-24-regular";
	import { settings } from "#lib/settings.svelte.js";

	interface Props {
		src: string | null | undefined;
		alt: string;
		class?: string;
		placeholderIcon?: Component;
		placeholderGradient?: string;
	}

	let {
		src,
		alt,
		class: className = "",
		placeholderIcon: PlaceholderIcon = FluentImage24Regular,
		placeholderGradient = "from-friendly-bg to-surface-8"
	}: Props = $props();

	let loaded = $state(false);
	let error = $state(false);
	let img: HTMLImageElement | undefined = $state();

	// One effect per instance: reset when src changes, and pick up images that
	// are already complete from cache (the region gazetteer renders 1000+ of
	// these, so every effect per instance counts).
	$effect(() => {
		void src;
		loaded = false;
		error = false;
		if (img?.complete && img.naturalHeight > 0) {
			loaded = true;
		}
	});

	const shouldShow = $derived(!!src && !error && settings.loadImages);
</script>

<div class="relative overflow-hidden {className} rounded-sm size-10">
	{#if shouldShow}
		<img
			bind:this={img}
			{src}
			{alt}
			loading="lazy"
			decoding="async"
			class="size-full object-cover transition-opacity duration-300 {loaded ? 'opacity-100' : 'opacity-0'}"
			onload={() => (loaded = true)}
			onerror={() => (error = true)}
		/>
		{#if !loaded}
			<div class="absolute inset-0 flex items-center justify-center bg-gradient-to-br {placeholderGradient}">
				<PlaceholderIcon class="size-12 motion-safe:animate-pulse text-fg/70" />
			</div>
		{/if}
	{:else}
		<div class="flex size-full items-center justify-center bg-gradient-to-br {placeholderGradient}">
			<PlaceholderIcon class="size-10 text-fg/90" />
		</div>
	{/if}
</div>
