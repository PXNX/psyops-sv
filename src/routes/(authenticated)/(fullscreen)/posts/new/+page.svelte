<!-- src/routes/(authenticated)/(fullscreen)/posts/new/+page.svelte -->
<script lang="ts">
	import { untrack } from "svelte";
	import { enhance } from "$app/forms";
	import { goto } from "$app/navigation";
	import { page } from "$app/state";
	import FluentArrowLeft20Filled from "~icons/fluent/arrow-left-20-filled";
	import FluentPerson20Filled from "~icons/fluent/person-20-filled";
	import FluentCheckmarkCircle20Filled from "~icons/fluent/checkmark-circle-20-filled";
	import FluentChevronDown20Filled from "~icons/fluent/chevron-down-20-filled";
	import MdiNewspaper from "~icons/mdi/newspaper";
	import WysiwygEditor from "#lib/component/WysiwygEditor.svelte";
	import Modal from "#lib/component/Modal.svelte";
	import Logo from "#lib/component/Logo.svelte";
	import PostEditor from "#lib/component/press/PostEditor.svelte";
	import { Button } from "#lib/component/ui/index.js";
	import { SCHEMA_LIMITS } from "#lib/config/validation/schema-limits.js";
	import { withFlavour, type PostFlavourId } from "#lib/config/index.js";
	import { toast, toastResult } from "#lib/ui/toast.svelte.js";

	const { data } = $props();

	let editorComponent = $state<WysiwygEditor | null>(null);
	let isPublishModalOpen = $state(false);
	let isCancelModalOpen = $state(false);
	let title = $state("");
	let content = $state("");
	let flavour = $state<PostFlavourId | null>(null);
	// "Write" on a newspaper's front page links here with ?newspaper=<id>.
	const requested = page.url.searchParams.get("newspaper") ?? "";
	let selectedNewspaperId = $state(
		untrack(() => (data.newspapers.some((n) => String(n.id) === requested) ? requested : ""))
	);
	let isSubmitting = $state(false);

	const rankLabel = { owner: "Publisher", editor: "Editor", author: "Writer" } as const;
	const publishOptions = $derived([
		{ id: "", name: "Personal post", logo: null as string | null, rank: null as keyof typeof rankLabel | null },
		...data.newspapers.map((n) => ({ id: String(n.id), name: n.name, logo: n.logo, rank: n.rank }))
	]);
	const exitHref = $derived(selectedNewspaperId ? `/newspaper/${selectedNewspaperId}` : "/posts");
	const exitLabel = $derived(selectedNewspaperId ? "newspaper" : "front page");

	function leaveEditor() {
		goto(exitHref);
	}

	const handlePublish = () => {
		content = withFlavour(editorComponent?.getContent() ?? content, flavour);

		if (!title.trim()) {
			toast.error("Please enter a headline");
			return;
		}
		if (content.trim().length < SCHEMA_LIMITS.MIN_CONTENT_LENGTH) {
			toast.error(`Please write at least ${SCHEMA_LIMITS.MIN_CONTENT_LENGTH} characters of content`);
			return;
		}
		if (title.length > SCHEMA_LIMITS.ARTICLE_TITLE_MAX) {
			toast.error(`Headline must be ${SCHEMA_LIMITS.ARTICLE_TITLE_MAX} characters or less`);
			return;
		}

		isPublishModalOpen = true;
	};

	function hasDraft() {
		return Boolean(
			title.trim() ||
			editorComponent
				?.getContent()
				.replace(/<[^>]*>/g, "")
				.trim()
		);
	}

	const handleCancel = () => {
		if (hasDraft()) isCancelModalOpen = true;
		else leaveEditor();
	};

	function handleBack(event: MouseEvent) {
		if (hasDraft()) {
			event.preventDefault();
			isCancelModalOpen = true;
		}
	}
</script>

<svelte:head>
	<title>New dispatch · PsyOps</title>
</svelte:head>

