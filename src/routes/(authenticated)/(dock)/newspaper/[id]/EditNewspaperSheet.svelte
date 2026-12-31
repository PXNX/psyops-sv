<!-- src/routes/(authenticated)/(dock)/newspaper/[id]/EditNewspaperSheet.svelte -->
<script lang="ts">
	import { untrack } from "svelte";
	import { superForm, type SuperValidated } from "sveltekit-superforms";
	import { valibotClient } from "sveltekit-superforms/adapters/valibot";
	import FluentDocument20Filled from "~icons/fluent/document-20-filled";
	import FluentImage20Filled from "~icons/fluent/image-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import FluentMoney20Filled from "~icons/fluent/money-20-filled";
	import { newspaperSchema } from "./schema";
	import BottomSheet from "#lib/component/BottomSheet.svelte";
	import ResourceRequirements from "#lib/component/ResourceRequirements.svelte";
	import ImageCropper from "#lib/component/ImageCropper.svelte";
	import Button from "#lib/component/ui/Button.svelte";
	import { buttonClass } from "#lib/component/ui/styles.js";

	let {
		open = $bindable(false),
		editForm,
		newspaperName,
		currentLogo,
		editCost,
		userBalance,
		canAfford
	}: {
		open: boolean;
		editForm: SuperValidated<any>;
		newspaperName: string;
		currentLogo: string | null;
		editCost: number;
		userBalance: number;
		canAfford: boolean;
	} = $props();

	const { form, errors, message, enhance, submitting, delayed } = superForm(
		untrack(() => editForm),
		{
			validators: valibotClient(newspaperSchema),
			multipleSubmits: "prevent",
			clearOnSubmit: "none",
			taintedMessage: null,
			onUpdated({ form }) {
				if (form.valid && form.message && !/error|failed|insufficient/i.test(form.message)) {
					open = false;
				}
			}
		}
	);

	let previewUrl = $state<string | null>(untrack(() => currentLogo));
	let dragActive = $state(false);
	let fileInput: HTMLInputElement;
	let showCropper = $state(false);
	let cropImageUrl = $state<string | null>(null);

	const canEdit = $derived(canAfford);

	function handleFileSelect(event: Event) {
		const target = event.target as HTMLInputElement;
		const file = target.files?.[0];
		if (file) {
			cropImageUrl = URL.createObjectURL(file);
			showCropper = true;
		}
	}

	function handleDrop(event: DragEvent) {
		event.preventDefault();
		dragActive = false;
		const file = event.dataTransfer?.files[0];
		if (file) {
			cropImageUrl = URL.createObjectURL(file);
			showCropper = true;
		}
	}

	function handleDragOver(event: DragEvent) {
		event.preventDefault();
		dragActive = true;
	}

	function handleDragLeave() {
		dragActive = false;
	}

	function clearImage() {
		if ($submitting) return;

		$form.logo = undefined;

		if (previewUrl && previewUrl !== currentLogo) {
			URL.revokeObjectURL(previewUrl);
		}
		previewUrl = currentLogo;

		if (fileInput) {
			fileInput.value = "";
		}
	}

	function handleCropComplete(croppedDataUrl: string) {
		showCropper = false;
		if (cropImageUrl) {
			URL.revokeObjectURL(cropImageUrl);
			cropImageUrl = null;
		}
		fetch(croppedDataUrl)
			.then((r) => r.blob())
			.then((blob) => {
				const croppedFile = new File([blob], "newspaper-logo.png", { type: "image/png" });
				$form.logo = croppedFile;
				if (previewUrl && !previewUrl.startsWith("http")) URL.revokeObjectURL(previewUrl);
				previewUrl = croppedDataUrl;
			});
	}

	function handleCropCancel() {
		showCropper = false;
		if (cropImageUrl) {
			URL.revokeObjectURL(cropImageUrl);
			cropImageUrl = null;
		}
		if (fileInput) fileInput.value = "";
	}

	const dropzoneClass = $derived(
		[
			"group relative w-full overflow-hidden rounded-sm border border-dashed transition-colors duration-200 hover:border-friendly/55",
			dragActive ? "border-friendly bg-friendly-bg/10" : previewUrl ? "border-positive/60" : "border-line/20",
			$submitting || !canEdit ? "opacity-50" : "",
			$errors.logo ? "border-red-500" : ""
		]
			.filter(Boolean)
			.join(" ")
	);
</script>

