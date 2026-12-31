<!-- src/routes/(authenticated)/(fullscreen)/welcome/create/+page.svelte -->
<script lang="ts">
	import { untrack } from "svelte";
	import { superForm } from "sveltekit-superforms";
	import { valibotClient } from "sveltekit-superforms/adapters/valibot";
	import { createProfileSchema } from "./schema";
	import FluentPerson20Filled from "~icons/fluent/person-20-filled";
	import FluentImage20Filled from "~icons/fluent/image-20-filled";
	import FluentDocument20Filled from "~icons/fluent/document-20-filled";
	import FluentBuildingGovernment20Filled from "~icons/fluent/building-government-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import ImageCropper from "#lib/component/ImageCropper.svelte";
	import { Button, IconButton } from "#lib/component/ui/index.js";

	let { data } = $props();

	const { form, errors, message, enhance, submitting } = superForm(
		untrack(() => data.form),
		{
			validators: valibotClient(createProfileSchema),
			multipleSubmits: "prevent",
			clearOnSubmit: "none",
			taintedMessage: null
		}
	);

	let previewUrl = $state<string | null>(null);
	let dragActive = $state(false);
	let fileInput: HTMLInputElement;
	let showCropper = $state(false);
	let cropImageUrl = $state<string | null>(null);

	const politicalViewsOptions = [
		"Liberal",
		"Conservative",
		"Socialist",
		"Libertarian",
		"Progressive",
		"Centrist",
		"Nationalist",
		"Green",
		"Social Democrat",
		"Other"
	];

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

	const uploadBoxClass = $derived(
		[
			"group relative w-full overflow-hidden rounded-sm border-2 border-dashed transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1 focus-visible:outline-none",
			$errors.logo
				? "border-red-500/50"
				: dragActive
					? "border-primary bg-primary/10"
					: $form.logo
						? "border-positive-bg/60 bg-positive-bg/5"
						: `border-primary/30${$submitting ? "" : " hover:border-primary/50 hover:bg-primary/10"}`,
			$submitting ? "opacity-50" : ""
		]
			.filter(Boolean)
			.join(" ")
	);

	function updatePreview(file: File) {
		if (previewUrl) {
			URL.revokeObjectURL(previewUrl);
		}
		previewUrl = URL.createObjectURL(file);
	}

	function clearImage() {
		if ($submitting) return;

		$form.logo = undefined;

		if (previewUrl) {
			URL.revokeObjectURL(previewUrl);
			previewUrl = null;
		}

		if (fileInput) {
			fileInput.value = "";
		}
	}

	$effect(() => {
		return () => {
			if (previewUrl) {
				URL.revokeObjectURL(previewUrl);
			}
		};
	});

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
</script>

<svelte:head>
	<title>{"Complete your profile · PsyOps"}</title>
</svelte:head>

