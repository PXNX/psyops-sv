<!-- src/lib/component/press/ArticleCard.svelte -->
<!-- One story, set like a printed page: a dateline kicker, a serif headline,
     the deck, then the byline and the reader tally. The whole story opens the
     article; the newspaper and author links sit above that overlay link.
     `variant` picks the front-page lead, a ruled column item, or the plain
     dispatch card used in lists. -->
<script lang="ts" module>
	export interface CardArticle {
		id: number;
		title: string;
		excerpt?: string | null;
		cover?: string | null;
		minutes?: number | null;
		createdAt: Date | string;
		authorId?: string | null;
		authorName?: string | null;
		authorLogo?: string | null;
		newspaperId?: number | null;
		newspaperName?: string | null;
		newspaperLogo?: string | null;
		upvoteCount: number;
		/** Reader comments, when the feed supplies it. */
		commentCount?: number;
		own?: boolean;
		flavour?: string | null;
	}
</script>

<script lang="ts">
	import FluentHeart20Filled from "~icons/fluent/heart-20-filled";
	import FluentHeart20Regular from "~icons/fluent/heart-20-regular";
	import FluentChat20Regular from "~icons/fluent/chat-20-regular";
	import MdiNewspaper from "~icons/mdi/newspaper";
	import Logo from "#lib/component/Logo.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import { stamp } from "./time";
	import { POST_FLAVOURS, type PostFlavourId } from "#lib/config/index.js";

	interface Props {
		article: CardArticle;
		liked?: boolean;
		/** Bigger headline and a longer excerpt, for the top story. */
		lead?: boolean;
		/** Hide the newspaper line, e.g. on that newspaper's own front page. */
		showNewspaper?: boolean;
		class?: string;
		/** Front-page lead, ruled column item, or the default dispatch card. */
		variant?: "lead" | "column" | "default";
	}

	let {
		article,
		liked = false,
		lead = false,
		showNewspaper = true,
		class: className = "",
		variant = "default"
	}: Props = $props();

	const layout = $derived(variant === "default" && lead ? "lead" : variant);
	const flavour = $derived(article.flavour ? POST_FLAVOURS[article.flavour as PostFlavourId] : null);
	const created = $derived(new Date(article.createdAt));
	// A long excerpt runs as a deck (first sentence) over the drop-cap body;
	// a short one keeps the whole text as the body and the standfirst as deck.
	const leadDeck = $derived.by(() => {
		const text = article.excerpt?.trim() ?? "";
		const split = text.match(/^(.{24,180}?[.!?])\s+([\s\S]+)$/);
		return split ? { line: split[1], body: split[2] } : { line: null, body: text };
	});
	const standfirst = $derived(
		`${showNewspaper && article.newspaperName ? `Special to ${article.newspaperName}` : "Staff report"} · ${article.minutes ?? 1} min read`
	);
</script>

