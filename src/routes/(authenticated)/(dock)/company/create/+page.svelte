<!-- src/routes/company/create/+page.svelte -->
<script lang="ts">
	import { untrack } from "svelte";
	import { superForm } from "sveltekit-superforms";
	import { valibotClient } from "sveltekit-superforms/adapters/valibot";
	import { createCompanySchema } from "./schema";
	import { goto } from "$app/navigation";
	import ThreeAnimation from "#lib/component/ThreeAnimation.svelte";
	import FluentBriefcase20Filled from "~icons/fluent/briefcase-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentClock20Filled from "~icons/fluent/clock-20-filled";
	import FluentImage20Filled from "~icons/fluent/image-20-filled";
	import FluentWarning20Filled from "~icons/fluent/warning-20-filled";
	import ImageCropper from "#lib/component/ImageCropper.svelte";
	import ResourceRequirements from "#lib/component/ResourceRequirements.svelte";
	import { buttonClass } from "#lib/component/ui/styles.js";
	import Button from "#lib/component/ui/Button.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import { formatDateTime } from "#lib/utils/formatting.js";
	import { SCHEMA_LIMITS } from "#lib/config/validation/schema-limits.js";

	let { data } = $props();

	let showCompanyAnim = $state(false);
	let pendingRedirect = $state("");

	const { form, errors, message, enhance, submitting, delayed } = superForm(
		untrack(() => data.form),
		{
			validators: valibotClient(createCompanySchema),
			multipleSubmits: "prevent",
			clearOnSubmit: "none",
			taintedMessage: null,
			onResult: ({ result, cancel }) => {
				if (result.type === "redirect") {
					cancel();
					pendingRedirect = result.location;
					showCompanyAnim = true;
				}
			}
		}
	);

	// Limits come from the same schema the server validates with, so the
	// counters and hints can never drift from what is accepted.
	const nameMax = SCHEMA_LIMITS.COMPANY_NAME_MAX;
	const nameMin = SCHEMA_LIMITS.MIN_NAME_LENGTH;
	const descriptionMax = SCHEMA_LIMITS.COMPANY_DESCRIPTION_MAX;
	const logoMaxMb = SCHEMA_LIMITS.LOGO_MAX_SIZE_MB;

	let previewUrl = $state<string | null>(null);
	let dragActive = $state(false);
	let fileInput: HTMLInputElement;
	let showCropper = $state(false);
	let cropImageUrl = $state<string | null>(null);

	const errorList = $derived(
		Object.entries($errors).flatMap(([field, messages]) =>
			(messages ?? []).map((text) => ({ field: field === "_errors" ? "Form" : field, text }))
		)
	);

	// Calculate time remaining for cooldown
	function formatTimeRemaining(cooldownEnd: string): string {
		const now = new Date();
		const end = new Date(cooldownEnd);
		const diff = end.getTime() - now.getTime();

		const days = Math.floor(diff / (1000 * 60 * 60 * 24));
		const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
		const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

		if (days > 0) {
			return `${days} day${days !== 1 ? "s" : ""}, ${hours} hour${hours !== 1 ? "s" : ""}`;
		} else if (hours > 0) {
			return `${hours} hour${hours !== 1 ? "s" : ""}, ${minutes} minute${minutes !== 1 ? "s" : ""}`;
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
			if (!previewUrl.startsWith("http")) URL.revokeObjectURL(previewUrl);
			previewUrl = null;
		}

		if (fileInput) {
			fileInput.value = "";
		}
	}

	// Cleanup on unmount
	$effect(() => {
		return () => {
			if (previewUrl && !previewUrl.startsWith("http")) {
				URL.revokeObjectURL(previewUrl);
			}
		};
	});

	const canCreate = $derived(!data.isOnCooldown && data.canAfford && !!data.registrationRegion);

	const dropzoneClass = $derived(
		[
			"group relative w-full overflow-hidden rounded-sm border-2 border-dashed transition-colors duration-200",
			dragActive
				? "border-primary bg-primary/12"
				: $form.logo
					? "border-positive/50 bg-positive-bg/10"
					: "border-line/20",
			!$submitting && !$form.logo && canCreate ? "hover:border-primary/55 hover:bg-primary/10" : "",
			$submitting || !canCreate ? "opacity-50" : "",
			$errors.logo ? "border-hostile" : ""
		]
			.filter(Boolean)
			.join(" ")
	);

	function handleCropComplete(croppedDataUrl: string) {
		showCropper = false;
		if (cropImageUrl) {
			URL.revokeObjectURL(cropImageUrl);
			cropImageUrl = null;
		}
		fetch(croppedDataUrl)
			.then((r) => r.blob())
			.then((blob) => {
				const croppedFile = new File([blob], "company-logo.png", { type: "image/png" });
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

	const previewName = $derived($form.name?.trim() || "Untitled filing");
	const previewDescription = $derived($form.description?.trim() || "The objects of the company will appear here.");
	const docketNo = $derived(
		`C-${String(data.registrationRegion?.id ?? 0).padStart(3, "0")}-${String(data.account?.id ?? "0000")
			.replace(/[^a-zA-Z0-9]/g, "")
			.slice(-4)
			.toUpperCase()}`
	);
</script>

<PageContainer maxWidth="4xl">
	<PageHeader
		title="Register a Company"
		subtitle="One firm per player · filed in your region of residence"
		icon={FluentBriefcase20Filled}
		backHref="/company"
		backLabel="Register"
	/>

	{#if data.isOnCooldown && data.cooldownEndsAt}
		<div
			class="bg-hostile/10 border border-hostile/30 text-hostile-fg rounded-sm p-4 flex items-start gap-3"
			role="alert"
		>
			<FluentClock20Filled class="size-5 text-hostile shrink-0 mt-0.5" />
			<div class="min-w-0 text-sm">
				<p class="font-semibold">You can register again in {formatTimeRemaining(data.cooldownEndsAt)}</p>
				<p class="text-xs text-fg-soft mt-0.5">
					From <span class="font-mono">{formatCooldownDate(data.cooldownEndsAt)}</span>
				</p>
			</div>
		</div>
	{/if}

	{#if $message}
		<div
			class="bg-hostile/10 border border-hostile/30 text-hostile-fg rounded-sm p-4 flex items-center gap-3"
			role="alert"
			aria-live="polite"
		>
			<FluentWarning20Filled class="size-5 text-hostile shrink-0" />
			<p class="text-sm font-medium">{$message}</p>
		</div>
	{/if}

	<div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
		<!-- The application form, laid out like a registry filing -->
		<form
			method="POST"
			enctype="multipart/form-data"
			use:enhance
			class="panel order-2 rounded-sm p-5 sm:p-7 lg:order-1"
			aria-describedby="filing-help"
		>
			<!-- Docket head -->
			<div class="border-b-2 border-double border-line/40 pb-3">
				<div
					class="flex flex-wrap items-center justify-between gap-1 font-mono text-[9px] uppercase tracking-[0.18em] text-fg-muted"
				>
					<span>Form C-1 · Commercial register</span>
					<span>Docket {docketNo}</span>
				</div>
				<div class="mt-2 flex items-end justify-between gap-3">
					<div class="min-w-0">
						<h2 class="font-serif text-xl font-bold text-fg sm:text-2xl">Application for Registration</h2>
						<p id="filing-help" class="mt-1 text-xs text-fg-muted">
							Only the company name is required. Numbered sections are filed in order.
						</p>
					</div>
					<div
						class="hidden shrink-0 rotate-[-8deg] rounded-full border-2 border-double border-primary/45 p-0.5 sm:block"
						aria-hidden="true"
					>
						<div class="grid size-14 place-items-center rounded-full border border-primary/35 text-center leading-none">
							<div>
								<p class="font-serif text-[7px] font-black uppercase tracking-wide text-primary-fg">
									Register<br />Office
								</p>
								<p class="mt-1 font-mono text-[5px] uppercase tracking-[0.25em] text-fg-muted">PsyOps</p>
							</div>
						</div>
					</div>
				</div>
			</div>

			{#if errorList.length > 0}
				<div class="mt-4 rounded-sm border border-hostile/30 bg-hostile/10 p-3 text-sm text-hostile-fg" role="alert">
					<p class="font-semibold">The filing could not be accepted yet:</p>
					<ul class="mt-1 list-disc space-y-0.5 pl-5 text-xs">
						{#each errorList as error (error.field + error.text)}
							<li><span class="font-mono text-hostile-fg">{error.field}</span> · {error.text}</li>
						{/each}
					</ul>
				</div>
			{/if}

			<div class="mt-5">
				<div class="mb-2 flex items-center gap-2 border-b border-line/15 pb-1">
					<span
						class="grid size-5 shrink-0 place-items-center rounded-xs border border-line/30 font-mono text-[10px] text-fg-muted"
						>1</span
					>
					<h3 class="font-mono text-[10px] uppercase tracking-[0.18em] text-fg-muted">Identity &amp; seal</h3>
				</div>
				<div class="mt-2 grid grid-cols-[1fr_auto] gap-4 items-start">
					<!-- Name -->
					<div class="min-w-0">
						<label for="name" class="field-label">Company name</label>
						<input
							type="text"
							id="name"
							name="name"
							bind:value={$form.name}
							placeholder="e.g. Acme Corporation"
							maxlength={nameMax}
							class={[
								"field-control rounded-sm px-3 py-2.5 w-full font-serif text-lg",
								{ "border-hostile": $errors.name }
							]}
							disabled={$submitting || !canCreate}
						/>
						{#if $errors.name}
							<p class="field-error">{$errors.name}</p>
						{:else}
							<div class="flex items-baseline justify-between gap-2">
								<p class="field-hint">At least {nameMin} characters · unique on the register</p>
								<p class="field-hint shrink-0 font-mono">{$form.name?.length || 0}/{nameMax}</p>
							</div>
						{/if}
					</div>

					<!-- Seal / logo -->
					<div class="w-24 sm:w-28">
						<span class="field-label">Company seal</span>
						<div
							class="relative"
							role="region"
							aria-label="Upload company logo by dropping a file here"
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
								class="{dropzoneClass} aspect-square tap-target"
								aria-label={$form.logo ? "Change logo" : "Upload logo"}
							>
								{#if !$form.logo}
									<div class="size-full flex flex-col items-center justify-center gap-1 p-2 text-center">
										<FluentImage20Filled class="size-7 text-primary-fg" />
										<span class="text-[10px] text-fg-muted leading-tight">
											{dragActive ? "Drop here" : "Optional"}
											<span class="block text-[9px] text-fg-muted leading-tight">Images only · {logoMaxMb}MB max</span>
										</span>
									</div>
								{:else}
									<img
										decoding="async"
										src={previewUrl}
										alt="Logo preview"
										class="size-full object-contain p-1.5 animate-pop-in"
									/>
								{/if}
							</button>
							{#if $form.logo}
								<button
									type="button"
									onclick={clearImage}
									disabled={$submitting || !canCreate}
									aria-label="Remove logo"
									class={buttonClass({
										variant: "secondary",
										size: "xs",
										shape: "circle",
										class: "absolute -top-2 -right-2"
									})}
								>
									✕
								</button>
							{/if}
						</div>
					</div>
				</div>
			</div>
			{#if $errors.logo}
				<p class="field-error">{$errors.logo}</p>
			{/if}

			<!-- Objects -->
			<div class="mt-4">
				<div class="mb-2 flex items-center gap-2 border-b border-line/15 pb-1">
					<span
						class="grid size-5 shrink-0 place-items-center rounded-xs border border-line/30 font-mono text-[10px] text-fg-muted"
						>2</span
					>
					<h3 class="font-mono text-[10px] uppercase tracking-[0.18em] text-fg-muted">Objects of the company</h3>
				</div>
				<label for="description" class="sr-only">Objects of the company</label>
				<textarea
					id="description"
					name="description"
					bind:value={$form.description}
					rows="4"
					maxlength={descriptionMax}
					placeholder="What the company does (optional)"
					class={["field-control rounded-sm px-3 py-2.5 w-full", { "border-hostile": $errors.description }]}
					disabled={$submitting || !canCreate}></textarea>
				{#if $errors.description}
					<p class="field-error">{$errors.description}</p>
				{:else}
					<div class="flex items-baseline justify-between gap-2">
						<p class="field-hint">Shown on the company profile. Optional.</p>
						<p class="field-hint shrink-0 font-mono">{$form.description?.length || 0}/{descriptionMax}</p>
					</div>
				{/if}
			</div>

			<!-- Fee and where it is registered -->
			<div class="mt-5 border-t border-dashed border-line/25 pt-4 space-y-2">
				<div class="mb-1 flex items-center gap-2 border-b border-line/15 pb-1">
					<span
						class="grid size-5 shrink-0 place-items-center rounded-xs border border-line/30 font-mono text-[10px] text-fg-muted"
						>3</span
					>
					<h3 class="font-mono text-[10px] uppercase tracking-[0.18em] text-fg-muted">Fee &amp; registered office</h3>
				</div>
				<ResourceRequirements
					costs={{ currency: data.companyCost }}
					available={{ currency: data.userBalance }}
					title="Registration fee"
				/>
				<div class="flex justify-between gap-3 text-xs">
					<span class="text-fg-muted">Registered in</span>
					<span class="font-mono {data.registrationRegion ? 'text-fg-body' : 'text-hostile-fg'}">
						{#if data.registrationRegion}
							<a href="/region/{data.registrationRegion.id}" class="tap-target hover:underline">
								{data.registrationRegion.name}
							</a>
						{:else}
							No residence
						{/if}
					</span>
				</div>
				<div class="flex justify-between gap-3 text-xs">
					<span class="text-fg-muted">Your wallet</span>
					<span class="font-mono {data.canAfford ? 'text-positive-fg' : 'text-hostile-fg'}">
						{data.userBalance.toLocaleString()}
					</span>
				</div>
				{#if !data.registrationRegion}
					<p class="field-error">You need a residence before you can register a company.</p>
				{/if}
				{#if !data.canAfford}
					<p class="field-error">Not enough money for the fee.</p>
				{/if}
			</div>

			<!-- Attestation -->
			<div class="mt-5 border-t border-dashed border-line/25 pt-4">
				<div class="mb-2 flex items-center gap-2 border-b border-line/15 pb-1">
					<span
						class="grid size-5 shrink-0 place-items-center rounded-xs border border-line/30 font-mono text-[10px] text-fg-muted"
						>4</span
					>
					<h3 class="font-mono text-[10px] uppercase tracking-[0.18em] text-fg-muted">Attestation</h3>
				</div>
				<p class="text-xs text-fg-muted">
					I certify that the particulars above are true and that the company is registered in my region of residence.
				</p>
				<div class="mt-3 flex items-end gap-4">
					<div class="min-w-0 flex-1">
						<div class="h-6 border-b border-line/40"></div>
						<p class="mt-1 font-mono text-[9px] uppercase tracking-wide text-fg-muted">Signature of applicant</p>
					</div>
					<p class="shrink-0 font-mono text-[9px] uppercase tracking-wide text-fg-faint">Docket {docketNo}</p>
				</div>
			</div>

			<div class="mt-5 flex gap-3">
				<Button href="/company" variant="secondary" grow disabled={$submitting}>Cancel</Button>
				<Button
					type="submit"
					variant="primary"
					grow
					icon={FluentCheckmark20Filled}
					loading={$delayed}
					loadingText="Filing…"
					disabled={$submitting || !canCreate}
				>
					File &amp; pay
				</Button>
			</div>
			{#if !canCreate}
				<p class="field-hint mt-2 text-center">
					Filing is unavailable until the fee, residence and cooldown items above are settled.
				</p>
			{/if}
		</form>

		<!-- Specimen of the entry the register will show -->
		<aside class="panel order-1 rounded-sm p-4 lg:order-2 lg:sticky lg:top-4" aria-label="Registration preview">
			<div class="flex items-start justify-between gap-2">
				<p class="font-mono text-[9px] uppercase tracking-[0.2em] text-fg-muted">Specimen entry</p>
				<span
					class="stamp shrink-0 text-[8px]"
					style="--stamp-tilt: 6deg; --color-stamp: var(--color-fg-muted); mix-blend-mode: normal"
				>
					Draft
				</span>
			</div>
			<div class="mt-3 flex items-start gap-3">
				<div
					class="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-line/15 bg-surface-2"
				>
					{#if previewUrl}
						<img src={previewUrl} alt="" class="size-full object-cover" />
					{:else}
						<FluentBriefcase20Filled class="size-7 text-fg-muted" />
					{/if}
				</div>
				<div class="min-w-0">
					<h2 class="font-serif text-lg font-bold leading-tight text-fg break-words">{previewName}</h2>
					<p class="mt-0.5 text-xs text-fg-muted">Private · no shares issued</p>
				</div>
			</div>
			<p class="mt-3 text-sm text-fg-soft">{previewDescription}</p>
			<dl class="mt-4 space-y-1.5 border-t border-line/15 pt-3 text-xs">
				<div class="flex justify-between gap-2">
					<dt class="text-fg-muted">Entry no.</dt>
					<dd class="text-right font-mono text-fg-body">HRB · assigned on filing</dd>
				</div>
				<div class="flex justify-between gap-2">
					<dt class="text-fg-muted">Registered office</dt>
					<dd class="text-right text-fg-body">{data.registrationRegion?.name ?? "No residence"}</dd>
				</div>
				<div class="flex justify-between gap-2">
					<dt class="text-fg-muted">Seal</dt>
					<dd class="text-fg-body">{previewUrl ? "On file" : "Optional"}</dd>
				</div>
				<div class="flex justify-between gap-2">
					<dt class="text-fg-muted">Registration fee</dt>
					<dd class="font-mono text-fg">${data.companyCost.toLocaleString()}</dd>
				</div>
			</dl>
			<p class="mt-3 text-[11px] leading-snug text-fg-muted">
				The entry number is assigned by the register on filing. You can build works and issue shares afterwards.
			</p>
		</aside>
	</div>
</PageContainer>

{#if showCompanyAnim}
	<ThreeAnimation
		variant="company"
		onComplete={() => {
			showCompanyAnim = false;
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
