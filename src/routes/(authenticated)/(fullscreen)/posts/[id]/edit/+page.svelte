<!-- src/routes/(authenticated)/(fullscreen)/posts/[id]/edit/+page.svelte -->
<script lang="ts">
	import { untrack } from "svelte";
	import { goto } from "$app/navigation";
	import { superForm } from "sveltekit-superforms";
	import { valibot } from "sveltekit-superforms/adapters/valibot";
	import FluentArrowLeft20Filled from "~icons/fluent/arrow-left-20-filled";
	import WysiwygEditor from "#lib/component/WysiwygEditor.svelte";
	import Modal from "#lib/component/Modal.svelte";
	import PostEditor from "#lib/component/press/PostEditor.svelte";
	import { Button } from "#lib/component/ui/index.js";
	import { toast } from "#lib/ui/toast.svelte.js";
	import { editArticleSchema } from "./schema";
	import { parsePostFlavour, withFlavour, type PostFlavourId } from "#lib/config/index.js";

	const { data } = $props();

	const form = superForm(
		untrack(() => data.form),
		{
			validators: valibot(editArticleSchema),
			dataType: "json",
			onUpdated: ({ form }) => {
				if (!form.valid) {
					const firstError = Object.values(form.errors).flat()[0];
					toast.error(typeof firstError === "string" ? firstError : "Please check the headline and text.");
				}
			},
			onError: () => {
				toast.error("Couldn't save your changes. Please try again.");
			}
		}
	);

	const { form: formData, enhance, errors, submitting } = form;

	const parsed = parsePostFlavour(untrack(() => data.form.data.content || ""));
	const original = { title: untrack(() => data.form.data.title), content: parsed.body };
	// Keep the superform payload in step with the marker-free body shown in the editor.
	$formData.content = parsed.body;
	let flavour = $state<PostFlavourId | null>(parsed.flavour);
	let editorComponent = $state<WysiwygEditor | null>(null);
	let content = $state(original.content);
	let isCancelModalOpen = $state(false);

	const hasChanges = $derived($formData.title !== original.title || content !== original.content);

	const handleSave = () => {
		$formData.content = withFlavour(editorComponent?.getContent() ?? content, flavour);
		form.submit();
	};

	const handleCancel = () => {
		if (hasChanges) isCancelModalOpen = true;
		else goto(`/posts/${data.articleId}`);
	};

	function handleBack(event: MouseEvent) {
		if (hasChanges) {
			event.preventDefault();
			isCancelModalOpen = true;
		}
	}
</script>

<svelte:head>
	<title>Edit dispatch · PsyOps</title>
</svelte:head>

<div class="bg-surface-1">
	<div class="mx-auto flex w-full max-w-3xl flex-wrap items-center gap-x-3 gap-y-1 px-3 pt-3 sm:px-6">
		<Button
			href="/posts/{data.articleId}"
			variant="ghost"
			size="sm"
			icon={FluentArrowLeft20Filled}
			onclick={handleBack}
		>
			Back to post
		</Button>
		<h1 class="min-w-0 font-serif text-xl leading-tight font-bold text-heading sm:text-2xl">Edit dispatch</h1>
		<span class="ml-auto hidden font-mono text-[10px] tracking-[0.18em] text-fg-muted uppercase sm:inline">
			Newsroom desk · editing
		</span>
	</div>
</div>
<!-- Superforms posts $formData (JSON) through this form. -->
<form method="POST" action="?/publish" use:enhance hidden></form>

<PostEditor
	bind:title={$formData.title}
	bind:content
	bind:editor={editorComponent}
	bind:flavour
	initialContent={original.content}
	actionLabel="Save"
	onAction={handleSave}
	onCancel={handleCancel}
	actionDisabled={!hasChanges || !$formData.title.trim()}
	disabled={$submitting}
	titleError={$errors.title?.[0] ?? null}
	contentError={$errors.content?.[0] ?? null}
/>

<!-- Discard -->
<Modal bind:open={isCancelModalOpen} title="Discard your changes?" size="small">
	<div class="flex gap-2 justify-end">
		<Button variant="secondary" size="sm" onclick={() => (isCancelModalOpen = false)}>Keep editing</Button>
		<Button variant="soft-red" size="sm" onclick={() => goto(`/posts/${data.articleId}`)}>Discard</Button>
	</div>
</Modal>
