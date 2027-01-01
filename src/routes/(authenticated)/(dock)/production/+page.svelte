<!-- src/routes/production/+page.svelte -->
<!-- The factory floor: a punch clock, the machine station (running batch or the
     work order to start one) and the storeroom racks. -->
<script lang="ts">
	import { DrillInvite } from "#lib/component/drill/index.js";
	import { goodLabel } from "#lib/config/index.js";
	import { invalidateAll } from "$app/navigation";
	import { enhance } from "$app/forms";
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import { celebrate } from "#lib/utils/celebrate.js";
	import { dtgTime } from "#lib/utils/dtg.js";
	import Logo from "#lib/component/Logo.svelte";
	import FluentProduction20Filled from "~icons/fluent/production-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import FluentFactory20Filled from "~icons/fluent/building-factory-20-filled";
	import FluentMoney20Filled from "~icons/fluent/money-20-filled";
	import FluentClock20Filled from "~icons/fluent/clock-20-filled";
	import FluentEmojiShoppingCart from "~icons/fluent-emoji/shopping-cart";
	import FluentAdd20Filled from "~icons/fluent/add-20-filled";
	import FluentWarning20Filled from "~icons/fluent/warning-20-filled";
	import FluentBuilding20Filled from "~icons/fluent/building-20-filled";
	import FluentArrowRight20Filled from "~icons/fluent/arrow-right-20-filled";
	import FluentImageOff20Filled from "~icons/fluent/image-off-20-filled";
	import FluentHistory20Filled from "~icons/fluent/history-20-filled";
	import FluentPlay20Filled from "~icons/fluent/play-20-filled";
	import ResourceIcon from "#lib/component/ResourceIcon.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import { Badge, Button } from "#lib/component/ui/index.js";

	let { data } = $props();

	const RAW = ["iron", "copper", "steel", "gunpowder", "wood", "coal"];
	const GOODS = ["rifles", "ammunition", "artillery", "vehicles", "explosives"];
	const SHIFT_DURATION = 8 * 60 * 60 * 1000;

	let selectedProduct = $state<keyof typeof data.recipes>("rifles");
	let productionQuantity = $state(1);
	let isCollectingWage = $state(false);
	let isStarting = $state(false);
	let isQueueing = $state(false);
	let isCollectingAndClocking = $state(false);
	let justPaid = $state(false);
	let now = $state(Date.now());
	let timeCard = $state<HTMLElement>();
	let line = $state<HTMLElement>();

	$effect(() => {
		const t = setInterval(() => (now = Date.now()), 1000);
		return () => clearInterval(t);
	});

	const resourceMap = $derived(new Map<string, number>(data.resources.map((r) => [r.resourceType, r.quantity])));
	const productMap = $derived(new Map<string, number>(data.products.map((p) => [p.productType, p.quantity])));
	const activeProduction = $derived(data.activeProduction[0]);

	const canProduce = $derived.by(() => {
		const recipe = data.recipes[selectedProduct];
		if (!recipe) return false;
		for (const [resource, required] of Object.entries(recipe.inputs)) {
			const available = resourceMap.get(resource) || 0;
			if (available < required * productionQuantity) return false;
		}
		return true;
	});

	const productionProgress = $derived.by(() => {
		if (!activeProduction) return 0;
		const total = new Date(activeProduction.completesAt).getTime() - new Date(activeProduction.startedAt).getTime();
		const elapsed = now - new Date(activeProduction.startedAt).getTime();
		return Math.min(100, Math.max(0, (elapsed / total) * 100));
	});

	const timeRemaining = $derived.by(() => {
		if (!activeProduction) return "";
		const remaining = new Date(activeProduction.completesAt).getTime() - now;
		if (remaining <= 0) return "0s";
		const hours = Math.floor(remaining / 3600000);
		const minutes = Math.floor((remaining % 3600000) / 60000);
		const seconds = Math.floor((remaining % 60000) / 1000);
		if (hours > 0) return `${hours}h ${minutes}m`;
		if (minutes > 0) return `${minutes}m ${seconds}s`;
		return `${seconds}s`;
	});

	const jobStatus = $derived.by(() => {
		if (!data.currentJob) return null;
		if (!data.currentJob.lastWorked) return { status: "ready" as const, progress: 0, left: "" };
		const started = new Date(data.currentJob.lastWorked).getTime();
		const since = now - started;
		if (since < SHIFT_DURATION) {
			const remaining = SHIFT_DURATION - since;
			const hours = Math.floor(remaining / 3600000);
			const minutes = Math.floor((remaining % 3600000) / 60000);
			return { status: "working" as const, progress: (since / SHIFT_DURATION) * 100, left: `${hours}h ${minutes}m` };
		}
		return { status: "complete" as const, progress: 100, left: "" };
	});

	const clockIn = $derived(
		data.currentJob?.lastWorked && jobStatus?.status !== "ready" ? new Date(data.currentJob.lastWorked) : null
	);
	const clockOut = $derived(clockIn ? new Date(clockIn.getTime() + SHIFT_DURATION) : null);

	// Punch card: the 8-hour shift is one of three per day, numbered from clock-in.
	const shiftNo = $derived(clockIn ? Math.floor(clockIn.getUTCHours() / 8) + 1 : 0);
	const shiftName = $derived(shiftNo === 1 ? "Day" : shiftNo === 2 ? "Swing" : shiftNo === 3 ? "Night" : "Off");
	const PUNCH_SLOTS = 8;
	const punchedSlots = $derived(Math.round(((jobStatus?.progress ?? 0) / 100) * PUNCH_SLOTS));
	const workOrderNo = $derived(
		`WO-${selectedProduct.slice(0, 3).toUpperCase()}-${String(productionQuantity).padStart(3, "0")}`
	);

	const betterWageFactory = $derived.by(() => {
		if (!data.currentJob) return null;
		const currentWage = data.currentJob.wage;
		const currentRegion = data.currentJob.regionId;
		return data.availableFactories.find((f) => f.regionId === currentRegion && f.workerWage > currentWage);
	});

	function hhmm(d: Date | null) {
		return d ? dtgTime(d) : "--:--";
	}

	// Refresh the page data once the running production finishes, instead of
	// polling every second and reloading the whole app.
	$effect(() => {
		if (!activeProduction) return;
		const msLeft = new Date(activeProduction.completesAt).getTime() - Date.now();
		// A little slack so the server agrees it's done (and no tight loop if not).
		const timer = setTimeout(() => invalidateAll(), Math.max(msLeft, 0) + 1500);
		return () => clearTimeout(timer);
	});
