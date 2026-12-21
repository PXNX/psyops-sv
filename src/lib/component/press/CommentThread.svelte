<!-- One letter to the editor with its replies. Replies nest as indented
     margin notes until a sensible depth. -->
<script lang="ts">
	import { enhance } from "$app/forms";
	import { page } from "$app/state";
	import UserLink from "#lib/component/UserLink.svelte";
	import { Button, IconButton } from "#lib/component/ui/index.js";
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import BottomSheet from "#lib/component/BottomSheet.svelte";
	import FluentMore20Filled from "~icons/fluent/more-20-filled";
	import FluentLink20Filled from "~icons/fluent/link-20-filled";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import { REPORT_REASONS } from "#lib/component/report/reasons.js";
	import { stamp } from "./time.js";

	export interface CommentNode {
		id: number;
		content: string;
		createdAt: Date | string;
		authorId: string;
		authorName: string | null;
		parentId: number | null;
		votes: number;
		hasVoted: boolean;
		replies?: CommentNode[];
	}

	let { comments, articleId }: { comments: CommentNode[]; articleId: number } = $props();

	let replyingTo = $state<number | null>(null);
	let sheetComment = $state<CommentNode | null>(null);
	let sheetOpen = $state(false);

	// Closing the sheet clears the comment it was showing.
	$effect(() => {
		if (!sheetOpen) sheetComment = null;
	});
	let violationType = $state("");
	let description = $state("");
	let copied = $state(false);

	const enhanceToast =
		() =>
		async ({ result, update }: { result: any; update: () => Promise<void> }) => {
			toastResult(result);
			await update();
			replyingTo = null;
		};

	function nest(list: CommentNode[]): CommentNode[] {
		const byParent = new Map<number | null, CommentNode[]>();
		for (const c of list) {
			const bucket = byParent.get(c.parentId) ?? [];
			bucket.push(c);
			byParent.set(c.parentId, bucket);
		}
		const build = (parent: number | null): CommentNode[] =>
			(byParent.get(parent) ?? []).map((c) => ({ ...c, replies: build(c.id) }));
		return build(null);
	}
	const tree = $derived(nest(comments));

	async function copyLink(comment: CommentNode) {
		try {
			await navigator.clipboard.writeText(`${page.url.origin}/posts/${articleId}#comment-${comment.id}`);
			copied = true;
			setTimeout(() => (copied = false), 1500);
		} catch {
			copied = false;
		}
	}
</script>

{#snippet node(comment: CommentNode, depth: number)}
	<article
		id="comment-{comment.id}"
		class="letter animate-soft-in {depth > 0
			? 'ml-4 border-l border-ink/20 pl-3 sm:ml-8 sm:pl-4'
			: 'border-b border-ink/15 pb-4'}"
	>
		<div
			class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-mono text-[9px] uppercase tracking-[0.14em] text-fg-muted"
		>
			<UserLink id={comment.authorId} name={comment.authorName ?? "Reader"} size="xs" plain />
			<span aria-hidden="true">·</span>
			<span>{stamp(comment.createdAt)}</span>
			<span class="ml-auto shrink-0">No. {comment.id}</span>
			<IconButton
				icon={FluentMore20Filled}
				label="Comment options"
				size="xs"
				shape="square"
				variant="ghost"
				onclick={() => {
					sheetComment = comment;
					sheetOpen = true;
					violationType = "";
					description = "";
				}}
			/>
		</div>

		<p class="mt-1.5 whitespace-pre-wrap font-serif text-[15px] leading-relaxed text-fg-body">
			{comment.content}
		</p>

		<div class="mt-1.5 flex items-center gap-3 font-mono text-[9px] uppercase tracking-[0.14em] text-fg-muted">
			<form method="POST" action="?/commentVote" use:enhance={enhanceToast}>
				<input type="hidden" name="commentId" value={comment.id} />
				<button
					type="submit"
					class="press-spring inline-flex items-center gap-1 border px-1.5 py-0.5 transition-colors {comment.hasVoted
						? 'border-ink/50 bg-ink/10 text-fg'
						: 'border-ink/25 hover:border-ink/45 hover:text-fg'}"
				>
					▲ {comment.votes}
				</button>
			</form>
			<button
				type="button"
				class="transition-colors hover:text-fg"
				onclick={() => (replyingTo = replyingTo === comment.id ? null : comment.id)}>Reply</button
			>
		</div>

		{#if replyingTo === comment.id}
			<form
				method="POST"
				action="?/addComment"
				use:enhance={enhanceToast}
				class="mt-2 flex gap-2 border-l border-ink/25 pl-3"
			>
				<input type="hidden" name="parentId" value={comment.id} />
				<input
					name="content"
					required
					maxlength="2000"
					placeholder="Write a reply…"
					class="field-control min-w-0 flex-1 rounded-sm px-2 py-1.5 font-serif text-xs"
				/>
				<Button type="submit" size="xs">Reply</Button>
			</form>
		{/if}

		{#if comment.replies?.length}
			<div class="mt-3 space-y-3">
				{#each comment.replies as reply (reply.id)}
					{@render node(reply, depth + 1)}
				{/each}
			</div>
		{/if}
	</article>
{/snippet}

{#if comments.length === 0}
	<p class="mt-3 font-serif text-sm italic text-fg-muted">The editor has received no letters yet.</p>
{:else}
	<div class="mt-4 space-y-4">
		{#each tree as comment (comment.id)}
			{@render node(comment, 0)}
		{/each}
	</div>
{/if}

<BottomSheet bind:open={sheetOpen} title="Comment options">
	{#if sheetComment}
		<div class="space-y-3">
			<p class="text-xs text-fg-muted line-clamp-3">“{sheetComment.content}”</p>
			<Button variant="secondary" block icon={FluentLink20Filled} onclick={() => copyLink(sheetComment!)}>
				{copied ? "Link copied" : "Copy link to comment"}
			</Button>
			<form method="POST" action="?/reportComment" use:enhance={enhanceToast} class="space-y-2">
				<input type="hidden" name="commentId" value={sheetComment.id} />
				<label class="block">
					<span class="field-label">Reason *</span>
					<select
						name="violationType"
						bind:value={violationType}
						required
						class="field-control mt-1 w-full rounded-sm px-3 py-2 text-sm"
					>
						<option value="" disabled>Select a reason</option>
						{#each REPORT_REASONS as r}
							<option value={r.value}>{r.label}</option>
						{/each}
					</select>
				</label>
				<label class="block">
					<span class="field-label">Additional details (optional)</span>
					<textarea
						name="description"
						rows="3"
						maxlength="500"
						bind:value={description}
						placeholder="Provide any additional context…"
						class="field-control mt-1 w-full rounded-sm px-3 py-2 text-sm"></textarea>
				</label>
				<Button type="submit" size="sm" variant="ghost" icon={FluentFlag20Filled} disabled={!violationType}
					>Report to moderators</Button
				>
			</form>
		</div>
	{/if}
</BottomSheet>
