<!-- The domain seal of a covert operation: its icon in a ruled square, with the
     domain code (CYB / PSY) stamped in the corner. -->
<script lang="ts">
	import type { Component } from "svelte";
	import type { CovertDomain } from "#lib/config/index.js";

	interface Props {
		icon: Component;
		domain: CovertDomain;
		size?: "sm" | "md";
	}
	let { icon: Icon, domain, size = "md" }: Props = $props();

	const cyber = $derived(domain === "cyber");
</script>

<span
	class="relative grid shrink-0 place-items-center border {cyber
		? 'border-primary/40 bg-primary/10 text-primary-fg'
		: 'border-politics/40 bg-politics-bg/15 text-politics-fg'} {size === 'md' ? 'size-10' : 'size-8'}"
	aria-hidden="true"
>
	<Icon class={size === "md" ? "size-5" : "size-4"} />
	<span
		class="absolute -right-1 -bottom-1 border border-line/25 bg-surface-4 px-0.5 font-mono text-[7px] tracking-wide text-fg-muted"
	>
		{cyber ? "CYB" : "PSY"}
	</span>
</span>