{#snippet kicker()}
	<div class="flex min-w-0 items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-fg-muted">
		{#if flavour}
			<span class="shrink-0 text-primary-fg">{flavour.emoji} {flavour.label}</span>
			<span class="shrink-0 text-fg-faint" aria-hidden="true">/</span>
		{/if}
		{#if showNewspaper && article.newspaperId && article.newspaperName}
			<a
				href="/newspaper/{article.newspaperId}"
				class="relative z-10 inline-flex min-w-0 items-center gap-1.5 font-semibold text-friendly transition-colors hover:text-friendly-fg"
			>
				<Logo
					src={article.newspaperLogo}
					alt=""
					class="size-3.5 shrink-0"
					placeholderIcon={MdiNewspaper}
					placeholderGradient="from-surface-6 to-surface-6"
				/>
				<span class="truncate">{article.newspaperName}</span>
			</a>
		{:else}
			<span class="shrink-0">{showNewspaper ? "The Wire" : "Staff report"}</span>
		{/if}
		<time class="ml-auto shrink-0" datetime={created.toISOString()}>{stamp(article.createdAt)}</time>
	</div>
{/snippet}

{#snippet tally()}
	<span class="inline-flex items-center gap-2.5 font-mono text-[10px] tabular-nums text-fg-muted">
		{#if article.minutes}
			<span class="hidden min-[400px]:inline">{article.minutes} min</span>
		{/if}
		<span class="inline-flex items-center gap-1 {liked ? 'text-red-300' : ''}" aria-label="{article.upvoteCount} likes">
			{#if liked}
				<FluentHeart20Filled class="size-3 text-red-400" />
			{:else}
				<FluentHeart20Regular class="size-3" />
			{/if}
			{article.upvoteCount}
		</span>
		{#if article.commentCount != null}
			<span class="inline-flex items-center gap-1" aria-label="{article.commentCount} letters">
				<FluentChat20Regular class="size-3" />
				{article.commentCount}
			</span>
		{/if}
	</span>
{/snippet}

{#if layout === "lead"}
	<article class="group relative min-w-0 {className}">
		{#if article.cover}
			<figure class="mb-4 border border-line/15 p-1">
				<div class="aspect-[16/7] overflow-hidden bg-surface-4">
					<img src={article.cover} alt="" loading="lazy" decoding="async" class="size-full object-cover" />
				</div>
			</figure>
		{/if}

		{@render kicker()}

		<h2
			class="mt-2 font-serif text-[1.85rem] leading-[1.04] tracking-tight text-fg transition-colors group-hover:text-friendly-fg sm:text-[2.6rem] break-words"
		>
			<a href="/posts/{article.id}" class="after:absolute after:inset-0 after:content-['']">{article.title}</a>
		</h2>

		{#if article.excerpt || standfirst}
			<p class="lead-deck mt-3 font-serif text-base italic leading-snug text-fg-soft sm:text-lg">
				{leadDeck.line ?? standfirst}
			</p>
		{/if}
		{#if leadDeck.body}
			<p class="lead-body mt-2 text-[15px] leading-relaxed text-fg-soft sm:text-[17px]">
				{leadDeck.body}
			</p>
		{/if}

		<div class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line/15 pt-2">
			<UserLink
				id={article.authorId}
				name={article.authorName}
				avatar={article.authorLogo}
				size="xs"
				class="relative z-10 min-w-0 shrink"
			/>
			<span
				class="ml-auto flex shrink-0 items-center gap-3 font-mono text-[9px] uppercase tracking-[0.14em] text-fg-muted"
			>
				<span>Staff report</span>
				{@render tally()}
			</span>
		</div>
	</article>
{:else if layout === "column"}
	<article class="group relative min-w-0 border-b border-line/15 pb-4 {className}">
		{@render kicker()}

		<h3
			class="mt-1.5 font-serif text-lg leading-snug tracking-tight text-fg transition-colors group-hover:text-friendly-fg break-words"
		>
			<a href="/posts/{article.id}" class="after:absolute after:inset-0 after:content-['']">{article.title}</a>
		</h3>

		{#if article.excerpt}
			<p class="mt-1 line-clamp-3 text-[13px] leading-snug text-fg-soft">{article.excerpt}</p>
		{/if}

		<div class="mt-2 flex items-center gap-2">
			<UserLink
				id={article.authorId}
				name={article.authorName}
				avatar={article.authorLogo}
				size="xs"
				class="relative z-10 min-w-0 shrink"
			/>
			<span class="ml-auto shrink-0">{@render tally()}</span>
		</div>
	</article>
{:else}
	<article
		class="group panel-interactive relative overflow-hidden rounded-sm {article.own
			? 'border-friendly/35'
			: ''} {className}"
	>
		<div class="flex flex-col gap-1.5 p-3 sm:p-4">
			{@render kicker()}

			<h2
				class="font-serif text-lg leading-snug tracking-tight text-fg transition-colors group-hover:text-friendly-fg break-words"
			>
				<a href="/posts/{article.id}" class="after:absolute after:inset-0 after:content-['']">{article.title}</a>
			</h2>

			{#if article.excerpt}
				<p class="line-clamp-2 text-sm leading-relaxed text-fg-soft">{article.excerpt}</p>
			{/if}
		</div>

		<div class="flex items-center gap-3 border-t border-line/10 px-3 py-2 sm:px-4">
			<UserLink
				id={article.authorId}
				name={article.authorName}
				avatar={article.authorLogo}
				size="xs"
				class="relative z-10 min-w-0 shrink"
			/>
			<span class="ml-auto shrink-0">{@render tally()}</span>
		</div>
	</article>
{/if}

<style>
	/* The lead's body starts with a serif initial sunk into two lines, on the
	   console as well as on paper (so it follows the text colour, not the ink
	   token that the paper-only `drop-cap` utility uses). */
	.lead-body::first-letter {
		float: left;
		margin: 0.08em 0.1em 0 0;
		font-family: var(--font-serif);
		font-size: 3.4em;
		line-height: 0.78;
		color: inherit;
	}
</style>