<BottomSheet bind:open title="Edit Newspaper">
	<div class="space-y-5">
		<!-- Insufficient Funds Warning -->
		{#if !canAfford}
			<div class="bg-primary/12 border border-primary/35 rounded-sm p-4 space-y-2">
				<div class="flex items-start gap-3">
					<FluentMoney20Filled class="size-5 text-primary-fg shrink-0 mt-0.5" />
					<div class="space-y-1.5 flex-1">
						<h3 class="font-semibold text-primary-fg text-sm">Insufficient funds</h3>
						<p class="text-fg-body text-xs leading-relaxed">
							You need <strong class="font-mono">{editCost.toLocaleString()}</strong> currency to edit the newspaper.
							You currently have
							<strong class="font-mono">{userBalance.toLocaleString()}</strong>.
						</p>
					</div>
				</div>
			</div>
		{/if}

		<form method="POST" action="?/updateNewspaper" enctype="multipart/form-data" use:enhance class="space-y-5">
			<!-- Basic Information -->
			<div class="space-y-4">
				<div class="flex items-center gap-2">
					<FluentDocument20Filled class="size-4 text-friendly" />
					<h2 class="text-sm font-semibold text-fg">Basic information</h2>
				</div>

				<div>
					<label for="edit-newspaper-name" class="field-label">
						Newspaper name <span class="text-red-400">*</span>
					</label>
					<input
						type="text"
						id="edit-newspaper-name"
						name="name"
						bind:value={$form.name}
						placeholder="e.g., The Daily Chronicle"
						maxlength="40"
						class={["field-control w-full rounded-sm px-3 py-2.5", { "border-red-500": $errors.name }]}
						disabled={$submitting || !canEdit}
					/>
					{#if $errors.name}
						<p class="field-error">{$errors.name}</p>
					{:else}
						<p class="field-hint">{$form.name?.length || 0}/40 characters</p>
					{/if}
				</div>

				<div>
					<label for="edit-newspaper-background" class="field-label">Background description (optional)</label>
					<textarea
						id="edit-newspaper-background"
						name="background"
						bind:value={$form.background}
						rows="3"
						placeholder="Describe your newspaper's mission and values..."
						class="field-control w-full rounded-sm px-3 py-2.5"
						disabled={$submitting || !canEdit}></textarea>
				</div>
			</div>

			<!-- Logo Upload -->
			<div class="space-y-2">
				<div class="flex items-center gap-2">
					<FluentImage20Filled class="size-4 text-friendly" />
					<h2 class="text-sm font-semibold text-fg">Newspaper logo</h2>
				</div>

				<div
					class="relative"
					role="region"
					aria-label="Upload newspaper logo by dropping a file here"
					ondrop={handleDrop}
					ondragover={handleDragOver}
					ondragleave={handleDragLeave}
				>
					<input
						bind:this={fileInput}
						type="file"
						data-crop="own"
						id="edit-newspaper-logo"
						name="logo"
						accept="image/*"
						class="hidden"
						onchange={handleFileSelect}
						disabled={$submitting || !canEdit}
					/>

					<button
						type="button"
						onclick={() => fileInput?.click()}
						disabled={$submitting || !canEdit}
						class={dropzoneClass}
					>
						{#if !previewUrl}
							<div class="flex min-h-[140px] flex-col items-center justify-center gap-2 p-6">
								<FluentImage20Filled class="size-8 text-friendly" />
								<div class="text-center">
									<p class="text-sm font-semibold text-fg">
										{#if dragActive}
											Drop logo here
										{:else if $submitting}
											Uploading...
										{:else}
											Tap to upload new logo
										{/if}
									</p>
									{#if !$submitting && canEdit}
										<p class="mt-1 text-xs text-fg-muted">Images only • 5MB max</p>
									{/if}
								</div>
							</div>
						{:else}
							<div class="relative">
								<div class="flex items-center justify-center p-6 bg-surface-4/70">
									<img
										loading="lazy"
										decoding="async"
										src={previewUrl}
										alt="Logo preview"
										class="size-28 object-contain rounded-sm"
									/>
								</div>
								<div
									class="absolute inset-0 flex items-center justify-center bg-surface-1/70 opacity-0 transition-opacity group-hover:opacity-100"
								>
									<p class="text-sm font-semibold text-fg">Tap to change</p>
								</div>
							</div>
						{/if}
					</button>
					{#if previewUrl && $form.logo && canEdit}
						<button
							aria-label="Remove image"
							type="button"
							onclick={(e) => {
								e.stopPropagation();
								clearImage();
							}}
							disabled={$submitting}
							class={buttonClass({
								variant: "secondary",
								size: "sm",
								shape: "circle",
								class: "absolute top-2 right-2"
							})}
						>
							<FluentDismiss20Filled class="size-4" />
						</button>
					{/if}
				</div>

				{#if $errors.logo}
					<p class="field-error">{$errors.logo}</p>
				{:else}
					<p class="field-hint">
						Upload a new logo to replace the current one • Will be converted to 96x96 WebP • Max 5MB
					</p>
				{/if}
			</div>

			<ResourceRequirements costs={{ currency: editCost }} available={{ currency: userBalance }} />

			<Button
				type="submit"
				variant="primary"
				block
				disabled={$submitting || !canEdit}
				loading={$delayed}
				loadingText="Saving..."
				icon={FluentCheckmark20Filled}
			>
				Save changes
			</Button>
		</form>

		<!-- Success Message -->
		{#if $message && !$message.includes("error") && !$message.includes("failed") && !$message.includes("Insufficient")}
			<div class="bg-positive-bg/18 border border-positive/30 text-positive-fg rounded-sm p-4 flex items-center gap-3">
				<p class="text-sm font-medium">{$message}</p>
			</div>
		{/if}

		<!-- Error Message -->
		{#if $message && ($message.includes("error") || $message.includes("failed") || $message.includes("Insufficient"))}
			<div class="bg-red-600/10 border border-red-500/30 text-red-300 rounded-sm p-4 flex items-center gap-3">
				<p class="text-sm font-medium">{$message}</p>
			</div>
		{/if}
	</div>
</BottomSheet>

{#if showCropper && cropImageUrl}
	<ImageCropper
		imageUrl={cropImageUrl}
		aspectRatio={1}
		title="Crop Image"
		cropButtonText="Use this crop"
		onCrop={handleCropComplete}
		onCancel={handleCropCancel}
	/>
{/if}
