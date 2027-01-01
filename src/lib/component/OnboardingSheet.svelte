<script lang="ts">
	import { page } from "$app/state";
	import { refreshAll } from "$app/navigation";
	import { fly, fade } from "svelte/transition";
	import { prefersReducedMotion } from "svelte/motion";
	import { getRegionName } from "#lib/utils/formatting.js";
	import { lockPageScroll, trapFocus } from "#lib/utils/overlay.js";
	import FluentPerson20Filled from "~icons/fluent/person-20-filled";
	import FluentGlobe20Filled from "~icons/fluent/globe-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentBuildingGovernment20Filled from "~icons/fluent/building-government-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentArrowRight20Filled from "~icons/fluent/arrow-right-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import { buttonClass } from "#lib/component/ui/styles.js";
	import EmojiWrench from "~icons/fluent-emoji/hammer-and-wrench";
	import EmojiHelmet from "~icons/fluent-emoji/military-helmet";
	import EmojiScroll from "~icons/fluent-emoji/scroll";
	import EmojiHouse from "~icons/fluent-emoji/house";
	import EmojiNewspaper from "~icons/fluent-emoji/newspaper";
	import EmojiWorldMap from "~icons/fluent-emoji/world-map";
	import EmojiSpeech from "~icons/fluent-emoji/speech-balloon";
	import EmojiClassical from "~icons/fluent-emoji/classical-building";
	import EmojiMoneyBag from "~icons/fluent-emoji/money-bag";
	import EmojiFactory from "~icons/fluent-emoji/factory";
	import EmojiStore from "~icons/fluent-emoji/convenience-store";
	import EmojiCrossedSwords from "~icons/fluent-emoji/crossed-swords";
	import EmojiShield from "~icons/fluent-emoji/shield";
	import EmojiDagger from "~icons/fluent-emoji/dagger";
	import FluentCheckmark12Filled from "~icons/fluent/checkmark-12-filled";
	import FluentCircle12Regular from "~icons/fluent/circle-12-regular";

	interface Props {
		onboardingStep: number;
		profile: { name: string; onboardingStep: number | null } | null;
		residence: { id: number; regionId: number; stateId: number | null; stateName: string | null } | null;
	}

	let { onboardingStep, profile, residence }: Props = $props();
	const motion = $derived(prefersReducedMotion.current ? 0 : 1);

	const TOTAL_STEPS = 7;
	const PLACEHOLDER_NAME = "New user";

	// A username and a region are required before the tutorial can be skipped/finished.
	const hasName = $derived(!!profile && profile.name.trim().length > 0 && profile.name !== PLACEHOLDER_NAME);
	const hasRegion = $derived(!!residence);
	const canSkip = $derived(hasName && hasRegion);

	// Optimistic local override – falls back to server prop when null
	let optimistic = $state<number | null>(null);
	const step = $derived(optimistic ?? onboardingStep);

	// Reset optimistic value whenever the server prop catches up
	$effect(() => {
		if (optimistic !== null && onboardingStep === optimistic) {
			optimistic = null;
		}
	});

	type Progress = {
		hasJob: boolean;
		hasShift: boolean;
		hasProduction: boolean;
		hasUnit: boolean;
		hasArticle: boolean;
	};

	let name = $state("");
	let nameError = $state("");
	let regions = $state<any[]>([]);
	let loadingRegions = $state(false);
	let submitting = $state(false);
	let progress = $state<Progress | null>(null);
	let actionError = $state("");
	let sheetEl = $state<HTMLElement | null>(null);

	const currentPath = $derived(page.url.pathname);
	const isOnProduction = $derived(currentPath === "/production");
	const isOnTraining = $derived(currentPath === "/training");

	// Compact floating bar when we're waiting for the user to navigate
	const isCompactMode = $derived((step === 4 && !isOnProduction) || (step === 5 && !isOnTraining));

	// Auto-skip region step if user already has a residence
	$effect(() => {
		if (step === 2 && residence) {
			setStep(3);
		}
	});

	// Pre-load regions when we reach step 2
	$effect(() => {
		if (step === 2 && !residence && regions.length === 0 && !loadingRegions) {
			loadRegions();
		}
	});

	// Keep the task checklist live while the action steps are showing.
	$effect(() => {
		if (step === 4 || step === 5) void loadProgress();
	});

	// ── API helpers ──────────────────────────────────────────────

	async function setStep(next: number | null) {
		submitting = true;
		optimistic = next;
		try {
			const res = await fetch("/api/onboarding/step", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ step: next })
			});
			if (!res.ok) {
				// Revert to the server-confirmed step (e.g. skip rejected without name/region).
				optimistic = null;
				return;
			}
			await refreshAll();
		} finally {
			submitting = false;
		}
	}

	async function submitName() {
		nameError = "";
		const trimmed = name.trim();
		if (!trimmed || trimmed.length < 2) {
			nameError = "Name must be at least 2 characters";
			return;
		}
		if (trimmed.length > 50) {
			nameError = "Name must be 50 characters or less";
			return;
		}
		if (!/^[a-zA-Z0-9\s]+$/.test(trimmed)) {
			nameError = "Only letters, numbers, and spaces allowed";
			return;
		}

		submitting = true;
		optimistic = 2;
		try {
			const res = await fetch("/api/onboarding/name", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ name: trimmed })
			});
			if (!res.ok) {
				const data = await res.json().catch(() => null);
				nameError = data?.message || "Something went wrong";
				optimistic = null;
				return;
			}
			await refreshAll();
		} finally {
			submitting = false;
		}
	}

	async function loadProgress() {
		try {
			const res = await fetch("/api/onboarding/progress");
			if (res.ok) progress = (await res.json()) as Progress;
		} catch {
			// The checklist is advisory; the sheet still works offline.
		}
	}

	// Run a real game action from the tutorial. SvelteKit's action header makes
	// the route answer with action data instead of a page redirect.
	async function doAction(url: string, fields: Record<string, string> = {}) {
		actionError = "";
		submitting = true;
		try {
			const body = new FormData();
			for (const [key, value] of Object.entries(fields)) body.set(key, value);
			const res = await fetch(url, {
				method: "POST",
				headers: { "x-sveltekit-action": "true" },
				body
			});
			const result = await res.json().catch(() => null);
			if (!res.ok || result?.type === "failure") {
				actionError = result?.data?.error || "That action could not be completed yet.";
				return false;
			}
			await loadProgress();
			await refreshAll();
			return true;
		} finally {
			submitting = false;
		}
	}

	async function loadRegions() {
		loadingRegions = true;
		try {
			const res = await fetch("/api/onboarding/regions");
			if (res.ok) {
				const data = await res.json();
				regions = data.regions || [];
			}
		} finally {
			loadingRegions = false;
		}
	}

	async function selectRegion(regionId: number) {
		submitting = true;
		optimistic = 3;
		try {
			const res = await fetch("/api/onboarding/region", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ regionId })
			});
			if (!res.ok) {
				optimistic = null;
				return;
			}
			await refreshAll();
		} finally {
			submitting = false;
		}
	}

	function handleNameKeydown(e: KeyboardEvent) {
		if (e.key === "Enter") submitName();
	}

	const nameInputClass = $derived(
		[
			"field-control w-full rounded-sm px-4 py-3",
			nameError ? "border-red-500/50 focus:border-red-500/70 focus:ring-red-500/20" : ""
		].join(" ")
	);

	function handleOverlayKeydown(event: KeyboardEvent) {
		if (!isCompactMode) trapFocus(event, sheetEl);
	}

	$effect(() => {
		if (isCompactMode) return;
		const opener = document.activeElement as HTMLElement | null;
		const unlock = lockPageScroll();
		const focusFrame = requestAnimationFrame(() => sheetEl?.focus({ preventScroll: true }));
		return () => {
			cancelAnimationFrame(focusFrame);
			unlock();
			if (opener && opener.isConnected && opener !== document.body) opener.focus({ preventScroll: true });
		};
	});

	$effect(() => {
		void step;
		if (isCompactMode) return;
		queueMicrotask(() => {
			if (sheetEl && !sheetEl.contains(document.activeElement)) sheetEl.focus({ preventScroll: true });
		});
	});

	function formatPopulation(count: number): string {
		if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;
		if (count >= 1000) return `${(count / 1000).toFixed(1)}K`;
		return count.toString();
	}