<div class="bg-surface-1">
	<div class="mx-auto flex w-full max-w-3xl flex-wrap items-center gap-x-3 gap-y-1 px-3 pt-3 sm:px-6">
		<Button href={exitHref} variant="ghost" size="sm" icon={FluentArrowLeft20Filled} onclick={handleBack}>
			Back to {exitLabel}
		</Button>
		<h1 class="min-w-0 font-serif text-xl leading-tight font-bold text-heading sm:text-2xl">New dispatch</h1>
	</div>
</div>
<PostEditor
	bind:title
	bind:content
	bind:editor={editorComponent}
	bind:flavour
	actionLabel="Publish"
	onAction={handlePublish}
	onCancel={handleCancel}
	disabled={isSubmitting}
/>

<!-- Publish -->
<Modal bind:open={isPublishModalOpen} title="Publish">
	<form
		method="POST"
		action="?/publish"
		class="space-y-4"
		use:enhance={() => {
			isSubmitting = true;
			return async ({ update, result }) => {
				toastResult(result);
				await update();
				isSubmitting = false;
			};
		}}
	>
		<input type="hidden" name="title" value={title} />
		<input type="hidden" name="content" value={content} />

		<details class="group rounded-sm border border-line/20 p-3">
			<summary
				class="tap-target flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium text-fg-body [&::-webkit-details-marker]:hidden"
			>
				Poll (optional)
				<FluentChevronDown20Filled class="size-4 shrink-0 text-fg-muted transition-transform group-open:rotate-180" />
			</summary>
			<div class="mt-3 space-y-2">
				<input
					name="pollQuestion"
					maxlength="200"
					aria-label="Poll question"
					placeholder="Poll question"
					class="field-control w-full rounded-sm px-3 py-2 text-sm"
				/>
				<textarea
					name="pollOptions"
					rows="3"
					aria-label="Poll options, one per line"
					placeholder="One option per line"
					class="field-control w-full rounded-sm px-3 py-2 text-sm"></textarea>
				<p class="field-hint">Leave blank for no poll. Voters choose one option.</p>
			</div>
		</details>

		{#if data.newspapers.length > 0}
			<fieldset class="space-y-2">
				<legend class="field-label">Publish as</legend>
				{#each publishOptions as option (option.id)}
					<label
						class="flex items-center gap-3 rounded-sm border px-3 py-2 cursor-pointer transition-colors {selectedNewspaperId ===
						option.id
							? 'border-friendly/50 bg-friendly-bg/15'
							: 'border-line/15 hover:border-line/30'}"
					>
						<input type="radio" name="newspaperId" value={option.id} bind:group={selectedNewspaperId} class="sr-only" />
						{#if option.id}
							<Logo
								src={option.logo}
								alt=""
								class="size-8 shrink-0 rounded-sm"
								placeholderIcon={MdiNewspaper}
								placeholderGradient="from-surface-6 to-surface-6"
							/>
						{:else}
							<span class="flex size-8 shrink-0 items-center justify-center rounded-sm border border-line/15">
								<FluentPerson20Filled class="size-4 text-fg-soft" />
							</span>
						{/if}
						<span class="min-w-0 flex-1">
							<span class="block text-sm font-semibold text-fg break-words">{option.name}</span>
							{#if option.rank}
								<span class="block text-xs text-fg-muted">{rankLabel[option.rank]}</span>
							{/if}
						</span>
						{#if selectedNewspaperId === option.id}
							<FluentCheckmarkCircle20Filled class="size-5 shrink-0 text-friendly" />
						{/if}
					</label>
				{/each}
			</fieldset>
		{/if}

		<Button type="submit" variant="primary" block loading={isSubmitting} loadingText="Publishing…">Publish</Button>
	</form>
</Modal>

<!-- Discard -->
<Modal bind:open={isCancelModalOpen} title="Discard this draft?" size="small">
	<div class="flex gap-2 justify-end">
		<Button variant="secondary" size="sm" onclick={() => (isCancelModalOpen = false)}>Keep writing</Button>
		<Button variant="soft-red" size="sm" onclick={leaveEditor}>Discard</Button>
	</div>
</Modal>
