<!-- src/routes/(authenticated)/welcome/region/+page.svelte -->
<script lang="ts">
	import { fade, fly } from "svelte/transition";
	import { enhance } from "$app/forms";
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import FluentLocation20Filled from "~icons/fluent/location-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentBuildingGovernment20Filled from "~icons/fluent/building-government-20-filled";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import FluentGlobe20Filled from "~icons/fluent/globe-20-filled";
	import Logo from "#lib/component/Logo.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { Button } from "#lib/component/ui/index.js";
	import { getRegionName, regionCoatUrl } from "#lib/utils/formatting.js";
	import { celebrate } from "#lib/utils/celebrate.js";

	let { data } = $props();

	let isSubmitting = $state(false);

	function formatPopulation(count: number): string {
		if (count >= 1000000) {
			return `${(count / 1000000).toFixed(1)}M`;
		} else if (count >= 1000) {
			return `${(count / 1000).toFixed(1)}K`;
		}
		return count.toString();
	}

	function getPopulationColor(count: number): string {
		if (count === 0) return "text-positive-fg";
		if (count < 10) return "text-positive";
		if (count < 50) return "text-primary-fg";
		if (count < 100) return "text-primary";
		return "text-red-400";
	}
</script>

<svelte:head>
	<title>{"Choose your region · PsyOps"}</title>
</svelte:head>

<div class="max-w-5xl w-full space-y-8" in:fade={{ duration: 300 }}>
	<!-- Header -->
	<div class="text-center space-y-4" in:fly={{ y: -20, duration: 500, delay: 100 }}>
		<div class="flex justify-center">
			<div class="size-20 bg-friendly-bg/18 border border-friendly/30 rounded-sm flex items-center justify-center">
				<FluentGlobe20Filled class="size-10 text-friendly" />
			</div>
		</div>
		<h1 class="text-4xl font-bold text-fg">Choose Your Starting Region</h1>
		<p class="text-lg text-fg-soft max-w-2xl mx-auto">
			Pick a region to call home.
			{data.userLocation
				? "These are the closest regions to your location."
				: "These regions have room for a new player."}
		</p>
	</div>

	<!-- User Location Info -->
	{#if data.userLocation}
		<div
			class="bg-friendly-bg/18 border border-friendly/30 rounded-sm p-5"
			in:fly={{ y: 20, duration: 500, delay: 200 }}
		>
			<div class="flex items-start gap-3">
				<div class="size-10 bg-friendly-bg/28 rounded-sm flex items-center justify-center shrink-0">
					<FluentLocation20Filled class="size-5 text-friendly" />
				</div>
				<div class="space-y-1">
					<p class="text-sm font-medium text-friendly-fg">
						We've detected you're in {data.userLocation.city}, {data.userLocation.country}
					</p>
					<p class="text-xs text-friendly-fg/70">
						Below are the {data.nearbyRegions.length} closest regions to your location. Choose one to establish your residence
						and begin your political journey.
					</p>
				</div>
			</div>
		</div>
	{/if}

	<!-- Regions List -->
	<div class="space-y-3" in:fly={{ y: 20, duration: 500, delay: 300 }}>
		<div class="grid grid-cols-1 gap-4">
			{#each data.nearbyRegions as region, i (region.id)}
				<form
					method="POST"
					action="?/selectRegion"
					use:enhance={() => {
						isSubmitting = true;
						return async ({ result, update }) => {
							if (result.type === "success") celebrate();
							await update();
							toastResult(result);
							isSubmitting = false;
						};
					}}
					in:fly={{ y: 20, duration: 500, delay: 400 + i * 100 }}
				>
					<input type="hidden" name="regionId" value={region.id} />
					<button
						type="submit"
						disabled={isSubmitting}
						class="group w-full panel-interactive rounded-sm p-5 disabled:opacity-50 disabled:cursor-not-allowed text-left"
					>
						<div class="flex items-center gap-4">
							<!-- Region Logo -->
							<div class="size-16 shrink-0 rounded-sm overflow-hidden">
								<Logo
									src={regionCoatUrl(region.id, 96)}
									alt={getRegionName(region.id)}
									class="size-full"
									placeholderIcon={FluentGlobe20Filled}
									placeholderGradient="from-surface-6 to-surface-4"
								/>
							</div>

							<!-- Region Info -->
							<div class="flex-1 min-w-0">
								<h3 class="text-lg font-bold text-fg group-hover:text-primary-hover transition-colors truncate">
									{getRegionName(region.id)}
								</h3>

								<div class="flex items-center gap-3 mt-1">
									<!-- State or Independent -->
									<div class="flex items-center gap-1.5 text-sm text-fg-soft">
										{#if region.state}
											<FluentBuildingGovernment20Filled class="size-4" />
											<span>{region.state.name}</span>
										{:else}
											<span class="text-politics-fg">Independent</span>
										{/if}
									</div>

									<!-- Population -->
									<div class="flex items-center gap-1.5 text-sm {getPopulationColor(region.populationCount)}">
										<FluentPeople20Filled class="size-4" />
										<span>
											{#if region.populationCount === 0}
												No residents
											{:else}
												{formatPopulation(region.populationCount)}
											{/if}
										</span>
									</div>
								</div>
							</div>

							<!-- Chevron -->
							<FluentChevronRight20Filled
								class="size-5 text-fg-muted group-hover:text-primary-hover transition-colors shrink-0"
							/>
						</div>
					</button>
				</form>
			{:else}
				<EmptyState
					icon={FluentGlobe20Filled}
					title="No regions to choose from"
					subtitle="We couldn't find any regions near you. Try again in a moment."
				>
					{#snippet actions()}
						<Button type="button" variant="secondary" onclick={() => location.reload()}>Try again</Button>
					{/snippet}
				</EmptyState>
			{/each}
		</div>
	</div>

	<!-- Info Footer -->
	<div class="text-center space-y-2 pt-4" in:fly={{ y: 20, duration: 500, delay: 900 }}>
		<p class="text-sm text-fg-muted">You can travel to other regions later from the map</p>
	</div>
</div>
