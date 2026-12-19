<!-- src/lib/components/FileUpload.svelte -->
<script lang="ts">
	import { enhance } from "$app/forms";
	import IconCloudArrowUp from "~icons/fluent/cloud-arrow-up-24-regular";
	import IconImage from "~icons/fluent/image-24-regular";
	import ImageCropper from "./ImageCropper.svelte";
	import Button from "./ui/Button.svelte";

	interface Props {
		action?: string;
		maxSizeBytes?: number;
		acceptedTypes?: string;
		disabled?: boolean;
		onSuccess?: (data: { url: string; fileName: string; key: string }) => void;
		onError?: (error: string) => void;
		uploadCooldownMs?: number;
		enableCrop?: boolean;
		cropAspectRatio?: number;
	}

	let {
		action = "?/upload",
		maxSizeBytes = 5 * 1024 * 1024,
		acceptedTypes = "image/*",
		disabled = false,
		onSuccess,
		onError,
		uploadCooldownMs = 2000,
		enableCrop = true,
		cropAspectRatio
	}: Props = $props();

	let uploading = $state(false);
	let localError = $state<string | null>(null);
	let dragActive = $state(false);
	let selectedFile = $state<File | null>(null);
	let previewUrl = $state<string | null>(null);
	let croppedDataUrl = $state<string | null>(null);
	let showCropper = $state(false);
	let lastUploadTime = $state(0);
	let cooldownRemaining = $state(0);
	let cooldownInterval: ReturnType<typeof setInterval> | null = null;

	let fileInput: HTMLInputElement;
	let form: HTMLFormElement;

	const maxSizeMB = $derived(maxSizeBytes / (1024 * 1024));
	const canUpload = $derived(!uploading && selectedFile !== null && cooldownRemaining === 0);

	function handleFileSelect(event: Event) {
		const target = event.target as HTMLInputElement;
		const file = target.files?.[0];
		processFile(file);
	}

	function handleDrop(event: DragEvent) {
		event.preventDefault();
		dragActive = false;
		const file = event.dataTransfer?.files[0];
		processFile(file);
	}

	function handleDragOver(event: DragEvent) {
		event.preventDefault();
		dragActive = true;
	}

	function handleDragLeave() {
		dragActive = false;
	}

	/** Open the hidden picker from the drop zone, unless it is locked. */
	function openPicker() {
		if (!disabled && !uploading) fileInput?.click();
	}

	function processFile(file: File | undefined) {
		if (!file) return;

		// Validate file type
		const typePattern = acceptedTypes.replace("*", ".*");
		const regex = new RegExp(typePattern);
		if (!regex.test(file.type)) {
			localError = "Images only — please choose an image file.";
			onError?.(localError);
			return;
		}

		// Validate file size
		if (file.size > maxSizeBytes) {
			localError = `Images must be ${maxSizeMB}MB or smaller.`;
			onError?.(localError);
			return;
		}

		if (file.size === 0) {
			localError = "That image is empty.";
			onError?.(localError);
			return;
		}

		localError = null;
		selectedFile = file;
		if (previewUrl) {
			URL.revokeObjectURL(previewUrl);
		}

		// Only create preview for images
		if (file.type.startsWith("image/")) {
			previewUrl = URL.createObjectURL(file);
			if (enableCrop) {
				showCropper = true;
			}
		} else {
			previewUrl = null;
		}
	}

	function clearFile() {
		if (uploading) return; // Prevent clearing during upload
		selectedFile = null;
		croppedDataUrl = null;
		if (previewUrl) {
			URL.revokeObjectURL(previewUrl);
			previewUrl = null;
		}
		if (fileInput) {
			fileInput.value = "";
		}
	}

	function handleCropComplete(event: CustomEvent<string>) {
		croppedDataUrl = event.detail;
		showCropper = false;
	}

	function handleCropCancel() {
		showCropper = false;
		clearFile();
	}

	function startCooldown() {
		lastUploadTime = Date.now();
		cooldownRemaining = uploadCooldownMs;

		if (cooldownInterval) {
			clearInterval(cooldownInterval);
		}

		cooldownInterval = setInterval(() => {
			const elapsed = Date.now() - lastUploadTime;
			const remaining = Math.max(0, uploadCooldownMs - elapsed);
			cooldownRemaining = remaining;

			if (remaining === 0 && cooldownInterval) {
				clearInterval(cooldownInterval);
				cooldownInterval = null;
			}
		}, 100);
	}

	async function handleSubmit() {
		if (!form) return;

		// If cropped data exists, convert it to a blob and add to form
		if (croppedDataUrl) {
			const blob = await fetch(croppedDataUrl).then((r) => r.blob());
			const croppedFile = new File([blob], selectedFile?.name || "cropped.png", { type: "image/png" });

			const dataTransfer = new DataTransfer();
			dataTransfer.items.add(croppedFile);
			fileInput.files = dataTransfer.files;
		}

		form.requestSubmit();
	}

	// Cleanup on unmount
	$effect(() => {
		return () => {
			if (previewUrl) {
				URL.revokeObjectURL(previewUrl);
			}
			if (cooldownInterval) {
				clearInterval(cooldownInterval);
			}
		};
	});
</script>

