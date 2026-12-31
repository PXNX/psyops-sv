<!-- src/routes/(authenticated)/(dock)/newspaper/create/+page.svelte -->
<script lang="ts">
	import { untrack } from "svelte";
	import { superForm } from "sveltekit-superforms";
	import { valibotClient } from "sveltekit-superforms/adapters/valibot";
	import { newspaperSchema } from "./schema";
	import { SCHEMA_LIMITS } from "#lib/config/validation/schema-limits.js";
	import FluentImage20Filled from "~icons/fluent/image-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import FluentInfo20Filled from "~icons/fluent/info-20-filled";
	import FluentNews20Filled from "~icons/fluent/news-20-filled";
	import FluentTextFont20Filled from "~icons/fluent/text-font-20-filled";
	import FluentShieldCheckmark20Filled from "~icons/fluent/shield-checkmark-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import ImageCropper from "#lib/component/ImageCropper.svelte";
	import Button from "#lib/component/ui/Button.svelte";
	import { buttonClass } from "#lib/component/ui/styles.js";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import MastheadPreview from "./MastheadPreview.svelte";

	let { data } = $props();

	const { form, errors, message, enhance, submitting, delayed } = superForm(
		untrack(() => data.form),
		{
			validators: valibotClient(newspaperSchema),
			multipleSubmits: "prevent"
		}
	);

	const nameMax = SCHEMA_LIMITS.NEWSPAPER_NAME_MAX;
	const nameLength = $derived($form.name?.length ?? 0);
	const taglineLength = $derived($form.background?.length ?? 0);

	let previewUrl = $state<string | null>(null);
	let dragActive = $state(false);
	let fileInput: HTMLInputElement;
	let showCropper = $state(false);
	let cropImageUrl = $state<string | null>(null);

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
		if (previewUrl) {
			URL.revokeObjectURL(previewUrl);
		}
		previewUrl = null;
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
</script>

