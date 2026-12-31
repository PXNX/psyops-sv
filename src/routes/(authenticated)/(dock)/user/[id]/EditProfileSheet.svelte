<!-- src/routes/(authenticated)/(dock)/user/[id]/EditProfileSheet.svelte -->
<script lang="ts">
	import { untrack } from "svelte";
	import { superForm, type SuperValidated } from "sveltekit-superforms";
	import { valibotClient } from "sveltekit-superforms/adapters/valibot";
	import FluentPerson20Filled from "~icons/fluent/person-20-filled";
	import FluentImage20Filled from "~icons/fluent/image-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import FluentImageOff20Filled from "~icons/fluent/image-off-20-filled";
	import FluentClock20Filled from "~icons/fluent/clock-20-filled";
	import { formatDateTime } from "#lib/utils/formatting.js";
	import { updateProfileSchema } from "./schema.js";
	import BottomSheet from "#lib/component/BottomSheet.svelte";
	import ResourceRequirements from "#lib/component/ResourceRequirements.svelte";
	import ImageCropper from "#lib/component/ImageCropper.svelte";
	import Button from "#lib/component/ui/Button.svelte";
	import { buttonClass } from "#lib/component/ui/styles.js";

	let {
		open = $bindable(false),
		editForm,
		currentLogo,
		editCost,
		userBalance,
		canAfford,
		isOnCooldown,
		cooldownEndsAt
	}: {
		open: boolean;
		editForm: SuperValidated<any>;
		currentLogo: string | null;
		editCost: number;
		userBalance: number;
		canAfford: boolean;
		isOnCooldown: boolean;
		cooldownEndsAt: string | null;
	} = $props();

	const { form, errors, message, enhance, submitting, delayed } = superForm(
		untrack(() => editForm),
		{
			validators: valibotClient(updateProfileSchema),
			multipleSubmits: "prevent",
			clearOnSubmit: "none",
			taintedMessage: null,
			onUpdated({ form }) {
				if (form.valid && form.message && !/error|failed|wait|insufficient/i.test(form.message)) {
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

	function formatTimeRemaining(cooldownEnd: string): string {
		const now = new Date();
		const end = new Date(cooldownEnd);
		const diff = end.getTime() - now.getTime();
		const minutes = Math.floor(diff / (1000 * 60));
		if (minutes >= 60) {
			return "1 hour";
		} else {
			return `${minutes} minute${minutes !== 1 ? "s" : ""}`;
		}
	}

	function formatCooldownDate(cooldownEnd: string): string {
		return formatDateTime(cooldownEnd);
	}

	function handleFileSelect(event: Event) {
		const target = event.target as HTMLInputElement;
		const file = target.files?.[0];
		if (file) {
			const objectUrl = URL.createObjectURL(file);
			cropImageUrl = objectUrl;
			showCropper = true;
		}
	}

	function handleDrop(event: DragEvent) {
		event.preventDefault();
		dragActive = false;
		const file = event.dataTransfer?.files[0];
		if (file) {
			const objectUrl = URL.createObjectURL(file);
			cropImageUrl = objectUrl;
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

	function handleCropComplete(croppedDataUrl: string) {
		showCropper = false;
		if (cropImageUrl) {
			URL.revokeObjectURL(cropImageUrl);
			cropImageUrl = null;
		}
		fetch(croppedDataUrl)
			.then((r) => r.blob())
			.then((blob) => {
				const croppedFile = new File([blob], "profile-picture.png", { type: "image/png" });
				$form.logo = croppedFile;
				if (previewUrl && previewUrl !== currentLogo) {
					URL.revokeObjectURL(previewUrl);
				}
				previewUrl = croppedDataUrl;
			});
	}

	function handleCropCancel() {
		showCropper = false;
		if (cropImageUrl) {
			URL.revokeObjectURL(cropImageUrl);
			cropImageUrl = null;
		}
		if (fileInput) {
			fileInput.value = "";
		}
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

	const canEdit = $derived(!isOnCooldown && canAfford);

	const dropzoneClass = $derived(
		[
			"group relative w-full overflow-hidden rounded-sm border-2 border-dashed transition-colors duration-200 hover:border-primary/55",
			dragActive ? "border-primary bg-primary/10" : previewUrl ? "border-success/60" : "border-line/25",
			$submitting || !canEdit ? "opacity-50" : "",
			$errors.logo ? "border-red-500" : ""
		]
			.filter(Boolean)
			.join(" ")
	);
</script>

<BottomSheet bind:open title="Edit Profile">
	<div class="space-y-5">
		<!-- Cooldown Warning -->
		{#if isOnCooldown && cooldownEndsAt}
			<div class="bg-red-600/10 border border-red-500/30 rounded-sm p-4 space-y-2">
				<div class="flex items-start gap-3">
					<FluentClock20Filled class="size-5 text-red-400 shrink-0 mt-0.5" />
					<div class="space-y-1.5 flex-1">
						<h3 class="font-semibold text-red-300 text-sm">Profile edit cooldown active</h3>
						<div class="flex items-center justify-between text-xs">
							<span class="text-fg-soft font-medium">Time remaining:</span>
							<span class="text-red-300 font-bold font-mono">{formatTimeRemaining(cooldownEndsAt)}</span>
						</div>
						<div class="flex items-center justify-between text-xs">
							<span class="text-fg-muted">Available on:</span>
							<span class="text-fg-soft">{formatCooldownDate(cooldownEndsAt)}</span>
						</div>
					</div>
				</div>
			</div>
		{/if}

		<form method="POST" action="?/updateProfile" enctype="multipart/form-data" use:enhance class="space-y-5">
			<!-- Profile Picture -->
			<div class="space-y-2">
				<div class="flex items-center gap-2">
					<FluentImage20Filled class="size-4 text-secondary" />
					<h2 class="text-sm font-semibold text-fg">Profile picture</h2>
				</div>

				<div
					class="relative"
					role="group"
					aria-label="Profile picture upload"
					ondrop={handleDrop}
					ondragover={handleDragOver}
					ondragleave={handleDragLeave}
				>
					<input
						bind:this={fileInput}
						type="file"
						data-crop="own"
						id="edit-logo"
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
								<div class="rounded-full bg-secondary/15 border border-secondary/30 p-3">
									<FluentImageOff20Filled class="size-8 text-secondary" />
								</div>
								<div class="text-center">
									<p class="text-sm font-semibold text-fg">
										{#if dragActive}
											Drop image here
										{:else if $submitting}
											Uploading...
										{:else}
											Tap to upload profile picture
										{/if}
									</p>
									{#if !$submitting && canEdit}
										<p class="mt-1 text-xs text-fg-muted">Images only • 5MB max</p>
									{/if}
								</div>
							</div>
						{:else}
							<div class="relative">
								<div class="flex items-center justify-center p-6 bg-surface-2/70">
									<img
										loading="lazy"
										decoding="async"
										src={previewUrl}
										alt="Selected avatar"
										class="size-28 object-cover rounded-full"
									/>
								</div>
								<div
									class="absolute inset-0 flex items-center justify-center bg-surface-0/70 opacity-0 transition-opacity group-hover:opacity-100"
								>
									<p class="text-sm font-semibold text-fg">Tap to change</p>
								</div>
							</div>
						{/if}
					</button>
					{#if previewUrl !== currentLogo && canEdit}
						<button
							type="button"
							aria-label="Remove picture"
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
					<p class="field-hint">Will be converted to 96x96 WebP • Max 5MB</p>
				{/if}
			</div>

			<!-- Name & Bio -->
			<div class="space-y-4">
				<div class="flex items-center gap-2">
					<FluentPerson20Filled class="size-4 text-secondary" />
					<h2 class="text-sm font-semibold text-fg">Profile information</h2>
				</div>

				<div>
					<label for="edit-name" class="field-label">
						Display name <span class="text-red-400">*</span>
					</label>
					<input
						type="text"
						id="edit-name"
						name="name"
						bind:value={$form.name}
						placeholder="Your display name"
						maxlength="50"
						class={["field-control w-full rounded-sm px-3 py-2.5", { "border-red-500": $errors.name }]}
						disabled={$submitting || !canEdit}
					/>
					{#if $errors.name}
						<p class="field-error">{$errors.name}</p>
					{:else}
						<p class="field-hint">{$form.name?.length || 0}/50 characters</p>
					{/if}
				</div>

				<div>
					<label for="edit-bio" class="field-label">Bio (optional)</label>
					<textarea
						id="edit-bio"
						name="bio"
						bind:value={$form.bio}
						rows="3"
						placeholder="Tell others about yourself..."
						maxlength="500"
						class={["field-control w-full rounded-sm px-3 py-2.5", { "border-red-500": $errors.bio }]}
						disabled={$submitting || !canEdit}></textarea>
					{#if $errors.bio}
						<p class="field-error">{$errors.bio}</p>
					{:else}
						<p class="field-hint">{$form.bio?.length || 0}/500 characters</p>
					{/if}
				</div>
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
		{#if $message && !$message.includes("error") && !$message.includes("failed") && !$message.includes("wait") && !$message.includes("Insufficient")}
			<div class="bg-positive-bg/18 border border-positive/30 text-positive-fg rounded-sm p-4 flex items-center gap-3">
				<p class="text-sm font-medium">{$message}</p>
			</div>
		{/if}

		<!-- Error Message -->
		{#if $message && ($message.includes("error") || $message.includes("failed") || $message.includes("wait") || $message.includes("Insufficient"))}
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
		title="Crop Profile Picture"
		cropButtonText="Use this crop"
		onCrop={handleCropComplete}
		onCancel={handleCropCancel}
	/>
{/if}
