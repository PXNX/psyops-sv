<!-- src/routes/(authenticated)/(dock)/posts/[id]/+page.svelte -->
<script lang="ts">
	import ReactionBar from "#lib/component/live/ReactionBar.svelte";
	import { liveTopic } from "#lib/config/index.js";
	import { page } from "$app/state";
	import { enhance } from "$app/forms";
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import FluentHeart20Regular from "~icons/fluent/heart-20-regular";
	import FluentHeart20Filled from "~icons/fluent/heart-20-filled";
	import FluentArrowLeft20Filled from "~icons/fluent/arrow-left-20-filled";
	import FluentEdit20Filled from "~icons/fluent/edit-20-filled";
	import MdiNewspaper from "~icons/mdi/newspaper";
	import UserLink from "#lib/component/UserLink.svelte";
	import Logo from "#lib/component/Logo.svelte";
	import ShareButton from "#lib/component/ShareButton.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import { Button, IconButton } from "#lib/component/ui/index.js";
	import { celebrate } from "#lib/utils/celebrate.js";
	import { toast } from "#lib/ui/toast.svelte.js";
	import { stamp } from "#lib/component/press/time.js";
	import { dtgDate } from "#lib/utils/dtg.js";
	import SafeHtml from "#lib/component/press/SafeHtml.svelte";
	import CommentThread from "#lib/component/press/CommentThread.svelte";
	import { countUp } from "#lib/utils/count-up.js";

	const { data } = $props();

	// Optimistic like state, reset whenever another article loads into this page.
	let liked = $state<{ id: number; on: boolean; count: number } | null>(null);
	const hasUpvoted = $derived(liked?.id === data.article.id ? liked.on : data.hasUpvoted);
	const upvoteCount = $derived(liked?.id === data.article.id ? liked.count : data.article.upvoteCount);
	let isSubmitting = $state(false);
	let likeButton = $state<HTMLElement>();

	async function toggleUpvote() {
		if (isSubmitting) return;
		isSubmitting = true;

		const id = data.article.id;
		const previous = { id, on: hasUpvoted, count: upvoteCount };
		liked = { id, on: !previous.on, count: previous.count + (previous.on ? -1 : 1) };
		if (liked.on) celebrate(likeButton);

		try {
			const response = await fetch(page.url.pathname + "?/upvote", {
				method: "POST",
				headers: { "x-sveltekit-action": "true" },
				body: new FormData()
			});
			const result = await response.json();
			if (!response.ok || result.type === "error" || result.type === "failure") throw new Error(result.type);
		} catch {
			liked = previous;
			toast.error("Couldn't save your like. Please try again.");
		} finally {
			isSubmitting = false;
		}
	}

	const description = $derived(
		data.article.content
			.replace(/<[^>]*>/g, " ")
			.replace(/\s+/g, " ")
			.trim()
			.substring(0, 200)
	);

	// Folio: the volume follows the paper (or the wire), the issue is the article.
	const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
	const volume = $derived(data.article.newspaperId ? ROMAN[(data.article.newspaperId - 1) % ROMAN.length] : "IV");
	const issueNumber = $derived(String(data.article.id).padStart(4, "0"));
</script>

