<script lang="ts">
	import type { Component } from "svelte";

	interface ColorPreset {
		name: string;
		value: string;
	}

	interface Props {
		color: string;
		/** Form field name — states post this as `background`. */
		name?: string;
		disabled?: boolean;
		/** A single message or a superforms field error list. */
		error?: string | string[];
		previewIcon?: Component;
		previewTitle?: string;
		previewSubtitle?: string;
		previewImageUrl?: string | null;
		colorPresets?: ColorPreset[];
	}

	let {
		color = $bindable(),
		name = "color",
		disabled = false,
		error,
		previewIcon: PreviewIcon,
		previewTitle = "Preview",
		previewSubtitle = "Subtitle",
		previewImageUrl,
		colorPresets = [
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
		]
	}: Props = $props();

	const errorText = $derived(Array.isArray(error) ? error[0] : error);
</script>

<div class="space-y-4">
	<!-- Color Presets -->
	<div class="grid grid-cols-5 sm:grid-cols-10 gap-2">
		{#each colorPresets as colorOption}
			<button
				type="button"
				class={[
					"size-12 rounded-sm transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary",
					{ "ring-4": color === colorOption.value, "ring-fg": color === colorOption.value, "opacity-50": disabled }
				]}
				style="background-color: {colorOption.value}"
				title={colorOption.name}
				onclick={() => (color = colorOption.value)}
				{disabled}
			></button>
		{/each}
	</div>

	<!-- Custom Color Picker -->
	<div class="flex items-center gap-3 pt-2">
		<label for="color" class="field-label mb-0">Custom:</label>
		<input
			type="color"
			id="color"
			{name}
			bind:value={color}
			class="h-10 w-20 rounded-sm border border-line/20 bg-surface-0 cursor-pointer"
			{disabled}
		/>
		<span class="text-sm text-fg-muted">{color}</span>
	</div>

	{#if errorText}
		<p class="text-xs text-red-400">{errorText}</p>
	{/if}

	<!-- Preview -->
	<div class="p-4 rounded-sm" style="background-color: {color}20; border: 2px solid {color}40">
		<div class="flex items-center gap-3">
			<div class="size-12 rounded-sm flex items-center justify-center" style="background-color: {color}">
				{#if previewImageUrl}
					<img
						loading="lazy"
						decoding="async"
						src={previewImageUrl}
						alt="Logo preview"
						class="size-10 object-contain"
					/>
				{:else if PreviewIcon}
					<PreviewIcon class="size-6 text-fg" />
				{/if}
			</div>
			<div>
				<p class="font-semibold text-fg">{previewTitle}</p>
				<p class="text-sm" style="color: {color}">{previewSubtitle}</p>
			</div>
		</div>
	</div>
</div>
