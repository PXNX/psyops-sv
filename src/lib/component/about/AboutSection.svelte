<!-- One anchored section on a legal or info page, with an optional tinted icon. -->
<script lang="ts">
	import type { Component, Snippet } from "svelte";
	import { TONE_TILE, type AboutTone } from "./tone.js";

	interface Props {
		id: string;
		title: string;
		icon?: Component;
		tone?: AboutTone;
		children: Snippet;
		class?: string;
	}

	let { id, title, icon: Icon, tone = "neutral", children, class: className = "" }: Props = $props();
</script>

<section {id} class="scroll-mt-24 panel rounded-sm p-5 md:p-6 {className}">
	<h2 class="flex items-center gap-2.5 font-serif text-xl text-heading">
		{#if Icon}
			<span class="flex size-8 shrink-0 items-center justify-center rounded-sm border {TONE_TILE[tone]}">
				<Icon class="size-4" />
			</span>
		{/if}
		{title}
	</h2>
	<div class="mt-4 text-sm leading-relaxed text-fg-soft">
		{@render children()}
	</div>
</section>