</script>

<PageContainer maxWidth="6xl">
	<PageHeader
		title="Workshop"
		kicker="Production · Floor"
		subtitle="Clock in for a shift on the factory floor, run the line and keep the racks stocked."
		documentTitle="Production"
		icon={FluentProduction20Filled}
	>
		{#snippet actions()}
			{#if data.userCompany}
				<Button variant="secondary" size="sm" href="/company" icon={FluentBuilding20Filled}>My Company</Button>
			{:else}
				<Button variant="soft-emerald" size="sm" href="/company/create" icon={FluentAdd20Filled}>Create Company</Button>
			{/if}
			<Button variant="secondary" size="sm" href="/market" icon={FluentEmojiShoppingCart}>Market</Button>
			<Button variant="secondary" size="sm" href="/transactions" icon={FluentHistory20Filled}>Transactions</Button>
		{/snippet}
	</PageHeader>

	<DrillInvite drill="press" />

	<!-- Punch clock: the time card across the top of the floor -->
	{#if data.currentJob && jobStatus}
		<section bind:this={timeCard} class="panel animate-rise-in relative overflow-hidden rounded-sm">
			<div class="grid md:grid-cols-[minmax(0,1fr)_15rem]">
				<div class="min-w-0">
					<!-- Card head -->
					<div class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-dashed border-line/20 px-4 py-2">
						<a
							href="/factory/{data.currentJob.factoryId}"
							class="group tap-target flex min-h-10 min-w-0 items-center gap-2.5"
						>
							<Logo
								src={data.companyLogoUrl}
								alt={data.currentJob.companyName || "Company logo"}
								class="size-8 shrink-0 rounded-sm object-cover"
								placeholderIcon={FluentImageOff20Filled}
							/>
							<span class="min-w-0">
								<span class="block font-mono text-[9px] uppercase tracking-[0.2em] text-fg-faint">Time card</span>
								<span
									class="block text-sm font-bold text-fg break-words transition-colors group-hover:text-primary-hover"
								>
									{data.currentJob.factoryName}
								</span>
							</span>
						</a>
						<span class="min-w-0 text-[11px] text-fg-muted break-words">{data.currentJob.companyName}</span>
						<span class="ml-auto flex items-center gap-2">
							<span class="data text-[10px] uppercase tracking-[0.16em] text-fg-muted">
								Shift {String(shiftNo).padStart(2, "0")} · {shiftName}
							</span>
							{#if jobStatus.status === "working"}
								<Badge tone="amber">
									<span class="size-1.5 rounded-full bg-primary motion-safe:animate-pulse"></span>
									On shift
								</Badge>
							{:else if jobStatus.status === "complete"}
								<Badge tone="green">Shift done</Badge>
							{:else}
								<Badge tone="blue">Off shift</Badge>
							{/if}
						</span>
					</div>

					<!-- Punch fields -->
					<div class="grid grid-cols-4 divide-x divide-dashed divide-line/20 text-center font-mono">
						<div class="py-2.5">
							<p class="font-sans text-[9px] uppercase tracking-wide text-fg-muted">In</p>
							<p class="text-sm text-fg sm:text-base">{hhmm(clockIn)}</p>
						</div>
						<div class="py-2.5">
							<p class="font-sans text-[9px] uppercase tracking-wide text-fg-muted">Out</p>
							<p class="text-sm text-fg sm:text-base">{hhmm(clockOut)}</p>
						</div>
						<div class="py-2.5">
							<p class="font-sans text-[9px] uppercase tracking-wide text-fg-muted">Rate</p>
							<p class="text-sm text-positive-fg sm:text-base">{data.currentJob.wage.toLocaleString()}</p>
						</div>
						<div class="py-2.5">
							<p class="font-sans text-[9px] uppercase tracking-wide text-fg-muted">Card</p>
							<p class="text-sm text-fg-soft sm:text-base">
								{String(data.currentJob.factoryId).padStart(4, "0")}-{String(shiftNo).padStart(2, "0")}
							</p>
						</div>
					</div>

					<!-- Punched holes: one per hour of the shift -->
					<div class="flex items-center gap-1 border-t border-dashed border-line/20 px-4 py-2" aria-hidden="true">
						{#each Array.from({ length: PUNCH_SLOTS }) as _, i}
							<span
								class="h-2.5 flex-1 rounded-full border transition-colors {i < punchedSlots
									? 'border-fg-muted/40 bg-fg/50'
									: 'border-line/20 bg-surface-0'}"
							></span>
						{/each}
					</div>

					{#if jobStatus.status === "working"}
						<div class="px-4 pb-3">
							<div class="mb-1 flex items-center justify-between text-[10px]">
								<span class="uppercase tracking-wide text-fg-muted">8h shift</span>
								<span class="font-mono font-bold text-primary-fg">{jobStatus.left} left</span>
							</div>
							<div class="h-2 overflow-hidden rounded-full border border-line/10 bg-surface-4">
								<div
									class="h-full rounded-full bg-primary transition-all duration-500"
									style="width: {jobStatus.progress}%"
								></div>
							</div>
						</div>
					{/if}
				</div>

				<!-- Tear-off action stub -->
				<div
					class="flex flex-col justify-center gap-2 border-t border-dashed border-line/20 p-3 md:border-l md:border-t-0"
				>
					{#if jobStatus.status === "complete"}
						<form
							method="POST"
							action="?/collectWage"
							use:enhance={() => {
								isCollectingWage = true;
								return async ({ update, result }) => {
									await update();
									isCollectingWage = false;
									if (result.type === "success") {
										justPaid = true;
										celebrate(timeCard);
									} else toastResult(result);
								};
							}}
						>
							<Button
								type="submit"
								variant="primary"
								block
								loading={isCollectingWage}
								loadingText="Collecting…"
								icon={FluentMoney20Filled}
							>
								Collect {data.currentJob.wage.toLocaleString()}
							</Button>
						</form>
						<form
							method="POST"
							action="?/collectAndClockIn"
							use:enhance={() => {
								isCollectingAndClocking = true;
								return async ({ update, result }) => {
									await update();
									isCollectingAndClocking = false;
									if (result.type === "success") {
										justPaid = true;
										celebrate(timeCard);
									} else toastResult(result);
								};
							}}
						>
							<Button
								type="submit"
								variant="secondary"
								block
								size="sm"
								loading={isCollectingAndClocking}
								loadingText="Collecting…"
								icon={FluentClock20Filled}
							>
								Collect &amp; clock in
							</Button>
						</form>
					{:else if jobStatus.status === "ready"}
						<form
							method="POST"
							action="?/startWork"
							use:enhance={() =>
								async ({ update, result }) => {
									await update();
									if (result.type === "success") {
										justPaid = false;
										celebrate(timeCard);
									} else toastResult(result);
								}}
						>
							<Button type="submit" variant="soft-blue" block icon={FluentClock20Filled}>Clock in</Button>
						</form>
					{:else}
						<p class="text-center font-mono text-[10px] uppercase tracking-wide text-fg-muted">On the clock</p>
					{/if}

					{#if betterWageFactory}
						<a
							href="/region/{data.currentJob.regionId}"
							class="group tap-target flex min-h-10 items-center gap-1.5 py-1 text-[10px] text-fg-muted transition-colors hover:text-primary-fg"
						>
							<FluentFactory20Filled class="size-3.5 shrink-0 text-positive" />
							<span class="min-w-0 flex-1 truncate">
								Hiring nearby at up to
								<span class="font-mono font-bold text-positive-fg">{betterWageFactory.workerWage.toLocaleString()}</span
								>
							</span>
							<FluentArrowRight20Filled class="size-3 shrink-0 transition-transform group-hover:translate-x-0.5" />
						</a>
					{/if}
				</div>
			</div>

			{#if justPaid && jobStatus.status === "ready"}
				<span
					class="animate-stamp pointer-events-none absolute right-24 top-4 rounded-sm border-2 border-positive/70 px-2 py-0.5 font-serif text-sm font-black uppercase tracking-widest text-positive-fg"
					style="--stamp-tilt: -12deg; transform: rotate(-12deg)"
				>
					Paid
				</span>
			{/if}
		</section>
	{/if}

	<div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
		<!-- Machine station -->
		<div class="min-w-0 space-y-4">
			<section class="panel overflow-hidden rounded-sm">
				<header
					class="flex flex-wrap items-center justify-between gap-2 border-b border-line/15 bg-surface-0/40 px-4 py-2"
				>
					<div class="flex items-center gap-2">
						<span
							class="size-2 rounded-full {activeProduction
								? 'bg-positive'
								: 'bg-warning'} shadow-[0_0_8px_currentColor]"
							aria-hidden="true"
						></span>
						<h2 class="section-title">Machine station · line 01</h2>
					</div>
					<span class="data text-[9px] uppercase tracking-[0.18em] text-fg-faint">
						{activeProduction ? "Running" : "Idle"} · press / assembly
					</span>
				</header>

				{#if activeProduction}
					<div class="p-5">
						<div class="flex items-center gap-4">
							<div class="panel-muted shrink-0 rounded-sm p-2">
								<ResourceIcon name={activeProduction.productType} class="size-10 sm:size-12" />
							</div>
							<div class="min-w-0 flex-1">
								<p class="text-lg font-bold text-fg break-words sm:text-xl">
									{goodLabel(activeProduction.productType)}
								</p>
								<p class="text-xs text-fg-muted">Batch of {activeProduction.quantity}</p>
							</div>
							<div class="shrink-0 text-right">
								<p class="text-[10px] uppercase tracking-wide text-fg-muted">Ready in</p>
								<p class="data text-xl font-bold text-primary-fg sm:text-2xl">{timeRemaining}</p>
							</div>
						</div>

						<!-- Conveyor -->
						<div class="mt-4">
							<div class="conveyor relative h-4 overflow-hidden rounded-full border border-line/15 bg-surface-4">
								<div
									class="h-full rounded-full bg-primary/80 transition-all duration-1000"
									style="width: {productionProgress}%"
								></div>
							</div>
							<div class="mt-1 flex justify-between font-mono text-xs text-fg-muted">
								<span>{Math.floor(productionProgress)}%</span>
								<span>{activeProduction.quantity} units</span>
							</div>
						</div>
					</div>
				{:else}
					<form
						bind:this={line}
						method="POST"
						action="?/startProduction"
						use:enhance={() => {
							isStarting = true;
							return async ({ update, result }) => {
								await update();
								isStarting = false;
								if (result.type === "success") celebrate(line);
								else toastResult(result);
							};
						}}
						class="paper m-3 rounded-sm p-4 sm:p-5 space-y-4"
					>
						<!-- Work order head -->
						<div class="flex items-start justify-between gap-3 border-b-2 border-double border-ink/40 pb-2">
							<div class="min-w-0">
								<p class="font-mono text-[9px] uppercase tracking-[0.22em] opacity-60">Workshop · Work order</p>
								<p class="font-mono text-sm font-bold">{workOrderNo}</p>
							</div>
							<span
								class="stamp animate-stamp shrink-0"
								style="--stamp-tilt: -6deg; --color-stamp: {canProduce
									? 'var(--color-positive-bg)'
									: 'var(--color-stamp)'}"
							>
								{canProduce ? "Approved" : "Material hold"}
							</span>
						</div>

						<!-- Tooling: the product the station is set up for -->
						<fieldset class="grid grid-cols-3 gap-2 sm:grid-cols-5">
							<legend class="font-mono text-[9px] uppercase tracking-[0.18em] opacity-60">Tooling</legend>
							{#each Object.keys(data.recipes) as product}
								{const selected = $derived(selectedProduct === product)}
								<label
									class="press-spring cursor-pointer rounded-sm border p-2.5 text-center transition-colors {selected
										? 'bg-primary/12 border-primary/55'
										: 'bg-surface-4/70 border-line/15 hover:border-line/35'}"
								>
									<input
										type="radio"
										name="productType"
										value={product}
										checked={selected}
										onchange={() => (selectedProduct = product as keyof typeof data.recipes)}
										class="sr-only"
									/>
									<ResourceIcon name={product} class="mx-auto mb-1 size-8" />
									<span
										class="block text-xs font-medium leading-tight line-clamp-2 break-words {selected
											? 'text-primary-fg'
											: 'text-fg-muted'}"
									>
										{goodLabel(product)}
									</span>
									<span class="block font-mono text-[10px] text-fg-muted">{productMap.get(product) || 0} in stock</span>
								</label>
							{/each}
						</fieldset>

						<!-- Batches dial -->
						<div>
							<div class="flex items-center justify-between">
								<label for="quantity" class="field-label">Batches</label>
								<span class="font-mono text-sm font-bold text-fg">×{productionQuantity}</span>
							</div>
							<input
								type="range"
								id="quantity"
								name="quantity"
								min="1"
								max="10"
								bind:value={productionQuantity}
								class="min-h-10 w-full cursor-pointer accent-primary"
							/>
						</div>

						{#if data.recipes[selectedProduct]}
							{const recipe = $derived(data.recipes[selectedProduct])}
							{const costs = $derived(
								Object.fromEntries(
									Object.entries(recipe.inputs).map(([resource, amount]) => [resource, amount * productionQuantity])
								)
							)}
							{const availableResources = $derived(Object.fromEntries(
								// 0 when the stockpile has none, so every row reads "have / need".
								Object.keys(recipe.inputs).map((resource) => [resource, resourceMap.get(resource) ?? 0])
							))}

							<!-- Bill of materials -->
							<div>
								<div
									class="flex items-baseline justify-between gap-2 border-b border-ink/30 pb-1 font-mono text-[9px] uppercase tracking-[0.16em] opacity-60"
								>
									<span>Bill of materials</span>
									<span>Have / Need</span>
								</div>
								<ul class="divide-y divide-dashed divide-ink/20 font-mono text-xs">
									{#each Object.entries(costs) as [resource, need] (resource)}
										{const have = $derived(availableResources[resource] ?? 0)}
										<li class="flex items-center gap-2 py-1">
											<ResourceIcon name={resource} class="size-4 shrink-0" />
											<span class="min-w-0 flex-1 break-words">{goodLabel(resource)}</span>
											<span
												class="tabular-nums {have >= need ? 'font-semibold' : 'font-bold'}"
												style={have >= need ? "" : "color: var(--color-stamp)"}
											>
												{have} / {need}
											</span>
											{#if have >= need}
												<FluentCheckmark20Filled class="size-3.5 shrink-0" style="color: var(--color-positive-bg)" />
											{:else}
												<FluentDismiss20Filled class="size-3.5 shrink-0" style="color: var(--color-stamp)" />
											{/if}
										</li>
									{/each}
								</ul>
							</div>

							<p class="flex items-center justify-between border-t border-dashed border-ink/30 pt-1.5 text-sm">
								<span class="flex items-center gap-1.5 opacity-60">
									<FluentClock20Filled class="size-4" /> Run time
								</span>
								<span class="font-mono font-bold">
									{Math.floor((recipe.duration * productionQuantity) / 60)} min
								</span>
							</p>
						{/if}

						<Button
							type="submit"
							variant="primary"
							size="lg"
							block
							loading={isStarting}
							disabled={!canProduce}
							icon={canProduce ? FluentPlay20Filled : FluentWarning20Filled}
						>
							{canProduce ? "Start the line" : "Not enough materials"}
						</Button>
					</form>

					<!-- Queue the next batch, on the same station panel -->
					<form
						method="POST"
						action="?/queueAffordable"
						class="flex flex-wrap items-center justify-between gap-3 border-t border-line/10 px-4 py-2.5"
						use:enhance={() => {
							isQueueing = true;
							return async ({ update, result }) => {
								await update();
								isQueueing = false;
								if (result.type === "success") celebrate(line);
								else toastResult(result);
							};
						}}
					>
						<span class="min-w-0 text-[11px] text-fg-muted">
							Queue the next affordable batch once this station is free.
						</span>
						<Button
							type="submit"
							variant="secondary"
							size="sm"
							loading={isQueueing}
							loadingText="Queuing…"
							icon={FluentArrowRight20Filled}
						>
							Queue next
						</Button>
					</form>
				{/if}
			</section>
		</div>

		<!-- Storeroom -->
		<aside class="panel min-w-0 rounded-sm p-4 lg:sticky lg:top-4">
			<div class="flex items-center justify-between gap-2 border-b border-line/15 pb-2">
				<h2 class="section-title">Storeroom</h2>
				<span class="flex items-center gap-1 text-xs text-fg-muted">
					<FluentMoney20Filled class="size-3.5 text-positive" />
					<span class="font-mono font-bold text-positive-fg">{data.wallet.balance.toLocaleString()}</span>
				</span>
			</div>

			{#each [{ label: "Raw materials", items: RAW, map: resourceMap }, { label: "Goods", items: GOODS, map: productMap }] as shelf, rackIndex}
				<section class="mt-3">
					<div class="flex items-baseline justify-between gap-2">
						<p class="font-mono text-[9px] uppercase tracking-[0.2em] text-fg-muted">
							Rack {String.fromCharCode(65 + rackIndex)} · {shelf.label}
						</p>
						<span class="data text-[9px] text-fg-faint">
							{shelf.items.reduce((n, item) => n + (shelf.map.get(item) || 0), 0)} units
						</span>
					</div>
					<!-- Crate slots -->
					<div class="mt-1.5 grid grid-cols-3 gap-1.5 border-b-2 border-line/25 pb-2">
						{#each shelf.items as item, slot}
							{const quantity = $derived(shelf.map.get(item) || 0)}
							<a
								href="/market/{item}"
								title="{item} — market"
								class="group relative flex flex-col items-center gap-0.5 rounded-sm border bg-surface-2/60 p-2 pt-3 transition-colors hover:border-primary/55 {quantity ===
								0
									? 'border-dashed border-line/15 opacity-55'
									: 'border-line/15'}"
							>
								<span class="absolute left-1 top-0.5 font-mono text-[8px] tracking-wide text-fg-faint">
									{String.fromCharCode(65 + rackIndex)}-{String(slot + 1).padStart(2, "0")}
								</span>
								<ResourceIcon name={item} class="size-6" />
								<span class="max-w-full truncate text-[9px] text-fg-soft">{goodLabel(item)}</span>
								<span class="font-mono text-sm font-bold {quantity > 0 ? 'text-fg' : 'text-fg-muted'}">
									{quantity}
								</span>
							</a>
						{/each}
					</div>
				</section>
			{/each}
		</aside>
	</div>
</PageContainer>

<style>
	/* Moving belt stripes under the fill, so a running line looks alive. */
	.conveyor {
		background-image: repeating-linear-gradient(-45deg, rgb(142 166 224 / 0.08) 0 6px, transparent 6px 12px);
		background-size: 17px 17px;
		animation: belt 1.6s linear infinite;
	}
	@keyframes belt {
		to {
			background-position: 17px 0;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.conveyor {
			animation: none;
		}
	}
</style>
