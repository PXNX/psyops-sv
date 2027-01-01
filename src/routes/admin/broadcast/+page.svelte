<script lang="ts">
	import { vanish } from "#lib/utils/motion.js";
	import { enhance } from "$app/forms";
	import { confirmSubmit } from "#lib/ui/confirm-submit.js";
	import FluentMegaphone20Filled from "~icons/fluent/megaphone-20-filled";
	import FluentSend20Filled from "~icons/fluent/send-20-filled";
	import FluentWarning20Filled from "~icons/fluent/warning-20-filled";
	import FluentInfo20Filled from "~icons/fluent/info-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import { Button } from "#lib/component/ui/index.js";

	import { formatDateTime } from "#lib/utils/formatting.js";

	const { data, form } = $props();
	// The active broadcast already has its own panel above.
	const recent = $derived(data.recentBroadcasts.filter((broadcast) => !broadcast.isActive));

	let subject = $state("");
	let content = $state("");
	let isSubmitting = $state(false);
	let showConfirmation = $state(false);

	function resetForm() {
		subject = "";
		content = "";
		showConfirmation = false;
	}
</script>

<PageContainer maxWidth="4xl">
	<PageHeader
		title="Global broadcast"
		subtitle="Publish a broadcast visible on every user's dashboard."
		icon={FluentMegaphone20Filled}
		documentTitle="Global broadcast · Admin"
	/>

	{#if data.activeBroadcast}
		<div class="rounded-sm border border-primary/35 bg-primary/12 p-5">
			<div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
				<div class="min-w-0 flex-1">
					<div class="mb-2 flex items-center gap-2">
						<FluentMegaphone20Filled class="size-5 shrink-0 text-primary-fg" />
						<h2 class="font-semibold text-primary-fg">Active broadcast</h2>
					</div>
					<h3 class="mb-1 text-lg font-bold text-fg break-words">{data.activeBroadcast.title}</h3>
					<p class="text-sm whitespace-pre-wrap text-fg-soft break-words">{data.activeBroadcast.content}</p>
					<p class="mt-2 text-xs text-fg-muted break-words">
						By {data.activeBroadcast.issuer?.profile?.name || "Admin"} · {formatDateTime(
							data.activeBroadcast.createdAt
						)}
					</p>
				</div>
				<form
					method="POST"
					action="?/revokeBroadcast"
					use:enhance
					use:confirmSubmit={{
						title: "Revoke this broadcast?",
						body: "It will immediately disappear from all users' dashboards.",
						danger: true
					}}
					class="shrink-0"
				>
					<input type="hidden" name="broadcastId" value={data.activeBroadcast.id} />
					<Button type="submit" variant="soft-red" size="sm" icon={FluentDismiss20Filled}>Revoke</Button>
				</form>
			</div>
		</div>
	{/if}

	<div class="panel rounded-sm p-5">
		<h2 class="section-title mb-4">New broadcast</h2>
		<form
			method="POST"
			action="?/sendBroadcast"
			use:enhance={() => {
				isSubmitting = true;
				return async ({ result, update }) => {
					isSubmitting = false;
					if (result.type === "success") {
						resetForm();
					}
					await update();
				};
			}}
		>
			<div class="space-y-4">
				<div>
					<label for="broadcastSubject" class="field-label flex items-center justify-between gap-2">
						<span>Subject</span>
						<span class="font-mono text-xs font-normal text-fg-muted">{subject.length}/200</span>
					</label>
					<input
						type="text"
						id="broadcastSubject"
						name="subject"
						bind:value={subject}
						placeholder="Enter broadcast subject..."
						maxlength="200"
						class="field-control w-full rounded-sm px-3 py-2.5"
						required
						disabled={isSubmitting}
					/>
				</div>

				<div>
					<label for="broadcastContent" class="field-label flex items-center justify-between gap-2">
						<span>Message</span>
						<span class="font-mono text-xs font-normal text-fg-muted">{content.length}/2000</span>
					</label>
					<textarea
						id="broadcastContent"
						name="content"
						bind:value={content}
						placeholder="Enter your broadcast message..."
						rows="8"
						maxlength="2000"
						class="field-control w-full rounded-sm px-3 py-2.5 text-sm"
						required
						disabled={isSubmitting}></textarea>
				</div>

				{#if subject || content}
					<div class="panel-muted rounded-sm px-4 py-3">
						<div class="flex flex-wrap items-center gap-2">
							<FluentInfo20Filled class="size-4 shrink-0 text-friendly" />
							<h3 class="text-xs font-semibold text-fg-soft">Preview</h3>
							{#if subject}<span class="min-w-0 text-xs text-fg break-words">{subject}</span>{/if}
							{#if content}
								<span class="ml-auto shrink-0 font-mono text-[10px] text-fg-faint">{content.length}/2000</span>
							{/if}
						</div>
						{#if content}
							<p class="mt-1 line-clamp-2 text-xs whitespace-pre-wrap text-fg-muted break-words">{content}</p>
						{/if}
					</div>
				{/if}

				{#if form?.error}
					<div
						class="flex items-start gap-3 rounded-sm border border-red-500/30 bg-red-600/10 p-4 text-red-300"
						role="alert"
					>
						<FluentWarning20Filled class="mt-0.5 size-5 shrink-0" />
						<p class="min-w-0 break-words">{form.error}</p>
					</div>
				{/if}

				{#if form?.success}
					<div
						class="flex items-start gap-3 rounded-sm border border-positive/30 bg-positive-bg/18 p-4 text-positive-fg"
						role="status"
					>
						<FluentSend20Filled class="mt-0.5 size-5 shrink-0" />
						<p class="min-w-0 break-words">{form.message}</p>
					</div>
				{/if}

				<label class="panel-muted flex cursor-pointer items-start gap-3 rounded-sm p-4">
					<input type="checkbox" bind:checked={showConfirmation} class="checkbox checkbox-error mt-0.5 shrink-0" />
					<span class="min-w-0 text-sm text-fg-soft break-words">
						I confirm this broadcast should be shown to all users
						{#if data.activeBroadcast}
							(replaces the current active broadcast)
						{/if}
					</span>
				</label>

				<div class="flex flex-col-reverse gap-3 sm:flex-row">
					<Button
						type="button"
						variant="secondary"
						class="w-full sm:flex-1"
						onclick={resetForm}
						disabled={isSubmitting}
					>
						Clear
					</Button>
					<Button
						type="submit"
						variant="danger"
						class="w-full sm:flex-1"
						icon={FluentMegaphone20Filled}
						disabled={isSubmitting || !showConfirmation || !subject || !content}
					>
						{isSubmitting ? "Publishing..." : "Publish broadcast"}
					</Button>
				</div>
			</div>
		</form>
	</div>

	{#if recent.length > 0}
		<div class="panel rounded-sm p-5">
			<h2 class="section-title mb-4">Recent broadcasts</h2>
			<div class="space-y-3">
				{#each recent as broadcast (broadcast.id)}
					<div out:vanish class="panel-muted rounded-sm p-4">
						<div class="min-w-0">
							<h3 class="font-semibold text-fg break-words">{broadcast.title}</h3>
							<p class="mt-1 line-clamp-3 text-sm text-fg-muted whitespace-pre-wrap break-words">
								{broadcast.content}
							</p>
							<p class="mt-1 text-xs text-fg-muted break-words">
								By {broadcast.issuer?.profile?.name || "Admin"} · {formatDateTime(broadcast.createdAt)}
							</p>
						</div>
					</div>
				{/each}
			</div>
		</div>
	{/if}
</PageContainer>
