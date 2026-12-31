<script lang="ts">
	import { untrack } from "svelte";
	import { superForm } from "sveltekit-superforms";
	import { valibotClient } from "sveltekit-superforms/adapters/valibot";
	import { createBlocSchema } from "./schema";
	import { SCHEMA_LIMITS } from "#lib/config/validation/schema-limits.js";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import FluentColor20Filled from "~icons/fluent/color-20-filled";
	import FluentDocument20Filled from "~icons/fluent/document-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentImage20Filled from "~icons/fluent/image-20-filled";
	import FluentBuildingGovernment20Filled from "~icons/fluent/building-government-20-filled";
	import FluentCrown20Filled from "~icons/fluent/crown-20-filled";
	import FluentPeopleTeam20Filled from "~icons/fluent/people-team-20-filled";
	import FluentMoney20Filled from "~icons/fluent/money-20-filled";
	import FluentClock20Filled from "~icons/fluent/clock-20-filled";
	import FluentWarning20Filled from "~icons/fluent/warning-20-filled";
	import ImageCropper from "#lib/component/ImageCropper.svelte";
	import Logo from "#lib/component/Logo.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import { Badge, Button, buttonClass } from "#lib/component/ui/index.js";

	let { data } = $props();

	const { form, errors, message, enhance, submitting, delayed } = superForm(
		untrack(() => data.form),
		{
			validators: valibotClient(createBlocSchema),
			multipleSubmits: "prevent"
		}
	);

	let previewUrl = $state<string | null>(null);
	let dragActive = $state(false);
	let fileInput: HTMLInputElement;
	let showCropper = $state(false);
	let cropImageUrl = $state<string | null>(null);

	const colorPresets = [
		{ name: "Blue", value: "#3b82f6" },
		{ name: "Red", value: "#ef4444" },
		{ name: "Green", value: "#10b981" },
		{ name: "Purple", value: "#8b5cf6" },
		{ name: "Orange", value: "#f97316" },
		{ name: "Pink", value: "#ec4899" },
		{ name: "Yellow", value: "#eab308" },
		{ name: "Indigo", value: "#6366f1" },
		{ name: "Teal", value: "#14b8a6" },
		{ name: "Amber", value: "#f59e0b" }
	];

	const errorCount = $derived(Object.values($errors).filter(Boolean).length);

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
				const croppedFile = new File([blob], "bloc-logo.png", { type: "image/png" });
				$form.logo = croppedFile;
				if (previewUrl) URL.revokeObjectURL(previewUrl);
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

	// Cleanup on unmount
	$effect(() => {
		return () => {
			if (previewUrl) {
				URL.revokeObjectURL(previewUrl);
			}
		};
	});

	const dropzoneClass = $derived(
		[
			"group relative w-full overflow-hidden rounded-sm border-2 border-dashed transition-all duration-200 active:scale-[0.98]",
			dragActive
				? "border-primary bg-primary/10"
				: previewUrl
					? "border-positive/50 bg-positive-bg/10"
					: "border-primary/30",
			!$submitting && !previewUrl ? "hover:border-primary/50 hover:bg-primary/10" : "",
			$submitting || data.onCooldown ? "opacity-50" : "",
			$errors.logo ? "input-error" : ""
		]
			.filter(Boolean)
			.join(" ")
	);
</script>