<PageContainer maxWidth="5xl">
	<PageHeader
		title="Found a newspaper"
		subtitle="Give your publication a masthead, a tagline and a mark for the stand."
		backHref="/newspaper"
		backLabel="Newspapers"
	/>

	<!-- Success redirects to the new paper, so any message here is an error. -->
	{#if $message}
		<div
			role="alert"
			class="flex items-start gap-3 rounded-sm border border-hostile/30 bg-hostile/10 px-4 py-3 text-sm text-hostile-fg"
		>
			<FluentInfo20Filled class="mt-0.5 size-4 shrink-0" />
			<p class="min-w-0 flex-1">{$message}</p>
		</div>
	{/if}

	<div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
		<form method="POST" enctype="multipart/form-data" use:enhance class="min-w-0 space-y-6">
			<!-- Masthead -->
			<section class="panel space-y-5 rounded-sm p-4 sm:p-5">
				<div class="flex items-center gap-2">
					<FluentTextFont20Filled class="size-4 text-friendly" />
					<h2 class="section-title">Masthead</h2>
				</div>

				<div>
					<label for="name" class="field-label">
						Newspaper name <span class="text-hostile-fg">*</span>
					</label>
					<input
						type="text"
						id="name"
						name="name"
						bind:value={$form.name}
						placeholder="e.g., The Daily Chronicle"
						maxlength={nameMax}
						class={["field-control w-full rounded-sm px-3 py-2.5", { "border-hostile": $errors.name }]}
						aria-invalid={$errors.name ? "true" : undefined}
						disabled={$submitting}
					/>
					{#if $errors.name}
						<p class="field-error">{$errors.name}</p>
					{:else}
						<p class="field-hint flex items-center justify-between gap-2">
							<span>The name readers see on the stand.</span>
							<span class="shrink-0 font-mono {nameLength >= nameMax ? 'text-hostile-fg' : ''}">
								{nameLength}/{nameMax}
							</span>
						</p>
					{/if}
				</div>

				<div>
					<label for="background" class="field-label">
						Tagline <span class="font-normal text-fg-muted">(optional)</span>
					</label>
					<textarea
						id="background"
						name="background"
						bind:value={$form.background}
						rows="3"
						placeholder="What your paper stands for"
						class="field-control w-full rounded-sm px-3 py-2.5"
						disabled={$submitting}></textarea>
					<p class="field-hint flex items-center justify-between gap-2">
						<span>Shown under your masthead and on the newsstand.</span>
						<span class="shrink-0 font-mono">{taglineLength}</span>
					</p>
				</div>
			</section>

			<!-- Logo -->
			<section class="panel space-y-4 rounded-sm p-4 sm:p-5">
				<div class="flex items-center gap-2">
					<FluentImage20Filled class="size-4 text-friendly" />
					<h2 class="section-title">Logo</h2>
					<span class="ml-auto text-[10px] uppercase tracking-wide text-fg-muted">Optional</span>
				</div>

				<!-- svelte-ignore a11y_no_static_element_interactions -- drop target only; the button inside handles clicks and keys -->
				<div class="relative" ondrop={handleDrop} ondragover={handleDragOver} ondragleave={handleDragLeave}>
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

					<button
						type="button"
						onclick={() => fileInput?.click()}
						disabled={$submitting}
						class="group relative w-full overflow-hidden rounded-sm border border-dashed transition-colors duration-200 {dragActive
							? 'border-friendly/70 bg-friendly/10'
							: previewUrl
								? 'border-positive/40'
								: 'border-line/20'} {!$submitting && !previewUrl ? 'hover:border-friendly/55' : ''} {$submitting
							? 'opacity-50'
							: ''} {$errors.logo ? 'border-hostile' : ''}"
					>
						{#if !previewUrl}
							<div class="flex min-h-[120px] flex-col items-center justify-center gap-3 p-6">
								<FluentImage20Filled class="size-8 text-friendly" />
								<div class="text-center">
									<p class="text-sm font-semibold text-fg">
										{#if dragActive}
											Drop logo here
										{:else if $submitting}
											Uploading...
										{:else}
											Upload logo
										{/if}
									</p>
									{#if !$submitting}
										<p class="mt-1 font-mono text-xs text-fg-muted">
											Images only · {SCHEMA_LIMITS.LOGO_MAX_SIZE_MB}MB max
										</p>
									{/if}
								</div>
							</div>
						{:else}
							<div class="relative">
								<div class="flex items-center justify-center p-6">
									<img
										loading="lazy"
										decoding="async"
										src={previewUrl}
										alt="Logo preview"
										class="size-24 rounded-sm object-contain"
									/>
								</div>
								<div
									class="absolute inset-0 flex items-center justify-center bg-surface-1/70 opacity-0 transition-opacity group-hover:opacity-100"
								>
									<p class="text-base font-semibold text-fg">Tap to change</p>
								</div>
							</div>
							{#if $form.logo}
								<div class="border-t border-line/10 p-3 text-left">
									<p class="truncate text-sm font-medium text-fg" title={$form.logo.name}>
										{$form.logo.name}
									</p>
									<p class="font-mono text-xs text-fg-muted">
										{Math.round($form.logo.size / 1024)} KB
									</p>
								</div>
							{/if}
						{/if}
					</button>
					{#if previewUrl && $form.logo}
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
					<p class="field-hint">PNG, JPEG, WebP or GIF. The image is cropped to a square and converted for you.</p>
				{/if}
			</section>

			<div class="flex flex-col-reverse gap-2 sm:flex-row">
				<Button href="/newspaper" variant="secondary" grow disabled={$submitting}>Cancel</Button>
				<Button
					type="submit"
					variant="primary"
					grow
					disabled={$submitting}
					loading={$delayed}
					loadingText="Creating..."
					icon={FluentCheckmark20Filled}
				>
					Found newspaper
				</Button>
			</div>
		</form>

		<aside class="space-y-3 lg:sticky lg:top-6">
			<div class="panel rounded-sm p-3">
				<div class="mb-2 flex items-center justify-between gap-2">
					<h2 class="section-title">
						<FluentNews20Filled class="size-4 text-friendly" />
						Live preview
					</h2>
					<span class="font-mono text-[10px] uppercase tracking-wide text-fg-muted">Draft</span>
				</div>
				<MastheadPreview name={$form.name ?? ""} tagline={$form.background ?? ""} logoUrl={previewUrl} />
				<p class="field-hint">How your paper will look on the newsstand.</p>
			</div>

			<div class="panel rounded-sm p-4">
				<h2 class="section-title">
					<FluentShieldCheckmark20Filled class="size-4 text-primary-fg" />
					Before you publish
				</h2>
				<ul class="mt-3 space-y-2.5 text-xs text-fg-soft">
					<li class="flex gap-2">
						<FluentCheckmark20Filled class="mt-0.5 size-3.5 shrink-0 text-positive" />
						<span>Pick a masthead no other paper uses.</span>
					</li>
					<li class="flex gap-2">
						<FluentPeople20Filled class="mt-0.5 size-3.5 shrink-0 text-friendly" />
						<span>Each player can own one newspaper.</span>
					</li>
					<li class="flex gap-2">
						<FluentImage20Filled class="mt-0.5 size-3.5 shrink-0 text-primary-fg" />
						<span>A logo is optional, but it makes the stand feel like home.</span>
					</li>
				</ul>
			</div>
		</aside>
	</div>
</PageContainer>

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