{#if showCropper && previewUrl}
	<ImageCropper
		imageUrl={previewUrl}
		aspectRatio={cropAspectRatio}
		onCrop={(dataUrl) => {
			croppedDataUrl = dataUrl;
			showCropper = false;
		}}
		onCancel={handleCropCancel}
		title="Crop your image"
		cropButtonText="Apply Crop"
	/>
{/if}

<form
	bind:this={form}
	method="POST"
	{action}
	enctype="multipart/form-data"
	use:enhance={() => {
		uploading = true;
		startCooldown();
		return async ({ result, update }) => {
			uploading = false;

			if (result.type === "success" && result.data) {
				const data = result.data as { url?: string; fileName?: string; key?: string };
				if (data.url && data.fileName && data.key) {
					onSuccess?.(data as { url: string; fileName: string; key: string });
					clearFile();
				}
			} else if (result.type === "failure" && result.data) {
				const errorData = result.data as { error?: string };
				onError?.(errorData.error || "Upload failed");
			}

			await update();
		};
	}}
	class="space-y-4"
>
	<!-- File Drop Zone -->
	<div>
		<div class="relative">
			<input
				bind:this={fileInput}
				id="file"
				name="file"
				type="file"
				data-crop="own"
				accept={acceptedTypes}
				class="hidden"
				onchange={handleFileSelect}
				disabled={disabled || uploading}
				required
			/>

			<!-- Drop Zone / Preview Area. A div rather than a button: the preview
			     holds its own Re-crop button and buttons cannot nest. -->
			<div
				role="button"
				tabindex={disabled || uploading ? -1 : 0}
				aria-disabled={disabled || uploading}
				onclick={openPicker}
				ondrop={handleDrop}
				ondragover={handleDragOver}
				ondragleave={handleDragLeave}
				onkeydown={(event) => {
					if (event.key === "Enter" || event.key === " ") {
						event.preventDefault();
						openPicker();
					}
				}}
				class="group relative w-full cursor-pointer overflow-hidden rounded-sm border-2 border-dashed transition-all duration-200 {dragActive
					? 'border-primary bg-primary/10'
					: croppedDataUrl || selectedFile
						? 'border-positive/50 bg-positive-bg/10'
						: 'border-line/20'} {!uploading && !disabled ? 'hover:border-primary/50' : ''} {!uploading &&
				!disabled &&
				!croppedDataUrl &&
				!selectedFile
					? 'hover:bg-primary/10'
					: ''}"
				class:opacity-50={uploading || disabled}
				class:cursor-not-allowed={uploading || disabled}
			>
				{#if !croppedDataUrl && !selectedFile}
					<div class="flex min-h-[140px] flex-col items-center justify-center gap-2 p-4">
						<div class="rounded-full bg-primary/12 border border-primary/35 p-3">
							<IconImage class="h-8 w-8 text-primary-fg" />
						</div>
						<div class="text-center">
							<p class="text-sm font-semibold text-fg">
								{#if dragActive}
									Drop file here
								{:else if uploading}
									Uploading...
								{:else if disabled}
									Upload disabled
								{:else}
									Tap to select
								{/if}
							</p>
							{#if !uploading && !disabled}
								<p class="mt-1 text-xs text-fg-muted">
									Images only • {maxSizeMB}MB max
								</p>
							{/if}
						</div>
					</div>
				{:else}
					<!-- Preview with File Info -->
					<div class="flex gap-3 p-3">
						{#if croppedDataUrl}
							<div class="shrink-0">
								<div class="h-24 w-24 overflow-hidden rounded-sm">
									<img
										loading="lazy"
										decoding="async"
										src={croppedDataUrl}
										alt="Preview"
										class="h-full w-full object-cover"
									/>
								</div>
							</div>
						{:else if previewUrl}
							<div class="shrink-0">
								<div class="h-24 w-24 overflow-hidden rounded-sm">
									<img
										loading="lazy"
										decoding="async"
										src={previewUrl}
										alt="Preview"
										class="h-full w-full object-cover"
									/>
								</div>
							</div>
						{:else}
							<div class="flex h-24 w-24 shrink-0 items-center justify-center rounded-sm bg-surface-4">
								<IconImage class="h-8 w-8 text-fg-muted" />
							</div>
						{/if}
						<div class="flex min-w-0 flex-1 flex-col justify-center text-left">
							<p class="truncate text-sm font-medium text-fg" title={selectedFile?.name}>
								{selectedFile?.name}
							</p>
							<p class="text-xs text-fg-muted">
								{Math.round((selectedFile?.size || 0) / 1024)} KB
							</p>
							{#if enableCrop && croppedDataUrl}
								<button
									type="button"
									onclick={() => (showCropper = true)}
									class="text-xs text-primary-fg hover:text-primary-hover hover:underline mt-1"
								>
									Re-crop
								</button>
							{/if}
						</div>
					</div>
				{/if}
			</div>
		</div>
	</div>
	{#if localError}
		<p class="mt-2 text-xs text-error-fg" role="alert">{localError}</p>
	{/if}

	<!-- Submit Button -->
	<Button type="button" variant="primary" block disabled={!canUpload || disabled} onclick={handleSubmit}>
		{#if uploading}
			<span class="loading loading-spinner"></span>
			Uploading...
		{:else if cooldownRemaining > 0}
			<span class="loading loading-sm loading-spinner"></span>
			Wait {Math.ceil(cooldownRemaining / 1000)}s
		{:else}
			<IconCloudArrowUp class="h-5 w-5" />
			Upload
		{/if}
	</Button>
</form>
