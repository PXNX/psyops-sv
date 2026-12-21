<!-- Typography for the long-form About pages (terms, privacy): one readable
     column, clauses numbered like a printed instrument, a drop-cap opening
     paragraph and the closing line set as a footnote. -->
<script lang="ts">
	import type { Snippet } from "svelte";

	let { children }: { children: Snippet } = $props();
</script>

<div
	class="prose-body max-w-2xl text-sm leading-relaxed text-fg-soft md:text-[0.95rem] [&_a]:text-primary-fg [&_a]:underline-offset-2 [&_a:hover]:underline [&_h2]:mt-10 [&_h2]:scroll-mt-20 [&_h2]:font-serif [&_h2]:text-xl [&_h2]:text-heading [&_h2:first-child]:mt-0 [&_li]:mt-1.5 [&_li]:pl-1 [&_p]:mt-3 [&_strong]:font-semibold [&_strong]:text-fg [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:marker:text-fg-faint"
>
	{@render children()}
</div>

<style>
	.prose-body {
		counter-reset: clause;
	}
	.prose-body :global(h2) {
		counter-increment: clause;
	}
	.prose-body :global(h2)::before {
		content: "§" counter(clause);
		margin-right: 0.6em;
		font-family: var(--font-mono);
		font-size: 0.62em;
		font-weight: 400;
		letter-spacing: 0.08em;
		color: var(--color-fg-faint);
		vertical-align: 0.14em;
	}
	.prose-body :global(h2)::after {
		content: "";
		display: block;
		width: 2.5rem;
		margin-top: 0.4rem;
		border-top: 1px solid color-mix(in oklab, var(--color-line) 30%, transparent);
	}
	.prose-body :global(p:first-of-type)::first-letter {
		float: left;
		margin: 0.08em 0.09em 0 0;
		font-family: var(--font-serif);
		font-size: 3.4em;
		line-height: 0.78;
		color: var(--color-fg);
	}
	.prose-body > :global(p:last-child) {
		margin-top: 2.5rem;
		padding-top: 0.75rem;
		border-top: 1px solid color-mix(in oklab, var(--color-line) 20%, transparent);
		font-family: var(--font-mono);
		font-size: 0.7rem;
		line-height: 1.7;
		letter-spacing: 0.02em;
		color: var(--color-fg-muted);
	}
</style>
