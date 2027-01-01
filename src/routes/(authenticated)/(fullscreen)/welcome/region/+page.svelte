<!-- Choose a starting region: the last step of founding the player's residence. -->
<script lang="ts">
	import { fade } from "svelte/transition";
	import { prefersReducedMotion } from "svelte/motion";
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
</script>

<svelte:head>
	<title>{"Choose your region · PsyOps"}</title>
</svelte:head>

<div class="w-full max-w-5xl space-y-8" in:fade={{ duration: prefersReducedMotion.current ? 0 : 300 }}>
	<div class="space-y-4 text-center">
		<div class="flex justify-center">
			<div class="flex size-20 items-center justify-center rounded-sm border border-friendly/30 bg-friendly-bg/18">
				<FluentGlobe20Filled class="size-10 text-friendly" />
			</div>
		</div>
		<h1 class="font-serif text-3xl leading-tight font-bold text-heading text-balance sm:text-4xl">
			Choose your starting region
		</h1>
		<p class="mx-auto max-w-2xl text-base text-fg-soft sm:text-lg">
			Pick a region to call home.
			{data.userLocation
				? "These are the closest regions to your location."
				: "These regions have room for a new player."}
		</p>
	</div>

	{#if data.userLocation}
		<div class="rounded-sm border border-friendly/30 bg-friendly-bg/18 p-4 sm:p-5">
			<div class="flex items-start gap-3">
				<div class="flex size-10 shrink-0 items-center justify-center rounded-sm bg-friendly-bg/28">
					<FluentLocation20Filled class="size-5 text-friendly" />
				</div>
				<div class="min-w-0 space-y-1">
					<p class="text-sm font-medium text-friendly-fg break-words">
						We've detected you're in {data.userLocation.city}, {data.userLocation.country}
					</p>
					<p class="text-xs text-friendly-fg/70 break-words">
						Showing the {data.nearbyRegions.length} closest regions to your location.
					</p>
				</div>
			</div>
		</div>
	{/if}

	<section aria-labelledby="regions-heading" class="space-y-3">
		<h2 id="regions-heading" class="section-title">Available regions</h2>
		<div class="grid grid-cols-1 gap-3 sm:gap-4">
			{#each data.nearbyRegions as region (region.id)}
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
				>
					<input type="hidden" name="regionId" value={region.id} />
					<button
						type="submit"
						disabled={isSubmitting}
						class="panel-interactive group w-full rounded-sm p-4 text-left disabled:cursor-not-allowed disabled:opacity-50 sm:p-5"
					>
						<span class="flex items-center gap-3 sm:gap-4">
							<span class="block size-14 shrink-0 overflow-hidden rounded-sm sm:size-16">
								<Logo
									src={regionCoatUrl(region.id, 96)}
									alt={getRegionName(region.id)}
									class="size-full"
									placeholderIcon={FluentGlobe20Filled}
									placeholderGradient="from-surface-6 to-surface-4"
								/>
							</span>

							<span class="min-w-0 flex-1">
								<span
									class="block text-base font-bold text-fg transition-colors break-words group-hover:text-primary-hover sm:text-lg"
								>
									{getRegionName(region.id)}
								</span>

								<span class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
									<span class="flex min-w-0 items-center gap-1.5 text-sm text-fg-soft">
										{#if region.state}
											<FluentBuildingGovernment20Filled class="size-4 shrink-0" />
											<span class="break-words">{region.state.name}</span>
										{:else}
											<span class="text-politics-fg">Independent</span>
										{/if}
									</span>

									<span
										class="inline-flex items-center gap-1.5 rounded-sm border border-line/15 bg-surface-3/60 px-2 py-0.5 text-xs text-fg-muted"
									>
										<FluentPeople20Filled class="size-3.5 shrink-0" />
										<span>
											{#if region.populationCount === 0}
												No residents
											{:else}
												{formatPopulation(region.populationCount)} residents
											{/if}
										</span>
									</span>
								</span>
							</span>

							<FluentChevronRight20Filled
								class="size-5 shrink-0 text-fg-muted transition-colors group-hover:text-primary-hover"
							/>
						</span>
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
	</section>

	<div class="pt-4 text-center">
		<p class="text-sm text-fg-muted">You can travel to other regions later from the map.</p>
	</div>
</div>