<PageContainer maxWidth="3xl">
	<PageHeader
		title="Draft a Charter"
		subtitle="Found an alliance of states"
		icon={FluentFlag20Filled}
		backHref="/bloc"
		backLabel="Blocs"
	/>

	<!-- Live preview of the charter while it is drafted -->
	<section class="panel relative overflow-hidden rounded-sm" aria-label="Charter preview">
		<div class="h-2 transition-colors" style:background-color={$form.color}></div>
		<div class="flex items-center gap-4 p-4 sm:p-5">
			<div
				class="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full border-2"
				style="border-color: {$form.color}; background-color: {$form.color}26;"
			>
				{#if previewUrl}
					<img decoding="async" src={previewUrl} alt="Bloc seal preview" class="size-full object-cover" />
				{:else}
					<FluentFlag20Filled class="size-8" style="color: {$form.color}" />
				{/if}
			</div>
			<div class="min-w-0 flex-1">
				<p class="text-[10px] tracking-[0.25em] text-fg-muted uppercase">Charter preview</p>
				<p class="truncate font-serif text-2xl font-black text-fg">{$form.name || "Your Alliance"}</p>
				<p class="truncate text-xs text-fg-muted">{$form.description || "No preamble yet"}</p>
			</div>
		</div>
	</section>

	<!-- Requirements and cost, in full before the charter is signed -->
	<section class="panel-muted space-y-3 rounded-sm p-4">
		<div class="flex items-center gap-3">
			<Logo
				src={data.state.logo}
				alt={data.state.name}
				class="size-10"
				placeholderIcon={FluentBuildingGovernment20Filled}
			/>
			<div class="min-w-0 flex-1">
				<p class="text-[10px] tracking-[0.2em] text-fg-muted uppercase">Founding state</p>
				<a
					href="/state/{data.state.id}"
					class="block truncate font-serif text-lg font-bold text-fg hover:text-primary-hover"
				>
					{data.state.name}
				</a>
			</div>
			<Badge
				tone={data.onCooldown ? "amber" : "green"}
				icon={data.onCooldown ? FluentClock20Filled : FluentCheckmark20Filled}
			>
				{data.onCooldown ? `${data.timeRemaining}h cooldown` : "Ready to found"}
			</Badge>
		</div>
		<ul class="grid gap-1.5 text-xs text-fg-muted sm:grid-cols-2">
			<li class="flex items-start gap-2">
				<FluentFlag20Filled class="mt-0.5 size-4 shrink-0 text-primary-fg" />
				<span>Your state joins the new bloc as its first signatory.</span>
			</li>
			<li class="flex items-start gap-2">
				<FluentCrown20Filled class="mt-0.5 size-4 shrink-0 text-primary-fg" />
				<span>You lead it until the member states elect a leader.</span>
			</li>
			<li class="flex items-start gap-2">
				<FluentPeopleTeam20Filled class="mt-0.5 size-4 shrink-0 text-primary-fg" />
				<span>Other states apply; member states vote on admission.</span>
			</li>
			<li class="flex items-start gap-2">
				<FluentMoney20Filled class="mt-0.5 size-4 shrink-0 text-positive-fg" />
				<span>Founding is free. A 24h cooldown follows bloc changes.</span>
			</li>
		</ul>
	</section>

	{#if data.onCooldown}
		<div class="flex items-center gap-3 rounded-sm border border-primary/35 bg-primary/12 p-4">
			<FluentClock20Filled class="size-5 shrink-0 text-primary-fg" />
			<p class="text-sm font-medium text-primary-fg">
				{data.timeRemaining}h until your state may found, join or leave a bloc.
			</p>
		</div>
	{/if}

	{#if $message}
		<div
			class="flex items-center gap-3 rounded-sm border p-4 {$message.includes('success')
				? 'border-positive/30 bg-positive-bg/18 text-positive-fg'
				: 'border-hostile/30 bg-hostile/10 text-hostile-fg'}"
			role="status"
			aria-live="polite"
		>
			{#if $message.includes("success")}
				<FluentCheckmark20Filled class="size-5 shrink-0" />
			{:else}
				<FluentWarning20Filled class="size-5 shrink-0" />
			{/if}
			<p class="text-sm font-medium">{$message}</p>
		</div>
	{/if}

	<form method="POST" enctype="multipart/form-data" use:enhance class="space-y-6">
		<div class="panel space-y-3 rounded-sm p-5">
			<div class="flex items-center gap-2">
				<FluentFlag20Filled class="size-5 text-primary-fg" />
				<h2 class="section-title">Name</h2>
			</div>

			<div>
				<label for="name" class="field-label">
					Bloc Name <span class="text-hostile-fg">*</span>
				</label>
				<input
					type="text"
					id="name"
					name="name"
					bind:value={$form.name}
					placeholder="e.g., Eastern Defense Alliance"
					maxlength={SCHEMA_LIMITS.BLOC_NAME_MAX}
					class={["field-control w-full rounded-sm px-3 py-2.5", { "input-error": $errors.name }]}
					disabled={$submitting || data.onCooldown}
				/>
				{#if $errors.name}
					<p class="field-error">{$errors.name}</p>
				{:else}
					<p class="field-hint">{$form.name?.length || 0}/{SCHEMA_LIMITS.BLOC_NAME_MAX} characters</p>
				{/if}
			</div>
		</div>

		<div class="panel space-y-3 rounded-sm p-5">
			<div class="flex items-center gap-2">
				<FluentImage20Filled class="size-5 text-primary-fg" />
				<h2 class="section-title">Seal</h2>
			</div>

			<div
				class="relative"
				role="region"
				aria-label="Upload bloc logo by dropping a file here"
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
					disabled={$submitting || data.onCooldown}
				/>

				<button
					type="button"
					onclick={() => fileInput?.click()}
					disabled={$submitting || data.onCooldown}
					class={dropzoneClass}
				>
					{#if !previewUrl}
						<div class="flex min-h-[120px] flex-col items-center justify-center gap-3 p-6">
							<div class="rounded-full bg-primary/15 p-3 transition-colors group-hover:bg-primary/20">
								<FluentImage20Filled class="size-8 text-primary-fg" />
							</div>
							<div class="text-center">
								<p class="text-base font-semibold text-fg">
									{#if dragActive}
										Drop logo here
									{:else if $submitting}
										Uploading...
									{:else}
										Tap to upload bloc seal
									{/if}
								</p>
								{#if !$submitting}
									<p class="mt-1 text-sm text-fg-muted">Images only • 5MB max</p>
								{/if}
							</div>
						</div>
					{:else}
						<div class="relative">
							<div class="flex items-center justify-center bg-surface-4/70 p-6">
								<img
									loading="lazy"
									decoding="async"
									src={previewUrl}
									alt="Bloc logo preview"
									class="size-24 rounded-sm object-contain"
								/>
							</div>
							<div
								class="absolute inset-0 flex items-center justify-center bg-surface-1/60 opacity-0 transition-opacity group-hover:opacity-100"
							>
								<p class="text-base font-semibold text-fg">Tap to change</p>
							</div>
						</div>
						{#if $form.logo}
							<div class="border-t border-line/15 bg-surface-4/70 p-3">
								<p class="truncate text-sm font-medium text-fg" title={$form.logo.name}>
									{$form.logo.name}
								</p>
								<p class="text-xs text-fg-muted">
									{Math.round($form.logo.size / 1024)} KB
								</p>
							</div>
						{/if}
					{/if}
				</button>
				{#if previewUrl && $form.logo}
					<button
						type="button"
						aria-label="Remove logo"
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
						✕
					</button>
				{/if}
			</div>

			{#if $errors.logo}
				<p class="field-error">{$errors.logo}</p>
			{:else}
				<p class="field-hint">Optional · max 5MB</p>
			{/if}
		</div>

		<div class="panel space-y-3 rounded-sm p-5">
			<div class="flex items-center gap-2">
				<FluentColor20Filled class="size-5 text-primary-fg" />
				<h2 class="section-title">Colour</h2>
			</div>

			<div class="grid grid-cols-5 gap-2 sm:grid-cols-10">
				{#each colorPresets as color (color.value)}
					<button
						type="button"
						class={[
							"size-12 rounded-sm transition-all hover:brightness-110",
							{ "ring-4 ring-fg": $form.color === color.value }
						]}
						style="background-color: {color.value}"
						aria-label={color.name}
						aria-pressed={$form.color === color.value}
						title={color.name}
						onclick={() => ($form.color = color.value)}
						disabled={$submitting || data.onCooldown}
					></button>
				{/each}
			</div>

			<div class="flex items-center gap-3 pt-2">
				<label for="color" class="text-sm font-medium text-fg-soft">Custom:</label>
				<input
					type="color"
					id="color"
					name="color"
					bind:value={$form.color}
					class="field-control h-10 w-20 cursor-pointer rounded-sm"
					disabled={$submitting || data.onCooldown}
				/>
				<span class="text-sm text-fg-muted">{$form.color}</span>
			</div>
		</div>

		<div class="panel space-y-3 rounded-sm p-5">
			<div class="flex items-center gap-2">
				<FluentDocument20Filled class="size-5 text-primary-fg" />
				<h2 class="section-title">Preamble</h2>
			</div>

			<label for="description" class="sr-only">Preamble</label>
			<textarea
				id="description"
				name="description"
				bind:value={$form.description}
				rows="6"
				maxlength={SCHEMA_LIMITS.BLOC_DESCRIPTION_MAX}
				placeholder="We, the undersigned states…"
				class={["field-control w-full rounded-sm px-3 py-2.5", { "input-error": $errors.description }]}
				disabled={$submitting || data.onCooldown}></textarea>
			{#if $errors.description}
				<p class="field-error">{$errors.description}</p>
			{:else}
				<p class="field-hint">
					{$form.description?.length || 0}/{SCHEMA_LIMITS.BLOC_DESCRIPTION_MAX} characters
				</p>
			{/if}
		</div>

		{#if errorCount > 0}
			<div
				class="flex items-center gap-2 rounded-sm border border-hostile/30 bg-hostile/10 p-3 text-sm text-hostile-fg"
			>
				<FluentWarning20Filled class="size-5 shrink-0" />
				<span>{errorCount} field{errorCount === 1 ? "" : "s"} need{errorCount === 1 ? "s" : ""} attention.</span>
			</div>
		{/if}

		<Button
			type="submit"
			block
			disabled={$submitting || data.onCooldown}
			loading={$delayed}
			loadingText="Creating..."
			icon={FluentCheckmark20Filled}
		>
			Sign the charter
		</Button>
	</form>
</PageContainer>

{#if showCropper && cropImageUrl}
	<ImageCropper
		imageUrl={cropImageUrl}
		aspectRatio={1}
		title="Crop Bloc Logo"
		cropButtonText="Use this crop"
		onCrop={handleCropComplete}
		onCancel={handleCropCancel}
	/>
{/if}
