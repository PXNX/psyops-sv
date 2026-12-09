<!-- Typography for the long-form About pages (terms, privacy): plain
     headings, paragraphs and lists in one readable column. -->
<script lang="ts">
	import type { Snippet } from "svelte";

	let { children }: { children: Snippet } = $props();
</script>

<div
	class="max-w-2xl text-sm leading-relaxed text-fg-soft md:text-[0.95rem] [&_a]:text-primary-fg [&_a]:underline-offset-2 [&_a:hover]:underline [&_h2]:mt-10 [&_h2]:scroll-mt-20 [&_h2]:font-serif [&_h2]:text-xl [&_h2]:text-heading [&_h2:first-child]:mt-0 [&_li]:mt-1.5 [&_li]:pl-1 [&_p]:mt-3 [&_strong]:font-semibold [&_strong]:text-fg [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:marker:text-fg-faint"
>
	{@render children()}
</div>
