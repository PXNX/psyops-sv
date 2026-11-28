<!-- src/lib/component/press/SafeHtml.svelte -->
<!-- Renders an article body as sanitised HTML. External links are held back
     behind a confirmation sheet, and the user's "load images" preference is
     respected. -->
<script lang="ts">
	import { settings } from "#lib/settings.svelte.js";
	import { POST_FLAVOURS, type PostFlavourId } from "#lib/config/index.js";
	import { sanitizeArticleHtml } from "#lib/utils/safe-html.js";
	import { splitDiagrams } from "#lib/utils/post-diagrams.js";
	import Mermaid from "#lib/component/Mermaid.svelte";
	import YouTubeEmbed from "#lib/component/press/YouTubeEmbed.svelte";
	import LinkPreview from "#lib/component/LinkPreview.svelte";
	import ExternalLinkWarning from "#lib/component/ExternalLinkWarning.svelte";

	interface Props {
		html: string;
		/** Optional presentation style stored as a marker in the article body. */
		flavour?: PostFlavourId | null;
		class?: string;
	}

	let { html, flavour = null, class: className = "" }: Props = $props();
	const flavourInfo = $derived(flavour ? POST_FLAVOURS[flavour] : null);

	const safeHtml = $derived(sanitizeArticleHtml(html, { loadImages: settings.loadImages }));
	const segments = $derived(splitDiagrams(safeHtml));

	let pendingLink = $state<string | null>(null);
	let warningOpen = $state(false);

	function handleClick(event: MouseEvent) {
		const target = event.target as HTMLElement | null;
		const anchor = target?.closest("a");
		if (!anchor) return;

		const href = anchor.getAttribute("href");
		if (!href) return;

		let url: URL;
		try {
			url = new URL(href, window.location.origin);
		} catch {
			return;
		}
		// Let the browser handle mailto:, tel:, in-page anchors and our own routes.
		if (url.protocol !== "http:" && url.protocol !== "https:") return;
		if (url.origin === window.location.origin) return;

		event.preventDefault();
		pendingLink = href;
		warningOpen = true;
	}

	// An action keeps the click handler off the declarative markup, which also
	// avoids a11y warnings for the {|@html} wrapper.
	function externalLinks(node: HTMLElement) {
		node.addEventListener("click", handleClick);
		return {
			destroy() {
				node.removeEventListener("click", handleClick);
			}
		};
	}
</script>

<div
	class="flavour-frame {className}"
	class:flavoured={!!flavourInfo}
	class:press_release={flavour === "press_release"}
	class:leaked_dossier={flavour === "leaked_dossier"}
	class:field_report={flavour === "field_report"}
	class:satire={flavour === "satire"}
	use:externalLinks
>
	{#if flavourInfo}
		<div class="flavour-badge" aria-label="Dispatch style: {flavourInfo.label}">
			<span aria-hidden="true">{flavourInfo.emoji}</span>
			<span>{flavourInfo.label}</span>
		</div>
	{/if}
	{#each segments as segment}
		{#if segment.kind === "html"}
			{@html segment.html}
		{:else if segment.kind === "mermaid"}
			<Mermaid chart={segment.chart} />
		{:else if segment.kind === "youtube"}
			<YouTubeEmbed id={segment.id} />
		{:else}
			{@html segment.html}
			<LinkPreview href={segment.href} />
		{/if}
	{/each}
</div>

<ExternalLinkWarning bind:open={warningOpen} url={pendingLink ?? ""} />

<style>
	@reference "../../../app.css";

	/* Flavour frames are deliberately quiet: the writing stays the point. */
	.flavour-frame.flavoured {
		@apply relative mt-4 rounded-sm border border-line/20 px-4 py-3 sm:px-6 sm:py-5;
	}
	.flavour-badge {
		@apply mb-5 inline-flex items-center gap-1.5 rounded-sm border border-primary/25 bg-primary/8 px-2 py-1 text-[10px] uppercase tracking-[0.16em] text-primary-fg;
	}
	.flavour-frame.leaked_dossier {
		@apply border-politics/30 bg-surface-3/60;
		background-image: repeating-linear-gradient(115deg, transparent 0 18px, rgba(255, 226, 122, 0.025) 19px 20px);
	}
	.flavour-frame.field_report {
		@apply border-friendly/25 bg-friendly-bg/8;
	}
	.flavour-frame.satire {
		@apply border-politics/25 italic;
	}

	/* Inserted by the sanitizer when the reader has images turned off. */
	:global(.article-image-placeholder) {
		display: block;
		margin: 1.5rem 0;
		padding: 1.5rem;
		border: 1px dashed var(--color-line);
		border-radius: 0.25rem;
		background: var(--color-surface-4);
		color: var(--color-fg-muted);
		font-size: 0.85rem;
		font-family: var(--font-mono, monospace);
		text-align: center;
	}
</style>