<svelte:head>
	<title>{data.article.title} · PsyOps</title>
	<meta name="description" content={description} />

	<!-- Open Graph -->
	<meta property="og:type" content="article" />
	<meta property="og:title" content={data.article.title} />
	<meta property="og:description" content={description} />
	<meta property="og:site_name" content="PsyOps" />
	{#if data.article.newspaperLogo || data.article.authorLogo}
		<meta property="og:image" content={data.article.newspaperLogo || data.article.authorLogo} />
	{/if}
	<meta property="article:published_time" content={new Date(data.article.createdAt).toISOString()} />
	{#if data.article.authorName}
		<meta property="article:author" content={data.article.authorName} />
	{/if}

	<!-- Twitter Card -->
	<meta name="twitter:card" content="summary" />
	<meta name="twitter:title" content={data.article.title} />
	<meta name="twitter:description" content={description} />
	{#if data.article.newspaperLogo || data.article.authorLogo}
		<meta name="twitter:image" content={data.article.newspaperLogo || data.article.authorLogo} />
	{/if}
</svelte:head>

<PageContainer maxWidth="3xl">
	<!-- Top bar -->
	<div class="flex items-center gap-2">
		<IconButton icon={FluentArrowLeft20Filled} label="Go back" variant="secondary" onclick={() => history.back()} />
		<div class="ml-auto flex items-center gap-2">
			{#if data.isAuthor}
				<Button variant="soft-amber" size="sm" href="/posts/{data.article.id}/edit" icon={FluentEdit20Filled}>
					Edit
				</Button>
			{/if}
			<ShareButton title={data.article.title} />
		</div>
	</div>

	<article class="paper rounded-sm px-5 py-6 sm:px-10 sm:py-10">
		<header class="mx-auto max-w-[42rem]">
			<!-- Masthead -->
			<div class="flex min-w-0 items-center gap-2 pb-2">
				{#if data.article.newspaperId && data.article.newspaperName}
					<a href="/newspaper/{data.article.newspaperId}" class="group flex min-w-0 items-center gap-2">
						<Logo
							src={data.article.newspaperLogo}
							alt=""
							class="size-5 shrink-0"
							placeholderIcon={MdiNewspaper}
							placeholderGradient="from-surface-6 to-surface-6"
						/>
						<span
							class="text-xs font-semibold uppercase tracking-[0.16em] text-ink-link transition-colors group-hover:text-fg truncate"
						>
							{data.article.newspaperName}
						</span>
					</a>
				{:else}
					<span class="font-mono text-[10px] uppercase tracking-[0.3em] text-fg-muted">The PsyOps Wire</span>
				{/if}
				<span class="ml-auto shrink-0 font-mono text-[9px] uppercase tracking-[0.2em] text-fg-muted">
					Printed edition
				</span>
			</div>

			<!-- Folio -->
			<div
				class="flex flex-wrap items-center gap-x-2 gap-y-0.5 border-y-[3px] border-double border-ink/30 py-1 font-mono text-[9px] uppercase tracking-[0.18em] text-fg-muted"
			>
				<span>Vol. {volume}</span>
				<span aria-hidden="true">·</span>
				<span>No. {issueNumber}</span>
				<span aria-hidden="true">·</span>
				<time datetime={new Date(data.article.createdAt).toISOString()}>
					{dtgDate(data.article.createdAt)}
				</time>
				<span class="ml-auto hidden sm:inline">Final edition · UTC</span>
			</div>

			<h1 class="mt-5 font-serif text-[2rem] sm:text-[2.75rem] leading-[1.12] text-fg break-words">
				{data.article.title}
			</h1>

			<!-- Byline -->
			<div class="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-ink/15 pt-3">
				<UserLink id={data.article.authorId} name={data.article.authorName} avatar={data.article.authorLogo} />
				<span class="ml-auto font-mono text-xs text-fg-muted">
					<time datetime={new Date(data.article.createdAt).toISOString()}>{stamp(data.article.createdAt)}</time>
					· {data.article.minutes} min
				</span>
			</div>
		</header>

		<div class="mx-auto mt-8 max-w-[42rem] sm:grid sm:grid-cols-[3.5rem_minmax(0,1fr)] sm:gap-x-6">
			<!-- Margin rail: the thin column rule beside the body -->
			<aside
				class="hidden sm:flex sm:flex-col sm:items-center sm:gap-3 sm:border-r sm:border-ink/20 sm:pr-3"
				aria-hidden="true"
			>
				<span class="font-mono text-[9px] uppercase tracking-[0.24em] text-fg-muted [writing-mode:vertical-rl]">
					The PsyOps Wire
				</span>
				<span class="mt-auto font-mono text-[9px] uppercase tracking-[0.18em] text-fg-muted">
					{data.article.minutes} min
				</span>
			</aside>

			<SafeHtml
				html={data.article.content}
				flavour={data.article.flavour}
				class="article-content drop-cap min-w-0 text-[1.0625rem] text-fg-body break-words [&_a]:text-ink-link [&_a]:underline [&_a]:underline-offset-2 [&_h1]:text-fg [&_h2]:text-fg [&_h3]:text-fg [&_h1]:font-serif [&_h2]:font-serif [&_h3]:font-serif [&_h1]:text-3xl [&_h2]:text-2xl [&_h3]:text-xl [&_hr]:my-8 [&_hr]:border-ink/20"
			/>
		</div>

		{#if data.poll}
			{const poll = $derived(data.poll)}
			<!-- Printed ballot: square boxes, mono tallies, the count in the footer -->
			<section class="animate-soft-in mx-auto mt-8 max-w-[42rem] border-2 border-ink/40 p-4 sm:p-5">
				<div class="flex items-center justify-between gap-3 border-b border-ink/30 pb-2">
					<h2 class="font-mono text-[10px] font-bold uppercase tracking-[0.24em]">Official ballot</h2>
					<span class="font-mono text-[9px] uppercase tracking-[0.16em] text-fg-muted">
						{poll.closed ? "Polls closed" : "Mark one box"}
					</span>
				</div>

				<p class="mt-3 font-serif text-xl leading-snug text-fg">{poll.question}</p>

				<div class="mt-3 divide-y divide-ink/15 border-y border-ink/15">
					{#each poll.options as option, i}
						{const pct = $derived(poll.total ? Math.round(((poll.counts[i] ?? 0) / poll.total) * 100) : 0)}
						<form
							method="POST"
							action="?/votePoll"
							use:enhance={() =>
								async ({ result, update }) => {
									toastResult(result);
									await update();
								}}
						>
							<input type="hidden" name="pollId" value={poll.id} />
							<input type="hidden" name="optionIndex" value={i} />
							<button
								type="submit"
								disabled={poll.closed}
								class="relative flex w-full items-center gap-3 overflow-hidden px-1 py-2.5 text-left text-sm transition-colors disabled:pointer-events-none disabled:opacity-50 {poll.myVote ===
								i
									? 'font-semibold text-fg'
									: 'hover:bg-ink/5'}"
							>
								<span
									class="absolute inset-y-0 left-0 bg-ink/[0.07] transition-all duration-500 motion-reduce:transition-none"
									style="width:{pct}%"
								></span>
								<span
									class="relative grid size-4 shrink-0 place-items-center border border-ink/60 font-mono text-[11px] leading-none"
									aria-hidden="true"
								>
									{poll.myVote === i ? "✕" : ""}
								</span>
								<span class="relative min-w-0 flex-1 break-words">{option}</span>
								<span class="relative shrink-0 font-mono text-[11px] tabular-nums text-fg-muted">
									{poll.counts[i] ?? 0} · {pct}%
								</span>
							</button>
						</form>
					{/each}
				</div>

				<p
					class="mt-2 flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.16em] text-fg-muted"
				>
					<span>{poll.total} ballots cast</span>
					{#if poll.myVote != null}
						<span class="truncate">Marked</span>
					{:else}
						<span>{poll.closed ? "" : "No mark yet"}</span>
					{/if}
				</p>
			</section>
		{/if}

		<!-- Reactions -->
		<footer class="mx-auto mt-10 max-w-[42rem] pt-4 border-t border-ink/20 flex items-center gap-3">
			<button
				bind:this={likeButton}
				type="button"
				onclick={toggleUpvote}
				disabled={isSubmitting}
				aria-pressed={hasUpvoted}
				aria-label={hasUpvoted ? "Remove like" : "Like"}
				class="press-spring tap-target inline-flex items-center gap-2 rounded-sm border px-3 py-1.5 text-sm font-semibold transition-colors disabled:pointer-events-none disabled:opacity-40 {hasUpvoted
					? 'bg-red-600/15 border-red-500/35 text-[var(--color-stamp)]'
					: 'border-ink/25 text-fg-body hover:border-red-500/35 hover:text-[var(--color-stamp)]'}"
			>
				{#if hasUpvoted}
					<FluentHeart20Filled class="size-4 text-[var(--color-stamp)]" />
				{:else}
					<FluentHeart20Regular class="size-4" />
				{/if}
				<span class="font-mono" use:countUp={upvoteCount}>{upvoteCount}</span>
			</button>
			<span class="text-sm text-fg-muted">{upvoteCount === 1 ? "like" : "likes"}</span>
			<ReactionBar
				subject="article:{data.article.id}"
				tally={data.reactions}
				topic={liveTopic.article(data.article.id)}
				class="ml-auto"
			/>
		</footer>

		<!-- Letters to the editor -->
		<section class="mx-auto mt-10 max-w-[42rem]">
			<div class="flex items-baseline gap-2 border-b-2 border-ink/30 pb-1">
				<h2 class="font-serif text-xl text-fg">Letters to the editor</h2>
				<span class="ml-auto font-mono text-[9px] uppercase tracking-[0.18em] text-fg-muted">
					{data.comments.length} on file
				</span>
			</div>

			<form
				method="POST"
				action="?/addComment"
				use:enhance={() =>
					async ({ result, update }) => {
						toastResult(result);
						await update();
					}}
				class="mt-3"
			>
				<label for="letter-body" class="font-mono text-[9px] uppercase tracking-[0.2em] text-fg-muted">
					Write a letter
				</label>
				<textarea
					id="letter-body"
					name="content"
					rows="3"
					maxlength="2000"
					required
					placeholder="The editor welcomes your view…"
					class="field-control mt-1 w-full rounded-sm px-3 py-2 font-serif text-[15px]"></textarea>
				<div class="mt-2 flex justify-end">
					<Button type="submit" size="sm" variant="secondary">Submit letter</Button>
				</div>
			</form>

			<CommentThread comments={data.comments} articleId={data.article.id} />
		</section>
	</article>
</PageContainer>
