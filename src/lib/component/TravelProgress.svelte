<!-- src/lib/component/TravelProgress.svelte -->
<script lang="ts">
	import { regionCoatUrl } from "#lib/utils/formatting.js";
	import FluentVehicleAirplaneTakeOff20Filled from "~icons/fluent/airplane-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import { calculateTravelProgress, formatDuration, getTimeRemaining } from "#lib/utils/travel-client.js";
	import { formatWhen } from "#lib/utils/game-time.js";
	import { settings } from "#lib/settings.svelte.js";
	import * as m from "#lib/paraglide/messages.js";
	import type { UserTravel } from "#lib/server/schema.js";
	import IconButton from "#lib/component/ui/IconButton.svelte";

	interface Props {
		travel: UserTravel;
		showCancel?: boolean;
		onComplete?: () => void;
		onCancel?: () => void;
	}

	let { travel, showCancel = false, onComplete, onCancel }: Props = $props();

	let progress = $state(0);
	let timeRemaining = $state(0);

	// Update progress every second
	$effect(() => {
		const interval = setInterval(() => {
			const newProgress = calculateTravelProgress(new Date(travel.departureTime), new Date(travel.arrivalTime));
			progress = newProgress;
			timeRemaining = getTimeRemaining(new Date(travel.arrivalTime));

			// Check if travel is complete
			if (newProgress >= 1) {
				clearInterval(interval);
				if (onComplete) onComplete();
			}
		}, 1000);

		return () => clearInterval(interval);
	});

	/** Localized region name, falling back to a plain label for ids the
	 *  message catalogue does not cover. */
	function regionName(id: number): string {
		const fn: unknown = (m as Record<string, unknown>)[`region_${id}`];
		return typeof fn === "function" ? ((fn as () => string)() ?? `Region ${id}`) : `Region ${id}`;
	}

	const fromRegionName = $derived(() => regionName(travel.fromRegionId));
	const toRegionName = $derived(() => regionName(travel.toRegionId));

	const progressPercent = $derived(Math.round(progress * 100));

	async function handleCancel() {
		if (!onCancel) return;

		try {
			const response = await fetch("/api/travel/cancel", {
				method: "POST"
			});

			if (response.ok) {
				onCancel();
			}
		} catch (error) {
			console.error("Cancel travel error:", error);
		}
	}
</script>

<div class="bg-friendly-bg/18 border border-friendly/30 rounded-sm p-4">
	<div class="flex items-start gap-3">
		<!-- Airplane Icon -->
		<div
			class="size-10 bg-friendly-bg/30 rounded-sm flex items-center justify-center shrink-0 motion-safe:animate-pulse"
		>
			<FluentVehicleAirplaneTakeOff20Filled class="size-5 text-friendly-fg" />
		</div>

		<div class="flex-1 space-y-3">
			<!-- Header -->
			<div class="flex items-start justify-between">
				<div>
					<p class="font-semibold text-fg">Traveling to {toRegionName()}</p>
					<p class="text-sm text-fg-muted">From {fromRegionName()}</p>
				</div>
				{#if showCancel}
					<IconButton
						icon={FluentDismiss20Filled}
						label="Cancel travel"
						variant="ghost"
						size="sm"
						onclick={handleCancel}
					/>
				{/if}
			</div>

			<!-- Progress Bar with Icons -->
			<div class="relative">
				<!-- From Region Logo -->
				<div class="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-2 z-10">
					<img
						loading="lazy"
						decoding="async"
						src={regionCoatUrl(travel.fromRegionId, 64)}
						alt="From"
						class="size-8 rounded-sm border-2 border-friendly bg-surface-4"
					/>
				</div>

				<!-- Progress Bar -->
				<div class="h-3 bg-surface-4/70 rounded-full overflow-hidden mx-6 ring-1 ring-line/10">
					<div
						class="h-full bg-gradient-to-r from-friendly-deep via-friendly-bg to-friendly rounded-full transition-all duration-1000 relative progress-shine"
						style="width: {progressPercent}%"
					>
						<!-- Animated plane marker -->
						<div
							class="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 bg-fg text-surface-1 rounded-full size-6 flex items-center justify-center shadow-lg animate-bounce ring-2 ring-friendly/60"
							aria-hidden="true"
						>
							<FluentVehicleAirplaneTakeOff20Filled class="size-3.5" />
						</div>
					</div>
				</div>

				<!-- To Region Logo -->
				<div class="absolute right-0 top-1/2 -translate-y-1/2 translate-x-2 z-10">
					<img
						loading="lazy"
						decoding="async"
						src={regionCoatUrl(travel.toRegionId, 64)}
						alt="To"
						class="size-8 rounded-sm border-2 border-friendly bg-surface-4"
					/>
				</div>
			</div>

			<!-- Stats -->
			<div class="flex items-center justify-between text-sm">
				<div class="flex items-center gap-4">
					<div>
						<span class="text-fg-muted">Progress:</span>
						<span class="text-fg font-semibold ml-1 data">{progressPercent}%</span>
					</div>
					<div>
						<span class="text-fg-muted">Distance:</span>
						<span class="text-fg font-semibold ml-1 data">{travel.distanceKm} km</span>
					</div>
				</div>
				<div>
					<span class="text-fg-muted">ETA:</span>
					<span class="text-friendly-fg font-semibold ml-1 data">{formatDuration(timeRemaining)}</span>
					<span class="text-fg-muted ml-1 text-xs"
						>· arrives {formatWhen(new Date(travel.arrivalTime), settings.timeFormat)}</span
					>
				</div>
			</div>
		</div>
	</div>
</div>

<style>
	@keyframes bounce {
		0%,
		100% {
			transform: translateY(-50%) translateX(50%);
		}
		50% {
			transform: translateY(-60%) translateX(50%);
		}
	}

	.animate-bounce {
		animation: bounce 1s ease-in-out infinite;
	}

	@media (prefers-reduced-motion: reduce) {
		.animate-bounce {
			animation: none;
		}
	}
</style>