</script>

<svelte:window onkeydown={handleOverlayKeydown} />

<!-- ─── Compact floating prompt (navigate-to-page steps) ─── -->
{#if isCompactMode}
	<div class="fixed bottom-16 md:bottom-20 left-3 right-3 z-50" in:fly={{ y: 20 * motion, duration: 300 * motion }}>
		<div class="panel rounded-sm p-4">
			<div class="flex items-center gap-3">
				<div
					class="size-10 rounded-sm bg-friendly-bg/18 border border-friendly/30 flex items-center justify-center shrink-0"
				>
					<span class="inline-flex"
						>{#if step === 4}<EmojiWrench class="size-5" />{:else}<EmojiHelmet class="size-5" />{/if}</span
					>
				</div>
				<div class="flex-1 min-w-0">
					<p class="text-sm font-semibold text-fg">
						{step === 4 ? "Start the workshop" : "Raise your first formation"}
					</p>
					<p class="text-xs text-fg-soft mt-0.5">
						{#if step === 4}
							{progress?.hasShift ? "Shift started — well done." : "Clock in for a shift, right here."}
						{:else}
							{progress?.hasUnit ? "Your first unit is in training." : "Train an infantry battalion, right here."}
						{/if}
					</p>
					{#if actionError}<p class="text-[11px] text-hostile-fg mt-0.5">{actionError}</p>{/if}
				</div>
				{#if step === 4 && !progress?.hasJob}
					<a href="/production" class="tap-target inline-flex min-h-10 shrink-0 items-center text-xs text-primary-fg"
						>Find work →</a
					>
				{:else}
					<button
						type="button"
						class="tap-target min-h-10 text-xs text-primary-fg shrink-0 disabled:opacity-50"
						disabled={submitting}
						onclick={() =>
							step === 4 ? doAction("/production?/startWork") : doAction("/training?/train", { unitType: "infantry" })}
					>
						{submitting ? "Working…" : "Do it →"}
					</button>
				{/if}
				{#if canSkip}
					<button
						type="button"
						onclick={() => setStep(step + 1)}
						disabled={submitting}
						class="tap-target min-h-10 text-xs text-fg-muted hover:text-fg-soft transition-colors shrink-0"
					>
						Later
					</button>
				{/if}
			</div>
		</div>
	</div>

	<!-- ─── Full bottom sheet ─── -->
{:else}
	<div
		class="fixed inset-0 z-50"
		role="dialog"
		aria-modal="true"
		aria-label="Getting started"
		in:fade={{ duration: 200 * motion }}
	>
		<!-- Backdrop -->
		<div class="absolute inset-0 bg-black/70 backdrop-blur-sm"></div>

		<!-- Sheet -->
		<div class="absolute inset-x-0 bottom-0 animate-slide-up">
			<div
				bind:this={sheetEl}
				tabindex="-1"
				class="bg-surface-3/95 border-t border-line/20 rounded-t-md max-h-[80vh] flex flex-col outline-none"
			>
				<!-- Drag handle + skip -->
				<div class="flex items-center justify-between px-5 pt-3 pb-1 shrink-0">
					<div class="w-16"></div>
					<div class="w-10 h-1 rounded-full bg-line/25"></div>
					{#if canSkip}
						<button
							type="button"
							onclick={() => setStep(null)}
							disabled={submitting}
							class="tap-target flex min-h-10 w-16 items-center justify-end gap-1 text-xs text-fg-muted hover:text-fg-soft transition-colors"
						>
							Skip
							<FluentDismiss20Filled class="size-3.5" />
						</button>
					{:else}
						<div class="w-16"></div>
					{/if}
				</div>

				<!-- Progress dots -->
				<div class="flex justify-center gap-1.5 pb-3 shrink-0">
					{#each Array(TOTAL_STEPS) as _, i}
						<div
							class="h-1 rounded-full transition-all duration-300 {i === step
								? 'w-6 bg-primary'
								: i < step
									? 'w-2 bg-primary/30'
									: 'w-2 bg-line/15'}"
						></div>
					{/each}
				</div>

				<!-- Content -->
				<div class="px-5 pb-6 overflow-y-auto">
					{#if step === 0}
						<!-- ── Greeting ── -->
						<div class="text-center space-y-4 py-2" in:fly={{ y: 20 * motion, duration: 300 * motion }}>
							<div class="flex justify-center">
								<div
									class="size-16 rounded-sm bg-primary/12 border border-primary/35 flex items-center justify-center animate-float"
								>
									<EmojiScroll class="size-8 mx-auto" />
								</div>
							</div>
							<div>
								<h2 class="font-serif text-2xl text-heading tracking-wide">An inheritance</h2>
								<p class="text-fg-soft text-sm mt-2 max-w-sm mx-auto leading-relaxed">
									Your rich uncle has passed away and left you his fortune, his contracts and his network. From now on
									you decide how force is applied — through politics, money, soldiers or influence.
								</p>
							</div>
							<button
								onclick={() => setStep(1)}
								disabled={submitting}
								class={buttonClass({ variant: "primary", block: true })}
							>
								<span class="flex items-center justify-center gap-2">
									Let's Begin
									<FluentArrowRight20Filled class="size-5" />
								</span>
							</button>
						</div>
					{:else if step === 1}
						<!-- ── Set Name ── -->
						<div class="space-y-4 py-2" in:fly={{ y: 20 * motion, duration: 300 * motion }}>
							<div class="flex items-center gap-3">
								<div
									class="size-10 rounded-sm bg-politics-bg/15 border border-politics/30 flex items-center justify-center shrink-0"
								>
									<FluentPerson20Filled class="size-5 text-politics-fg" />
								</div>
								<div>
									<h2 class="text-lg font-bold text-fg">Choose Your Name</h2>
									<p class="text-xs text-fg-muted">This is how other players will know you</p>
								</div>
							</div>

							<div>
								<input
									type="text"
									bind:value={name}
									onkeydown={handleNameKeydown}
									placeholder="Enter your commander name"
									aria-label="Commander name"
									maxlength={50}
									disabled={submitting}
									class={nameInputClass}
								/>
								{#if nameError}
									<p class="field-error">{nameError}</p>
								{:else}
									<p class="field-hint">{name.length}/50 — letters, numbers, spaces</p>
								{/if}
							</div>

							<button
								onclick={submitName}
								disabled={submitting || !name.trim()}
								class={buttonClass({ variant: "primary", block: true })}
							>
								{#if submitting}
									<span class="flex items-center justify-center gap-2">
										<span class="loading loading-spinner loading-sm"></span>
										Saving…
									</span>
								{:else}
									<span class="flex items-center justify-center gap-2">
										Continue
										<FluentArrowRight20Filled class="size-5" />
									</span>
								{/if}
							</button>
						</div>
					{:else if step === 2}
						<!-- ── Choose Region ── -->
						<div class="space-y-4 py-2" in:fly={{ y: 20 * motion, duration: 300 * motion }}>
							<div class="flex items-center gap-3">
								<div
									class="size-10 rounded-sm bg-friendly-bg/18 border border-friendly/30 flex items-center justify-center shrink-0"
								>
									<FluentGlobe20Filled class="size-5 text-friendly-fg" />
								</div>
								<div>
									<h2 class="text-lg font-bold text-fg">Choose Your Region</h2>
									<p class="text-xs text-fg-muted">Pick a region to call home</p>
								</div>
							</div>

							{#if loadingRegions}
								<div class="flex items-center justify-center py-8">
									<span class="loading loading-ring loading-md text-primary"></span>
								</div>
							{:else}
								<div class="space-y-2 max-h-[40vh] overflow-y-auto">
									{#each regions as region (region.id)}
										<button
											onclick={() => selectRegion(region.id)}
											disabled={submitting}
											class="w-full text-left panel-interactive rounded-sm p-3.5 disabled:opacity-50 group"
										>
											<div class="flex items-center gap-3">
												<div
													class="size-10 rounded-sm bg-surface-4/70 border border-line/15 flex items-center justify-center shrink-0"
												>
													<FluentGlobe20Filled
														class="size-5 text-fg-muted group-hover:text-friendly-fg transition-colors"
													/>
												</div>
												<div class="flex-1 min-w-0">
													<p
														class="text-sm font-semibold text-fg group-hover:text-friendly-fg transition-colors truncate"
													>
														{getRegionName(region.id)}
													</p>
													<div class="flex items-center gap-2 mt-0.5">
														{#if region.state}
															<span class="text-xs text-fg-muted flex items-center gap-1">
																<FluentBuildingGovernment20Filled class="size-3" />
																{region.state.name}
															</span>
														{:else}
															<span class="text-xs text-politics-fg">Independent</span>
														{/if}
														<span class="text-xs text-fg-muted">·</span>
														<span class="text-xs text-fg-muted flex items-center gap-1">
															<FluentPeople20Filled class="size-3" />
															{region.populationCount === 0 ? "No residents" : formatPopulation(region.populationCount)}
														</span>
													</div>
												</div>
												<FluentArrowRight20Filled
													class="size-4 text-fg-muted group-hover:text-friendly-fg transition-colors shrink-0"
												/>
											</div>
										</button>
									{/each}
								</div>
							{/if}
						</div>
					{:else if step === 3}
						<!-- ── Dashboard tour ── -->
						<div class="space-y-4 py-2" in:fly={{ y: 20 * motion, duration: 300 * motion }}>
							<div class="text-center space-y-3">
								<EmojiHouse class="size-8 mx-auto" />
								<h2 class="text-lg font-bold text-fg">Your Command Center</h2>
								<p class="text-sm text-fg-soft leading-relaxed">
									This is your dashboard — broadcasts from your state, quick actions, and an overview of your journey
									all live here.
								</p>
							</div>

							<div class="grid grid-cols-2 gap-2">
								<div class="panel-muted rounded-sm p-3 text-center">
									<EmojiNewspaper class="size-5" />
									<p class="text-xs text-fg-muted mt-1">Read news &amp; posts</p>
								</div>
								<div class="panel-muted rounded-sm p-3 text-center">
									<EmojiWorldMap class="size-5" />
									<p class="text-xs text-fg-muted mt-1">Explore the map</p>
								</div>
								<div class="panel-muted rounded-sm p-3 text-center">
									<EmojiSpeech class="size-5" />
									<p class="text-xs text-fg-muted mt-1">Chat with players</p>
								</div>
								<div class="panel-muted rounded-sm p-3 text-center">
									<EmojiClassical class="size-5" />
									<p class="text-xs text-fg-muted mt-1">Join a party</p>
								</div>
							</div>

							<button
								onclick={() => setStep(4)}
								disabled={submitting}
								class={buttonClass({ variant: "primary", block: true })}
							>
								<span class="flex items-center justify-center gap-2">
									Next
									<FluentArrowRight20Filled class="size-5" />
								</span>
							</button>
						</div>
					{:else if step === 4 && isOnProduction}
						<!-- ── Production explanation ── -->
						<div class="space-y-4 py-2" in:fly={{ y: 20 * motion, duration: 300 * motion }}>
							<div class="text-center space-y-3">
								<EmojiWrench class="size-8 mx-auto" />
								<h2 class="text-lg font-bold text-fg">Production</h2>
								<p class="text-sm text-fg-soft leading-relaxed">
									This is where you earn money and produce goods. Work at a factory to collect wages, buy resources on
									the market, and manufacture weapons &amp; equipment.
								</p>
							</div>

							<div class="space-y-2">
								<div class="flex items-center gap-3 panel-muted rounded-sm p-3">
									<EmojiMoneyBag class="size-5" />
									<div>
										<p class="text-sm font-medium text-fg">Work for Wages</p>
										<p class="text-xs text-fg-muted">Find a factory job and complete shifts</p>
									</div>
								</div>
								<div class="flex items-center gap-3 panel-muted rounded-sm p-3">
									<EmojiFactory class="size-5" />
									<div>
										<p class="text-sm font-medium text-fg">Produce Goods</p>
										<p class="text-xs text-fg-muted">Craft weapons from raw materials</p>
									</div>
								</div>
								<div class="flex items-center gap-3 panel-muted rounded-sm p-3">
									<EmojiStore class="size-5" />
									<div>
										<p class="text-sm font-medium text-fg">Trade on the Market</p>
										<p class="text-xs text-fg-muted">Buy and sell resources &amp; products</p>
									</div>
								</div>
							</div>

							<div class="space-y-1.5 panel-muted rounded-sm p-3">
								<p class="text-[10px] uppercase tracking-[0.2em] text-primary-fg">Your first shift</p>
								{#each [["Factory job", progress?.hasJob], ["Clocked in", progress?.hasShift], ["Production queued", progress?.hasProduction]] as [label, done] (label)}
									<div class="flex items-center gap-2 text-xs">
										<span class={done ? "text-positive-fg" : "text-fg-muted"}
											>{#if done}<FluentCheckmark12Filled class="size-4" />{:else}<FluentCircle12Regular
													class="size-4"
												/>{/if}</span
										>
										<span class={done ? "text-fg-soft" : "text-fg-muted"}>{label}</span>
									</div>
								{/each}
							</div>

							{#if actionError}<p class="field-error">{actionError}</p>{/if}
							<div class="flex gap-2">
								{#if !progress?.hasJob}
									<a href="/production" class="flex-1 text-center text-xs text-primary-fg py-2">Find a factory job →</a>
								{:else}
									<button
										type="button"
										class={buttonClass({ variant: "secondary", block: true })}
										disabled={submitting}
										onclick={() => doAction("/production?/startWork")}
									>
										Clock in
									</button>
								{/if}
								<button
									type="button"
									class={buttonClass({ variant: "secondary", block: true })}
									disabled={submitting}
									onclick={() => doAction("/production?/queueAffordable")}
								>
									Queue a batch
								</button>
							</div>

							<button
								onclick={() => setStep(5)}
								disabled={submitting}
								class={buttonClass({ variant: "primary", block: true })}
							>
								<span class="flex items-center justify-center gap-2">
									{progress?.hasShift || progress?.hasProduction ? "Next" : "Continue anyway"}
									<FluentArrowRight20Filled class="size-5" />
								</span>
							</button>
						</div>
					{:else if step === 5 && isOnTraining}
						<!-- ── Training explanation ── -->
						<div class="space-y-4 py-2" in:fly={{ y: 20 * motion, duration: 300 * motion }}>
							<div class="text-center space-y-3">
								<EmojiHelmet class="size-8 mx-auto" />
								<h2 class="text-lg font-bold text-fg">Military Training</h2>
								<p class="text-sm text-fg-soft leading-relaxed">
									Build your army here. Train infantry, armor, artillery, and more. Your units are essential for
									defending your nation and conquering new territory.
								</p>
							</div>

							<div class="space-y-2">
								<div class="flex items-center gap-3 panel-muted rounded-sm p-3">
									<EmojiCrossedSwords class="size-5" />
									<div>
										<p class="text-sm font-medium text-fg">Train Units</p>
										<p class="text-xs text-fg-muted">Select a unit type and begin training</p>
									</div>
								</div>
								<div class="flex items-center gap-3 panel-muted rounded-sm p-3">
									<EmojiShield class="size-5" />
									<div>
										<p class="text-sm font-medium text-fg">Manage Your Army</p>
										<p class="text-xs text-fg-muted">Monitor organization, strength, and supply</p>
									</div>
								</div>
								<div class="flex items-center gap-3 panel-muted rounded-sm p-3">
									<EmojiDagger class="size-5" />
									<div>
										<p class="text-sm font-medium text-fg">Join Battles</p>
										<p class="text-xs text-fg-muted">Deploy units in wars to fight for your state</p>
									</div>
								</div>
							</div>

							<div class="space-y-1.5 panel-muted rounded-sm p-3">
								<p class="text-[10px] uppercase tracking-[0.2em] text-primary-fg">Your first formation</p>
								{#each [["Unit in training", progress?.hasUnit], ["First dispatch written", progress?.hasArticle]] as [label, done] (label)}
									<div class="flex items-center gap-2 text-xs">
										<span class={done ? "text-positive-fg" : "text-fg-muted"}
											>{#if done}<FluentCheckmark12Filled class="size-4" />{:else}<FluentCircle12Regular
													class="size-4"
												/>{/if}</span
										>
										<span class={done ? "text-fg-soft" : "text-fg-muted"}>{label}</span>
									</div>
								{/each}
							</div>

							{#if actionError}<p class="field-error">{actionError}</p>{/if}
							<div class="flex gap-2">
								<button
									type="button"
									class={buttonClass({ variant: "secondary", block: true })}
									disabled={submitting}
									onclick={() => doAction("/training?/train", { unitType: "infantry" })}
								>
									Train infantry
								</button>
								<a href="/posts/new" class="flex-1 text-center text-xs text-primary-fg py-2">Write a dispatch →</a>
							</div>

							<button
								onclick={() => setStep(6)}
								disabled={submitting}
								class={buttonClass({ variant: "primary", block: true })}
							>
								<span class="flex items-center justify-center gap-2">
									{progress?.hasUnit ? "Next" : "Continue anyway"}
									<FluentArrowRight20Filled class="size-5" />
								</span>
							</button>
						</div>
					{:else if step === 6}
						<!-- ── Completion ── -->
						<div class="text-center space-y-4 py-2" in:fly={{ y: 20 * motion, duration: 300 * motion }}>
							<div class="flex justify-center">
								<div
									class="size-16 rounded-sm bg-positive-bg/18 border border-positive/30 flex items-center justify-center"
								>
									<FluentCheckmark20Filled class="size-8 text-positive-fg" />
								</div>
							</div>
							<div>
								<h2 class="text-2xl font-bold text-fg">You're Ready, Commander</h2>
								<p class="text-fg-soft text-sm mt-2 max-w-sm mx-auto leading-relaxed">
									You've got the basics. Go explore, build your economy, raise an army, and make your mark on the world.
								</p>
							</div>

							<button
								onclick={() => setStep(null)}
								disabled={submitting}
								class={buttonClass({ variant: "primary", block: true })}
							>
								{#if submitting}
									<span class="flex items-center justify-center gap-2">
										<span class="loading loading-spinner loading-sm"></span>
									</span>
								{:else}
									<span class="flex items-center justify-center gap-2">
										Start Playing
										<FluentArrowRight20Filled class="size-5" />
									</span>
								{/if}
							</button>
						</div>
					{/if}
				</div>
			</div>
		</div>
	</div>
{/if}
