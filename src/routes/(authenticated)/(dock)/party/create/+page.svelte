<!-- src/routes/party/create/+page.svelte -->
<script lang="ts">
	import { untrack } from "svelte";
	import { superForm } from "sveltekit-superforms";
	import { valibotClient } from "sveltekit-superforms/adapters/valibot";
	import { createPartySchema } from "./schema";
	import { goto } from "$app/navigation";
	import ThreeAnimation from "#lib/component/ThreeAnimation.svelte";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentBuildingGovernment20Filled from "~icons/fluent/building-government-20-filled";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import FluentColor20Filled from "~icons/fluent/color-20-filled";
	import FluentDocument20Filled from "~icons/fluent/document-20-filled";
	import FluentImage20Filled from "~icons/fluent/image-20-filled";
	import FluentWarning20Filled from "~icons/fluent/warning-20-filled";
	import FluentClock20Filled from "~icons/fluent/clock-20-filled";
	import ImageCropper from "#lib/component/ImageCropper.svelte";
	import PartyTag from "#lib/component/PartyTag.svelte";
	import ResourceRequirements from "#lib/component/ResourceRequirements.svelte";
	import { PARTY_IDEOLOGIES } from "#lib/config/index.js";
	import { EditCooldownWarning } from "#lib/component/edit/index.js";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import { Button, buttonClass } from "#lib/component/ui/index.js";

	let { data } = $props();

	let showPartyAnim = $state(false);
	let pendingRedirect = $state("");

	const { form, errors, message, enhance, submitting, delayed } = superForm(
		untrack(() => data.form),
		{
			validators: valibotClient(createPartySchema),
			multipleSubmits: "prevent",
			clearOnSubmit: "none",
			taintedMessage: null,
			onResult: ({ result, cancel }) => {
				if (result.type === "redirect") {
					cancel();
					pendingRedirect = result.location;
					showPartyAnim = true;
				}
			}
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

	const ideologies = PARTY_IDEOLOGIES;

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

	// Cleanup on unmount
	$effect(() => {
		return () => {
			if (previewUrl) {
				URL.revokeObjectURL(previewUrl);
			}
		};
	});

	const canCreate = $derived(!data.isOnCooldown && data.canAfford);

	function handleCropComplete(croppedDataUrl: string) {
		showCropper = false;
		if (cropImageUrl) {
			URL.revokeObjectURL(cropImageUrl);
			cropImageUrl = null;
		}
		fetch(croppedDataUrl)
			.then((r) => r.blob())
			.then((blob) => {
				const croppedFile = new File([blob], "party-logo.png", { type: "image/png" });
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

<PageContainer maxWidth="3xl">
	<!-- Header -->
	<PageHeader
		title="Found a Party"
		subtitle={data.isIndependentRegion
			? `Registers in ${data.userRegion.name}`
			: data.userState
				? `Registers in ${data.userState.name}`
				: undefined}
		icon={FluentPeople20Filled}
		backHref="/party"
		backLabel="Parties"
	/>

	<!-- Cooldown Warning -->
	{#if data.isOnCooldown && data.cooldownEndsAt}
		<EditCooldownWarning cooldownEndsAt={data.cooldownEndsAt} entityName="party" />
	{/if}

	<!-- Independent region: founding forms a state -->
	{#if data.isIndependentRegion}
		<div class="bg-primary/12 border border-primary/35 text-primary-fg rounded-sm p-4 flex items-center gap-3">
			<FluentWarning20Filled class="size-5 shrink-0" />
			<p class="text-sm">
				{data.userRegion.name} has no state. Founding here forms
				<strong class="text-fg">the {data.userRegion.newStateName}</strong>; first election in 3 days.
			</p>
		</div>
	{/if}

	<!-- Error Message -->
	{#if $message}
		<div class="bg-red-600/10 border border-red-500/30 text-red-300 rounded-sm p-4 flex items-center gap-3">
			<p class="text-sm font-medium">{$message}</p>
		</div>
	{/if}

	<!-- Form -->
	<form method="POST" enctype="multipart/form-data" use:enhance class="space-y-6">
		<!-- Party Name -->
		<div class="panel rounded-sm p-5 space-y-3">
			<div class="flex items-center gap-2">
				<FluentFlag20Filled class="size-5 text-primary" />
				<h2 class="section-title">Name</h2>
			</div>

			<div class="space-y-4">
				<div>
					<label for="name" class="field-label">
						Party Name <span class="text-red-400">*</span>
					</label>
					<input
						type="text"
						id="name"
						name="name"
						bind:value={$form.name}
						placeholder="e.g., Progressive Alliance Party"
						maxlength="100"
						class={["field-control rounded-sm px-3 py-2.5 w-full", { "border-red-500": $errors.name }]}
						disabled={$submitting || !canCreate}
					/>
					{#if $errors.name}
						<p class="field-error">{$errors.name}</p>
					{:else}
						<p class="field-hint">{$form.name?.length || 0}/100</p>
					{/if}
				</div>

				<div>
					<label for="abbreviation" class="field-label">Abbreviation (optional)</label>
					<input
						type="text"
						id="abbreviation"
						name="abbreviation"
						bind:value={$form.abbreviation}
						placeholder="e.g., PROG"
						maxlength="4"
						class={["field-control rounded-sm px-3 py-2.5 w-full", { "border-red-500": $errors.abbreviation }]}
						disabled={$submitting || !canCreate}
					/>
					{#if $errors.abbreviation}
						<p class="field-error">{$errors.abbreviation}</p>
					{:else}
						<p class="field-hint">
							{$form.abbreviation?.length || 0}/4 · letters and digits
						</p>
					{/if}
				</div>
			</div>
		</div>

		<!-- Party Logo -->
		<div class="panel rounded-sm p-5 space-y-3">
			<div class="flex items-center gap-2">
				<FluentImage20Filled class="size-5 text-primary" />
				<h2 class="section-title">Emblem</h2>
			</div>

			<div
				class="relative"
				role="region"
				aria-label="Upload party logo by dropping a file here"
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
					disabled={$submitting || !canCreate}
				/>

				<button
					type="button"
					onclick={() => fileInput?.click()}
					disabled={$submitting || !canCreate}
					class={[
						"group relative w-full overflow-hidden rounded-sm border-2 border-dashed transition-colors duration-200",
						dragActive
							? "border-primary bg-primary/12"
							: $form.logo
								? "border-positive/50 bg-positive-bg/10"
								: "border-line/20",
						!$submitting && !$form.logo && canCreate && "hover:border-primary/55 hover:bg-primary/10",
						{ "opacity-50": $submitting || !canCreate, "border-red-500": $errors.logo }
					]}
				>
					{#if !$form.logo}
						<div class="flex min-h-[120px] flex-col items-center justify-center gap-3 p-6">
							<div class="rounded-full bg-primary/12 p-3">
								<FluentImage20Filled class="size-8 text-primary-fg" />
							</div>
							<div class="text-center">
								<p class="text-base font-semibold text-fg">
									{#if dragActive}
										Drop logo here
									{:else if $submitting}
										Uploading...
									{:else}
										Tap to upload party logo
									{/if}
								</p>
								{#if !$submitting && canCreate}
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
									alt="Party logo preview"
									class="size-24 object-contain rounded-sm"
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
					<button
						aria-label="Remove image"
						type="button"
						onclick={(e) => {
							e.stopPropagation();
							clearImage();
						}}
						disabled={$submitting || !canCreate}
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

		<!-- Party Color -->
		<div class="panel rounded-sm p-5 space-y-3">
			<div class="flex items-center gap-2">
				<FluentColor20Filled class="size-5 text-primary" />
				<h2 class="section-title">Colour</h2>
			</div>

			<div class="grid grid-cols-5 gap-2 sm:grid-cols-10">
				{#each colorPresets as color (color.value)}
					<button
						type="button"
						class={[
							"size-12 rounded-sm border border-line/15 transition-shadow focus:outline-none focus-visible:ring-2 focus-visible:ring-primary",
							$form.color === color.value && "ring-2 ring-fg ring-offset-2 ring-offset-surface-6",
							{ "opacity-50": !canCreate }
						]}
						style="background-color: {color.value}"
						aria-label={color.name}
						aria-pressed={$form.color === color.value}
						title={color.name}
						onclick={() => ($form.color = color.value)}
						disabled={$submitting || !canCreate}
					></button>
				{/each}
			</div>

			<div class="flex items-center gap-3 pt-2">
				<label for="color" class="text-sm font-medium text-fg-body">Custom:</label>
				<input
					type="color"
					id="color"
					name="color"
					bind:value={$form.color}
					class="h-10 w-20 rounded-sm border border-line/20 bg-surface-0 cursor-pointer"
					disabled={$submitting || !canCreate}
				/>
				<span class="text-sm text-fg-muted">{$form.color}</span>
			</div>

			{#if $errors.color}
				<p class="field-error">{$errors.color}</p>
			{/if}

			<!-- Poster preview -->
			<div class="panel-muted rounded-sm overflow-hidden text-center">
				<div class="h-1.5" style:background-color={$form.color}></div>
				<div class="p-4">
					<div
						class="mx-auto mb-2 size-16 overflow-hidden rounded-full border-4 flex items-center justify-center"
						style="background-color: {$form.color}; border-color: {$form.color}"
					>
						{#if previewUrl}
							<img decoding="async" src={previewUrl} alt="Logo preview" class="size-full object-cover" />
						{:else}
							<FluentPeople20Filled class="size-7 text-fg" />
						{/if}
					</div>
					<p class="font-serif text-2xl font-black uppercase leading-none text-fg break-words">
						{$form.name || "Your Party"}
					</p>
					<div class="mt-2 flex justify-center">
						<PartyTag abbreviation={$form.abbreviation || "ABC"} color={$form.color} />
					</div>
				</div>
			</div>
		</div>

		<!-- Ideology -->
		<div class="panel rounded-sm p-5 space-y-3">
			<div class="flex items-center gap-2">
				<FluentBuildingGovernment20Filled class="size-5 text-primary" />
				<h2 class="section-title">Ideology</h2>
			</div>

			<div>
				<label for="ideology" class="field-label">
					Ideology <span class="text-red-400">*</span>
				</label>
				<select
					id="ideology"
					name="ideology"
					bind:value={$form.ideology}
					class={["field-control rounded-sm px-3 py-2.5 w-full", { "border-red-500": $errors.ideology }]}
					disabled={$submitting || !canCreate}
				>
					<option value="">Select an ideology...</option>
					{#each ideologies as ideologyOption (ideologyOption)}
						<option value={ideologyOption.toLowerCase()}>{ideologyOption}</option>
					{/each}
				</select>
				{#if $errors.ideology}
					<p class="field-error">{$errors.ideology}</p>
				{/if}
			</div>
		</div>

		<!-- Description -->
		<div class="panel rounded-sm p-5 space-y-3">
			<div class="flex items-center gap-2">
				<FluentDocument20Filled class="size-5 text-primary" />
				<h2 class="section-title">Manifesto</h2>
			</div>

			<textarea
				id="description"
				name="description"
				bind:value={$form.description}
				rows="6"
				placeholder="We stand for…"
				class="field-control rounded-sm px-3 py-2.5 w-full"
				disabled={$submitting || !canCreate}></textarea>
		</div>

		<!-- Cost & Cooldown -->
		<ResourceRequirements costs={{ currency: data.creationCost }} available={{ currency: data.userBalance }} />

		<div class="flex items-center justify-between p-3 md:p-4 panel-muted rounded-sm">
			<div class="flex items-center gap-2">
				<FluentClock20Filled class="size-4 md:size-5 text-fg-muted" />
				<span class="text-xs md:text-sm text-fg-muted">Creation Cooldown</span>
			</div>
			<span class="font-bold text-fg text-base md:text-lg">
				{data.cooldownDays} days
			</span>
		</div>

		<!-- Submit -->
		<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
			<Button href="/party" variant="secondary" disabled={$submitting}>Cancel</Button>
			<Button
				type="submit"
				variant="primary"
				disabled={$submitting || !canCreate}
				icon={FluentCheckmark20Filled}
				loading={$delayed}
				loadingText="Creating..."
			>
				{data.isIndependentRegion
					? "Create Party & Form State"
					: `Create Party (${data.creationCost.toLocaleString()})`}
			</Button>
		</div>
	</form>
</PageContainer>

{#if showPartyAnim}
	<ThreeAnimation
		variant="party"
		onComplete={() => {
			showPartyAnim = false;
			if (pendingRedirect) goto(pendingRedirect);
		}}
	/>
{/if}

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
