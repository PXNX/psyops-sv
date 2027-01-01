<!-- src/routes/factory/[id]/+page.svelte -->
<!-- A factory as its works card: plaque with operator and site, a load gauge
     for the crew, and a punch-style time card for the viewer's shift. -->
<script lang="ts">
	import { enhance } from "$app/forms";
	import type { SubmitFunction } from "$app/forms";
	import { refreshAll } from "$app/navigation";
	import { formatDate, formatDateTime, getRegionName, regionCoatUrl } from "#lib/utils/formatting.js";
	import { dtgTime } from "#lib/utils/dtg.js";
	import { celebrate } from "#lib/utils/celebrate.js";
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import Logo from "#lib/component/Logo.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import ResourceIcon from "#lib/component/ResourceIcon.svelte";
	import { Badge, Button, IconButton, BackLink } from "#lib/component/ui/index.js";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentFlash20Filled from "~icons/fluent/flash-20-filled";
	import FluentWarning20Filled from "~icons/fluent/warning-20-filled";
	import FluentPlay20Filled from "~icons/fluent/play-20-filled";
	import FluentEdit20Filled from "~icons/fluent/edit-20-filled";
	import FluentImageOff20Filled from "~icons/fluent/image-off-20-filled";
	import FluentLockClosed20Filled from "~icons/fluent/lock-closed-20-filled";
	import EditFactorySheet from "./EditFactorySheet.svelte";

	let { data } = $props();

	let showEditFactorySheet = $state(false);
	let timeCard = $state<HTMLElement>();
	let busy = $state(false);
	let expanding = $state(false);
	let justPaid = $state(false);
	let gaugeReady = $state(false);
	let now = $state(Date.now());

	const SHIFT_MS = 8 * 3600000;

	$effect(() => {
		const t = setInterval(() => (now = Date.now()), 30000);
		// Let the needle sweep in from zero once.
		const raf = requestAnimationFrame(() => (gaugeReady = true));
		return () => {
			clearInterval(t);
			cancelAnimationFrame(raf);
		};
	});

	$effect(() => {
		if (data.isCurrentlyWorking && data.shiftEndsAt) {
			const interval = setInterval(() => {
				if (new Date(data.shiftEndsAt!) <= new Date()) {
					refreshAll();
				}
			}, 60000);
			return () => clearInterval(interval);
		}
	});

	const timeRemaining = $derived.by(() => {
		if (!data.isCurrentlyWorking || !data.shiftEndsAt) return "";
		const remaining = new Date(data.shiftEndsAt).getTime() - now;
		if (remaining <= 0) return "0h 0m";
		const hours = Math.floor(remaining / 3600000);
		const minutes = Math.floor((remaining % 3600000) / 60000);
		return `${hours}h ${minutes}m`;
	});

	const clockOut = $derived(data.shiftEndsAt ? new Date(data.shiftEndsAt) : null);
	const clockIn = $derived(clockOut ? new Date(clockOut.getTime() - SHIFT_MS) : null);

	const regionName = $derived(getRegionName(data.factory.regionId));
	const displayWage = $derived(data.lockedWage || data.factory.workerWage);
	const hasLockedWage = $derived(data.lockedWage !== null);
	const isFull = $derived(data.workers >= data.maxWorkers);

	const crewPct = $derived(data.maxWorkers > 0 ? Math.min(100, (data.workers / data.maxWorkers) * 100) : 0);
	const energyFree = $derived(
		data.stateEnergy ? data.stateEnergy.totalProduction - data.stateEnergy.usedProduction : 0
	);
	const energyPct = $derived(
		data.stateEnergy && data.stateEnergy.totalProduction > 0 ? (energyFree / data.stateEnergy.totalProduction) * 100 : 0
	);

	const blocker = $derived(
		data.embargoReason
			? data.embargoReason
			: !data.canAffordWage
				? "Company can't cover the wage"
				: !data.isWorkingHere && isFull
					? "All posts are filled"
					: null
	);

	function hhmm(d: Date | null) {
		return d ? dtgTime(d) : "--:--";
	}

	const onShift: SubmitFunction = () => {
		busy = true;
		return async ({ update, result }) => {
			await update();
			busy = false;
			if (result.type === "success") celebrate(timeCard);
			else toastResult(result);
		};
	};

	const onCollect: SubmitFunction = () => {
		busy = true;
		return async ({ update, result }) => {
			await update();
			busy = false;
			if (result.type === "success") {
				justPaid = true;
				celebrate(timeCard);
			} else toastResult(result);
		};
	};

	// Gauge arc: a half circle from 180° to 0°.
	const needleDeg = $derived(gaugeReady ? -90 + crewPct * 1.8 : -90);