<div class="w-full max-w-2xl space-y-6">
	<div class="flex flex-col items-center gap-3 text-center">
		<div class="flex size-16 items-center justify-center rounded-sm border border-politics/30 bg-politics-bg/15">
			<img src="/logo.svg" alt="Psyops" class="size-10" />
		</div>
		<p class="font-mono text-[10px] tracking-[0.24em] text-fg-muted uppercase">Step 2 · Your name</p>
		<h1 class="font-serif text-3xl leading-tight font-bold text-heading sm:text-4xl">Complete your profile</h1>
		<p class="mx-auto max-w-md text-fg-soft">Tell us about yourself to get started in PsyOps.</p>
	</div>

	{#if $message}
		<div class="flex items-start gap-3 rounded-sm border border-red-500/30 bg-red-600/10 p-4 text-red-300" role="alert">
			<p class="min-w-0 text-sm font-medium break-words">{$message}</p>
		</div>
	{/if}

	<!-- Form -->
	<form method="POST" enctype="multipart/form-data" use:enhance class="space-y-6">
		<!-- Profile Picture -->
		<div class="panel rounded-sm p-5 space-y-4">
			<div class="flex items-center gap-2">
				<FluentImage20Filled class="size-5 text-politics" />
				<h2 class="section-title">Profile picture (optional)</h2>
			</div>

			<div
				class="relative"
				role="region"
				aria-label="Upload profile image by dropping a file here"
				ondrop={handleDrop}
				ondragover={handleDragOver}
				ondragleave={handleDragLeave}
			>
				<input
					bind:this={fileInput}
					type="file"
					data-crop="own"
					id="logo"
					name="logo"
					accept="image/*"
					class="hidden"
					onchange={handleFileSelect}
					disabled={$submitting}
				/>

				<button type="button" onclick={() => fileInput?.click()} disabled={$submitting} class={uploadBoxClass}>
					{#if !$form.logo}
						<div class="flex min-h-[120px] flex-col items-center justify-center gap-3 p-6">
							<div class="rounded-full bg-primary/12 border border-primary/35 p-3">
								<FluentPerson20Filled class="size-8 text-primary-fg" />
							</div>
							<div class="text-center">
								<p class="text-base font-semibold text-fg">
									{#if dragActive}
										Drop image here
									{:else if $submitting}
										Uploading...
									{:else}
										Tap to upload logo
									{/if}
								</p>
								{#if !$submitting}
									<p class="mt-1 text-sm text-fg-muted">Images only • 5MB max</p>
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
									class="size-32 object-cover rounded-full"
								/>
							</div>
							<div
								class="absolute inset-0 flex items-center justify-center bg-surface-1/70 opacity-0 transition-opacity group-hover:opacity-100"
							>
								<p class="text-base font-semibold text-fg">Tap to change</p>
							</div>
						</div>
						<div class="border-t border-line/15 p-3 bg-surface-4/70">
							<p class="truncate text-sm font-medium text-fg" title={$form.logo.name}>
								{$form.logo.name}
							</p>
							<p class="text-xs text-fg-muted">
								{Math.round($form.logo.size / 1024)} KB
							</p>
						</div>
					{/if}
				</button>
				{#if previewUrl}
					<IconButton
						icon={FluentDismiss20Filled}
						label="Remove image"
						type="button"
						onclick={(e) => {
							e.stopPropagation();
							clearImage();
						}}
						disabled={$submitting}
						variant="secondary"
						size="sm"
						class="absolute top-2 right-2"
					/>
				{/if}
			</div>

			{#if $errors.logo}
				<p class="field-error">{$errors.logo}</p>
			{:else}
				<p class="field-hint">Will be converted to 128x128 WebP</p>
			{/if}
		</div>

		<!-- Username -->
		<div class="panel rounded-sm p-5 space-y-4">
			<div class="flex items-center gap-2">
				<FluentPerson20Filled class="size-5 text-politics" />
				<h2 class="section-title">Your identity</h2>
			</div>

			<div>
				<label for="name" class="field-label">
					Username <span class="text-red-400">*</span>
				</label>
				<input
					type="text"
					id="name"
					name="name"
					bind:value={$form.name}
					placeholder="Enter your username"
					maxlength="50"
					class={["field-control w-full rounded-sm px-3 py-2.5", { "border-red-500": $errors.name }]}
					disabled={$submitting}
				/>
				{#if $errors.name}
					<p class="field-error">{$errors.name}</p>
				{:else}
					<p class="field-hint">{$form.name?.length || 0}/50 characters</p>
				{/if}
			</div>
		</div>

		<!-- Political Views -->
		<div class="panel rounded-sm p-5 space-y-4">
			<div class="flex items-center gap-2">
				<FluentBuildingGovernment20Filled class="size-5 text-politics" />
				<h2 class="section-title">Political alignment (optional)</h2>
			</div>

			<div>
				<label for="politicalViews" class="field-label">Your political views</label>
				<select
					id="politicalViews"
					name="politicalViews"
					bind:value={$form.politicalViews}
					class="field-control w-full rounded-sm px-3 py-2.5"
					disabled={$submitting}
				>
					<option value="">Select your political alignment...</option>
					{#each politicalViewsOptions as option}
						<option value={option.toLowerCase()}>{option}</option>
					{/each}
				</select>
				<p class="field-hint">This helps others understand your political stance</p>
			</div>
		</div>

		<!-- Bio -->
		<div class="panel rounded-sm p-5 space-y-4">
			<div class="flex items-center gap-2">
				<FluentDocument20Filled class="size-5 text-politics" />
				<h2 class="section-title">About you (optional)</h2>
			</div>

			<div>
				<label for="bio" class="field-label">Short bio</label>
				<textarea
					id="bio"
					name="bio"
					bind:value={$form.bio}
					rows="4"
					placeholder="Tell others about yourself, your goals, and what you hope to achieve in PsyOps..."
					maxlength="500"
					class={["field-control w-full rounded-sm px-3 py-2.5", { "border-red-500": $errors.bio }]}
					disabled={$submitting}></textarea>
				{#if $errors.bio}
					<p class="field-error">{$errors.bio}</p>
				{:else}
					<p class="field-hint">{$form.bio?.length || 0}/500 characters</p>
				{/if}
			</div>
		</div>

		<div>
			<Button
				type="submit"
				variant="primary"
				block
				icon={FluentCheckmark20Filled}
				loading={$submitting}
				loadingText="Creating profile..."
				disabled={$submitting}
			>
				Create profile
			</Button>
		</div>
	</form>
</div>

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