</script>

<svelte:head>
	<title>{`${data.factory.name} · PsyOps`}</title>
</svelte:head>

<PageContainer maxWidth="5xl">
	<BackLink href="/company/{data.factory.companyId}" label="Company" class="-ml-3 self-start" />

	<!-- Works plaque -->
	<header class="panel rounded-sm p-5">
		<div class="flex flex-wrap items-start justify-between gap-3">
			<div class="flex min-w-0 flex-1 items-center gap-4">
				<Logo
					src={data.companyLogoUrl}
					alt={data.factory.companyName}
					class="size-14 shrink-0 rounded-sm border border-line/20 sm:size-16"
					placeholderIcon={FluentImageOff20Filled}
				/>
				<div class="min-w-0">
					<h1 class="font-serif text-2xl leading-tight font-bold break-words text-fg sm:text-3xl">
						{data.factory.name}
					</h1>
					<div class="mt-1 flex flex-wrap items-center gap-2">
						<Badge tone="purple" class="capitalize">{data.factory.factoryType.replaceAll("_", " ")}</Badge>
						<Badge tone={data.factory.quality >= 80 ? "green" : "orange"}>
							Quality {data.factory.quality}% · Efficiency {data.factory.efficiency}%
						</Badge>
						{#if data.output}
							<span class="inline-flex items-center gap-1 text-xs text-fg-soft capitalize">
								<ResourceIcon name={data.output.name} class="size-4" />
								{data.output.name}
							</span>
						{/if}
					</div>
				</div>
			</div>
			{#if data.isOwner}
				<IconButton
					icon={FluentEdit20Filled}
					label="Edit factory"
					variant="secondary"
					size="sm"
					shape="square"
					class="shrink-0"
					onclick={() => (showEditFactorySheet = true)}
				/>
			{/if}
		</div>

		<dl class="mt-4 pt-4 border-t border-line/15 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
			<div class="min-w-0">
				<dt class="text-[10px] text-fg-muted uppercase tracking-wide mb-1">Operator</dt>
				<dd>
					<a
						href="/company/{data.factory.companyId}"
						class="tap-target block font-semibold text-politics-fg break-words transition-colors hover:text-primary-hover"
					>
						{data.factory.companyName}
					</a>
				</dd>
			</div>
			<div class="min-w-0">
				<dt class="text-[10px] text-fg-muted uppercase tracking-wide mb-1">Proprietor</dt>
				<dd><UserLink id={data.owner.id} name={data.owner.name} avatar={data.owner.avatar} size="xs" /></dd>
			</div>
			<div class="min-w-0">
				<dt class="text-[10px] text-fg-muted uppercase tracking-wide mb-1">Site</dt>
				<dd>
					<a href="/region/{data.factory.regionId}" class="group tap-target inline-flex min-w-0 items-center gap-2">
						<img
							loading="lazy"
							decoding="async"
							src={regionCoatUrl(data.factory.regionId, 40)}
							alt=""
							class="size-5 shrink-0 object-contain"
						/>
						<span class="min-w-0 text-fg break-words transition-colors group-hover:text-primary-hover">
							{regionName}<span class="text-fg-muted">, {data.factory.stateName}</span>
						</span>
					</a>
				</dd>
			</div>
		</dl>
	</header>

	<!-- Operations summary strip -->
	<section class="panel overflow-hidden rounded-sm" aria-label="Works summary">
		<div class="grid grid-cols-2 gap-px bg-line/10 sm:grid-cols-3 lg:grid-cols-6">
			<div
				class="min-w-0 bg-surface-4 p-3"
				title="Civilians in this region available for factory work after the employed are counted"
			>
				<p class="text-[10px] tracking-wide text-fg-muted uppercase">Civilians available</p>
				<p class="data mt-1 text-sm font-bold text-fg">{data.workforce.available.toLocaleString()}</p>
				<p class="mt-0.5 font-mono text-[10px] text-fg-muted">
					{data.workforce.employed.toLocaleString()} employed · {data.workforce.labour.toLocaleString()} labour
				</p>
			</div>
			<div class="min-w-0 bg-surface-4 p-3" title="Wage workers would accept here, based on local pay and hardship">
				<p class="text-[10px] tracking-wide text-fg-muted uppercase">Fair wage</p>
				<p class="data mt-1 text-sm font-bold text-fg">{data.strikeRisk.fairWage.toLocaleString()}</p>
			</div>
			<div class="min-w-0 bg-surface-4 p-3">
				<p class="text-[10px] tracking-wide text-fg-muted uppercase">Output / shift</p>
				<p class="mt-1 flex items-center gap-1.5 text-sm font-bold text-fg">
					{#if data.output}
						<ResourceIcon name={data.output.name} class="size-4" />
						<span class="data">{data.output.amount}</span>
					{:else}
						—
					{/if}
				</p>
			</div>
			<div class="min-w-0 bg-surface-4 p-3">
				<p class="text-[10px] tracking-wide text-fg-muted uppercase">Wage / shift</p>
				<p class="data mt-1 text-sm font-bold text-positive-fg">{data.factory.workerWage.toLocaleString()}</p>
			</div>
			<div
				class="min-w-0 bg-surface-4 p-3"
				title="Output value minus wages and materials, before interest, tax and depreciation"
			>
				<p class="text-[10px] tracking-wide text-fg-muted uppercase">EBITDA / shift</p>
				<p class="data mt-1 text-sm font-bold {data.finance.ebitda >= 0 ? 'text-positive-fg' : 'text-hostile-fg'}">
					${data.finance.ebitda.toLocaleString()}
				</p>
			</div>
			<div class="min-w-0 bg-surface-4 p-3">
				<p class="text-[10px] tracking-wide text-fg-muted uppercase">Margin</p>
				<p class="data mt-1 text-sm font-bold text-fg">{data.finance.margin}%</p>
			</div>
		</div>
	</section>

	<div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
		<!-- Crew gauge -->
		<section class="panel min-w-0 rounded-sm p-5">
			<h2 class="section-title">Floor</h2>
			<div class="mt-3 grid gap-4 sm:grid-cols-[13rem_minmax(0,1fr)] sm:items-center">
				<div class="flex flex-col items-center">
					<svg
						viewBox="0 0 120 72"
						class="mt-2 w-full max-w-[240px]"
						role="img"
						aria-label="Crew {data.workers} of {data.maxWorkers}"
					>
						<path
							d="M12 62 A48 48 0 0 1 108 62"
							fill="none"
							stroke="var(--color-surface-4)"
							stroke-width="9"
							stroke-linecap="round"
						/>
						<path
							d="M12 62 A48 48 0 0 1 108 62"
							fill="none"
							stroke={isFull ? "var(--color-positive)" : "var(--color-primary)"}
							stroke-width="9"
							stroke-linecap="round"
							pathLength="100"
							stroke-dasharray="{gaugeReady ? crewPct : 0} 100"
							class="gauge-arc"
						/>
						{#each [0, 25, 50, 75, 100] as t}
							<line
								x1="60"
								y1="8"
								x2="60"
								y2="13"
								stroke="var(--color-fg-muted)"
								stroke-width="1"
								transform="rotate({-90 + t * 1.8} 60 62)"
							/>
						{/each}
						<g class="gauge-needle" style="transform: rotate({needleDeg}deg)">
							<line x1="60" y1="62" x2="60" y2="22" stroke="var(--color-fg)" stroke-width="2" stroke-linecap="round" />
						</g>
						<circle cx="60" cy="62" r="4" fill="var(--color-surface-9)" stroke="var(--color-line)" stroke-width="1" />
					</svg>
					<p class="-mt-1 font-mono text-2xl font-bold text-fg">
						{data.workers}<span class="text-base text-fg-muted">/{data.maxWorkers}</span>
					</p>
					<p class="text-[10px] tracking-wide text-fg-muted uppercase">Crew on the books</p>
				</div>

				<div class="min-w-0 space-y-3">
					{#if data.strike.active}
						<p class="flex items-start gap-1.5 text-xs text-warning">
							<FluentWarning20Filled class="mt-0.5 size-3.5 shrink-0" />
							<span>
								Strike (severity {data.strike.severity}%) — output at {Math.round(100 - data.strike.severity)}%. Pay {data.strike.demandedWage?.toLocaleString()}
								to settle; it becomes the minimum wage.
							</span>
						</p>
					{:else}
						<p
							class="flex items-start gap-1.5 text-xs {data.strikeRisk.level === 'high'
								? 'text-hostile-fg'
								: data.strikeRisk.level === 'elevated'
									? 'text-warning'
									: 'text-fg-muted'}"
							title={data.strikeRisk.level === "cooldown"
								? `A crew can strike again after ${data.strikeRisk.cooldownEndsAt ? formatDateTime(data.strikeRisk.cooldownEndsAt) : "the cooldown ends"}`
								: `Workers accept ${data.strikeRisk.fairWage.toLocaleString()}; the current gap would cost ${data.strikeRisk.severity}% output`}
						>
							<FluentWarning20Filled class="mt-0.5 size-3.5 shrink-0" />
							<span>
								Strike risk: {data.strikeRisk.level}
								{#if data.strikeRisk.level === "elevated" || data.strikeRisk.level === "high"}
									· pay {data.strikeRisk.fairWage.toLocaleString()} to settle
								{/if}
							</span>
						</p>
					{/if}
					{#if data.productivity.bonusPercent > 0 && !data.strike.active}
						<p class="flex items-start gap-1.5 text-xs text-positive-fg">
							<FluentCheckmark20Filled class="mt-0.5 size-3.5 shrink-0" />
							<span
								>{data.productivity.shifts} uninterrupted shifts · +{data.productivity.bonusPercent}% productivity</span
							>
						</p>
					{/if}

					{#if data.stateEnergy}
						<div>
							<div class="mb-1 flex items-center justify-between text-xs">
								<span class="flex items-center gap-1 text-fg-muted">
									<FluentFlash20Filled class="size-3.5 text-primary-fg" /> Grid
								</span>
								<span class="font-mono text-fg-soft">{energyFree}/{data.stateEnergy.totalProduction} MW</span>
							</div>
							<div class="h-1.5 overflow-hidden rounded-full border border-line/10 bg-surface-4">
								<div
									class="h-full rounded-full bg-primary transition-all duration-700"
									style="width: {energyPct}%"
								></div>
							</div>
						</div>
					{/if}

					{#if !data.canAffordWage}
						<p class="flex items-start gap-1.5 text-xs text-red-300">
							<FluentWarning20Filled class="mt-0.5 size-3.5 shrink-0 text-red-400" />
							<span>Budget <span class="font-mono">{data.companyBudget.toLocaleString()}</span> — below one wage</span>
						</p>
					{/if}
				</div>
			</div>
		</section>

		<aside class="min-w-0 space-y-4" aria-label="Your shift and works">
			<!-- Time card -->
			<section bind:this={timeCard} class="panel relative overflow-hidden rounded-sm p-5">
				<div class="flex items-center justify-between gap-2">
					<h2 class="section-title">Time card</h2>
					{#if data.isCurrentlyWorking}
						<Badge tone="amber">
							<span class="size-1.5 motion-safe:animate-pulse rounded-full bg-primary"></span>
							On shift
						</Badge>
					{:else if data.isWorkingHere}
						<Badge tone="green">Employed</Badge>
					{/if}
				</div>

				<div class="panel-muted mt-3 divide-y divide-dashed divide-line/20 rounded-sm font-mono text-sm">
					<div class="flex items-center justify-between px-3 py-2">
						<span class="font-sans text-[10px] tracking-wide text-fg-muted uppercase">In</span>
						<span class="text-fg">{data.isCurrentlyWorking ? hhmm(clockIn) : "--:--"}</span>
					</div>
					<div class="flex items-center justify-between px-3 py-2">
						<span class="font-sans text-[10px] tracking-wide text-fg-muted uppercase">Out</span>
						<span class="text-fg">{data.isCurrentlyWorking ? hhmm(clockOut) : "--:--"}</span>
					</div>
					<div class="flex items-center justify-between px-3 py-2">
						<span class="font-sans text-[10px] tracking-wide text-fg-muted uppercase">Rate</span>
						<span class="flex items-center gap-1.5 text-positive-fg">
							{#if hasLockedWage}
								<FluentLockClosed20Filled class="size-3.5 text-politics" />
							{/if}
							{displayWage.toLocaleString()}
						</span>
					</div>
					{#if data.output}
						<div class="flex items-center justify-between px-3 py-2">
							<span class="font-sans text-[10px] tracking-wide text-fg-muted uppercase">Yield</span>
							<span class="flex items-center gap-1.5 text-fg">
								<ResourceIcon name={data.output.name} class="size-4" />
								{data.output.amount}
							</span>
						</div>
					{/if}
				</div>

				{#if data.isCurrentlyWorking}
					<div class="mt-4">
						<div class="mb-1.5 flex items-center justify-between text-xs">
							<span class="text-fg-muted">8h shift</span>
							<span class="font-mono font-bold text-primary-fg">
								{data.shiftProgress >= 100 ? "Done" : timeRemaining}
							</span>
						</div>
						<div class="h-2.5 overflow-hidden rounded-full border border-primary/20 bg-surface-4">
							<div
								class="h-full rounded-full bg-primary transition-all duration-1000"
								style="width: {data.shiftProgress}%"
							></div>
						</div>
					</div>

					{#if data.shiftProgress >= 100}
						<form method="POST" action="?/collectPayment" use:enhance={onCollect} class="mt-4">
							<Button type="submit" variant="primary" block loading={busy} icon={FluentCheckmark20Filled}>
								Collect {displayWage.toLocaleString()}
							</Button>
						</form>
					{/if}
				{:else}
					{#if data.currentUserJob && !data.isWorkingHere && !blocker}
						<p class="mt-3 text-xs text-primary-fg">Starting here ends your current job.</p>
					{/if}
					{#if blocker}
						<p class="mt-3 flex items-start gap-1.5 text-xs text-red-300">
							<FluentWarning20Filled class="mt-0.5 size-3.5 shrink-0 text-red-400" />
							<span>{blocker}</span>
						</p>
					{/if}
					<form method="POST" action="?/startShift" use:enhance={onShift} class="mt-4">
						<Button type="submit" variant="primary" block loading={busy} icon={FluentPlay20Filled} disabled={!!blocker}>
							{data.currentUserJob && !data.isWorkingHere ? "Transfer & clock in" : "Clock in"}
						</Button>
					</form>
				{/if}

				{#if justPaid && !data.isCurrentlyWorking}
					<span
						class="animate-stamp pointer-events-none absolute top-10 right-4 rounded-sm border-2 border-positive/70 px-2 py-0.5 font-serif text-sm font-black tracking-widest text-positive-fg uppercase"
						style="--stamp-tilt: -12deg; transform: rotate(-12deg)"
					>
						Paid
					</span>
				{/if}
			</section>

			{#if data.isOwner}
				<section class="panel rounded-sm p-4">
					<h2 class="section-title">Expand the floor</h2>
					<p class="mt-1 text-xs text-fg-muted">
						Add {data.expansion.posts} posts for ${data.expansion.cost.toLocaleString()} from the company budget ·
						{data.expansion.hours}h of works.
					</p>
					{#if data.expansion.pendingPosts > 0 && data.expansion.completesAt}
						<p class="mt-1 text-xs text-warning">
							{data.expansion.pendingPosts} posts under construction — online {formatDate(data.expansion.completesAt)}.
						</p>
					{/if}
					<form
						method="POST"
						action="?/expandFactory"
						use:enhance={() => {
							expanding = true;
							return async ({ update, result }) => {
								await update();
								toastResult(result);
								expanding = false;
							};
						}}
						class="mt-3"
					>
						<Button
							type="submit"
							variant="secondary"
							size="sm"
							block
							loading={expanding}
							disabled={data.expansion.pendingPosts > 0 || !data.canAffordExpansion}
						>
							Expand · ${data.expansion.cost.toLocaleString()}
						</Button>
					</form>
				</section>
			{/if}
		</aside>
	</div>
</PageContainer>

<!-- Edit Factory Bottom Sheet -->
{#if data.isOwner && data.editForm}
	<EditFactorySheet
		bind:open={showEditFactorySheet}
		editForm={data.editForm}
		factory={{
			id: data.factory.id,
			name: data.factory.name,
			workerWage: data.factory.workerWage,
			currentWorkers: data.workers
		}}
		editCost={data.factoryEditCost}
		userBalance={data.userBalance}
		canAfford={data.canAffordFactoryEdit}
		isOnCooldown={data.isFactoryEditOnCooldown}
		cooldownEndsAt={data.factoryEditCooldownEndsAt}
		wageStats={data.wageStats}
	/>
{/if}

<style>
	.gauge-arc {
		transition: stroke-dasharray 900ms cubic-bezier(0.22, 1, 0.36, 1);
	}
	.gauge-needle {
		transform-origin: 60px 62px;
		transform-box: view-box;
		transition: transform 900ms cubic-bezier(0.34, 1.4, 0.5, 1);
	}
	@media (prefers-reduced-motion: reduce) {
		.gauge-arc,
		.gauge-needle {
			transition: none;
		}
	}
</style>
