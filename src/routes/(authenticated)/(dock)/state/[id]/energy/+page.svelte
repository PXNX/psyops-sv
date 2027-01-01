<!-- The energy desk: where the finance minister sites plants and decides who
     gets the refined fuel. Rules live in config/services; this is just the
     paperwork. -->
<script lang="ts">
	import { untrack } from "svelte";
	import { enhance } from "$app/forms";
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import FluentFlash20Filled from "~icons/fluent/flash-20-filled";
	import FluentBattery20Filled from "~icons/fluent/battery-20-filled";
	import FluentCart20Filled from "~icons/fluent/cart-20-filled";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { Badge, Button, SearchSelect } from "#lib/component/ui/index.js";
	import Sparkline from "#lib/component/charts/Sparkline.svelte";

	let { data } = $props();

	const money = new Intl.NumberFormat("en-US", {
		style: "currency",
		currency: "USD",
		minimumFractionDigits: 0,
		maximumFractionDigits: 0
	});
	const formatCurrency = (n: number) => money.format(n);

	let selectedRegionId = $state<string>(untrack(() => String(data.regions[0]?.id ?? "")));
	let selectedType = $state<string>("solar");
	let plantName = $state("");

	let civilian = $state(untrack(() => data.energy.civilianShare));
	let military = $state(untrack(() => data.energy.militaryShare));
	let exportShare = $state(untrack(() => data.energy.exportShare));
	const shareTotal = $derived(civilian + military + exportShare);

	const regionItems = $derived(
		data.regions.map((region) => ({
			id: region.id,
			name: region.name,
			hint: `grid ${region.grid} · ${region.terrain}`
		}))
	);
	const selectedRegion = $derived(data.regions.find((r) => String(r.id) === selectedRegionId) ?? data.regions[0]);
	const preview = $derived(selectedRegion?.previews.find((p) => p.type === selectedType));
	const utilization = $derived(
		data.energy.totalProduction > 0 ? Math.round((data.energy.usedProduction / data.energy.totalProduction) * 100) : 0
	);
	const canBuild = $derived(preview && preview.problems.length === 0 && plantName.trim().length >= 3);
</script>

<svelte:head>
	<title>Energy desk · {data.state.name} · PsyOps</title>
</svelte:head>

<PageContainer maxWidth="6xl">
	<PageHeader
		documentTitle={false}
		title="Energy Desk"
		subtitle={data.state.name}
		icon={FluentFlash20Filled}
		backHref="/state/{data.state.id}/economy"
		backLabel="Economy"
	>
		{#snippet actions()}
			<Badge tone={data.blockaded ? "red" : "green"}>
				{data.blockaded ? "Blockade — imports cost 35% more" : "World market open"}
			</Badge>
		{/snippet}
	</PageHeader>

	<!-- Grid at a glance -->
	<section class="panel rounded-sm p-5 space-y-3">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<h2 class="section-title"><FluentFlash20Filled class="size-5 text-primary-fg" /> National grid</h2>
			<p class="font-mono text-sm text-fg-muted">
				{data.energy.usedProduction} / {data.energy.totalProduction} MW · {utilization}% load
			</p>
		</div>
		<div class="h-2.5 rounded-full bg-surface-0 overflow-hidden">
			<div
				class="h-full rounded-full bg-primary transition-all duration-700"
				style="width: {Math.min(utilization, 100)}%"
			></div>
		</div>
		<div class="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 text-xs">
			<div>
				<p class="text-fg-muted">Fuel supply</p>
				<p class="font-mono font-bold {data.energy.fuelFactor < 100 ? 'text-red-300' : 'text-positive-fg'}">
					{data.energy.fuelFactor}%
				</p>
			</div>
			<div>
				<p class="text-fg-muted">Upkeep paid</p>
				<p class="font-mono font-bold {data.energy.maintenanceFactor < 100 ? 'text-warning' : 'text-positive-fg'}">
					{data.energy.maintenanceFactor}%
				</p>
			</div>
			<div>
				<p class="text-fg-muted">Civilian heat fuel</p>
				<p class="font-mono font-bold text-fg">{data.energy.civilianFuel.toLocaleString()}</p>
			</div>
			<div>
				<p class="text-fg-muted">Military reserve</p>
				<p class="font-mono font-bold text-fg">{data.energy.militaryFuel.toLocaleString()}</p>
			</div>
		</div>
		<p class="text-xs text-fg-muted">
			{data.energy.exportedFuel.toLocaleString()} fuel exported to date. Refined fuel is divided by the policy below on the
			daily tick.
		</p>
	</section>

	<!-- Centralization, transport and electricity trade -->
	<section class="panel rounded-sm p-5 space-y-4">
		<div class="flex flex-wrap items-start justify-between gap-3">
			<div class="min-w-0">
				<h2 class="section-title">Transmission &amp; trade</h2>
				<p class="mt-1 text-xs text-fg-muted">
					{data.gridLevels[data.energy.gridCentralization]?.blurb}
					{data.energy.gridTransfer} MW can move per region · {Math.round(data.energy.gridLoss * 100)}% line loss ·
					{Math.round(data.energy.gridEfficiency * 100)}% dispatch efficiency ·
					{Math.round(data.energy.gridAttackExposure * 100)}% attack exposure.
				</p>
			</div>
			<form
				method="POST"
				action="?/upgradeGrid"
				use:enhance={() =>
					async ({ result, update }) => {
						await update({ reset: false });
						toastResult(result);
					}}
			>
				{#if data.energy.nextGridCost != null}
					<Button type="submit" size="sm" disabled={data.treasury < data.energy.nextGridCost}>
						Upgrade · {formatCurrency(data.energy.nextGridCost)}
					</Button>
				{:else}
					<Badge tone="green">Top level</Badge>
				{/if}
			</form>
		</div>

		<div class="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
			<div>
				<p class="text-fg-muted">Generation</p>
				<p class="font-mono font-bold text-fg">{data.regional.generation} MW</p>
			</div>
			<div>
				<p class="text-fg-muted">Served</p>
				<p class="font-mono font-bold text-positive-fg">{data.regional.served} MW</p>
			</div>
			<div>
				<p class="text-fg-muted">Shortage</p>
				<p class="font-mono font-bold {data.regional.shortage > 0 ? 'text-red-300' : 'text-positive-fg'}">
					{data.regional.shortage} MW
				</p>
			</div>
			<div>
				<p class="text-fg-muted">Curtailed</p>
				<p class="font-mono font-bold text-warning">{data.regional.curtailed} MW</p>
			</div>
		</div>

		{#if data.energy.gridAttack > 0}
			<p class="text-xs text-red-300">
				Under grid attack: {data.energy.gridAttack}% damage × {Math.round(data.energy.gridAttackExposure * 100)}%
				exposure = −{Math.round(data.energy.gridAttack * data.energy.gridAttackExposure)}% of generation lost. A
				decentralized grid would lose less.
			</p>
		{/if}

		<div
			class="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-line/15 bg-surface-1 px-3 py-2 text-xs"
		>
			<span class="text-fg-muted">
				Electricity trade <strong class="text-fg">{data.energy.powerTrade ? "on" : "off"}</strong> · sell ${data
					.powerPrices.exportPricePerMW}/MW · buy ${data.powerPrices.importPricePerMW}/MW · last tick
				<span class="font-mono">{data.energy.exportedPower} out / {data.energy.importedPower} in</span>
			</span>
			<form
				method="POST"
				action="?/toggleTrade"
				use:enhance={() =>
					async ({ result, update }) => {
						await update({ reset: false });
						toastResult(result);
					}}
			>
				<input type="hidden" name="enabled" value={data.energy.powerTrade ? "false" : "true"} />
				<Button type="submit" size="xs" variant={data.energy.powerTrade ? "ghost" : "secondary"}>
					{data.energy.powerTrade ? "Turn off" : "Turn on"}
				</Button>
			</form>
		</div>
		<p class="text-xs text-fg-muted">
			Transfers moved {data.regional.transferred} MW between regions and lost {data.regional.loss} MW on the lines. Surplus
			beyond that is curtailed; a shortage is a blackout unless trade can buy power in.
		</p>
	</section>

	<div class="grid items-start gap-4 lg:grid-cols-2">
		<!-- Per-region balance and battery parks -->
		<section class="panel rounded-sm overflow-hidden">
			<div class="flex flex-wrap items-center justify-between gap-2 border-b border-line/15 px-5 py-3">
				<h2 class="section-title"><FluentBattery20Filled class="size-5 text-positive-fg" /> Regions &amp; batteries</h2>
				<span class="text-xs text-fg-muted">{data.batteryPark.capacityMW} MW per park</span>
			</div>
			<ul class="divide-y divide-line/10">
				{#each data.regions as region (region.id)}
					<li class="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-xs">
						<span class="min-w-0 flex-1 truncate font-semibold text-fg">{region.name}</span>
						<span class="font-mono text-fg-muted">gen {region.generation}</span>
						<span class="font-mono text-fg-muted">need {region.demand}</span>
						{#if region.imported > 0}
							<span class="font-mono text-primary-fg">in {region.imported}</span>
						{/if}
						{#if region.shortage > 0}
							<span class="font-mono text-red-300">short {region.shortage}</span>
						{/if}
						<span class="font-mono text-fg-muted">🔋 {region.batteryParks}/{data.batteryPark.maxPerRegion}</span>
						<form
							method="POST"
							action="?/buildBattery"
							use:enhance={() =>
								async ({ result, update }) => {
									await update({ reset: false });
									toastResult(result);
								}}
						>
							<input type="hidden" name="regionId" value={region.id} />
							<Button
								type="submit"
								size="xs"
								variant="ghost"
								disabled={region.batteryParks >= data.batteryPark.maxPerRegion || data.treasury < data.batteryPark.cost}
							>
								+ Battery · {formatCurrency(data.batteryPark.cost)}
							</Button>
						</form>
					</li>
				{:else}
					<li class="px-5 py-4">
						<EmptyState
							icon={FluentBattery20Filled}
							title="No regions to balance"
							subtitle="This state holds no regions yet, so there is no grid to show."
						/>
					</li>
				{/each}
			</ul>
		</section>

		<!-- The plants themselves -->
		<section class="panel rounded-sm overflow-hidden">
			<div class="px-5 py-3 border-b border-line/15">
				<h2 class="section-title"><FluentFlash20Filled class="size-5 text-primary-fg" /> Generating stations</h2>
			</div>
			{#if data.plants.length === 0}
				<p class="p-5 text-sm text-fg-muted">
					No plants yet. Site one below, then build out the region's grid network.
				</p>
			{:else}
				<ul class="divide-y divide-line/10">
					{#each data.plants as plant (plant.id)}
						<li class="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3 text-sm min-w-0">
							<span class="text-lg shrink-0">{plant.icon}</span>
							<span class="min-w-0 flex-1 truncate font-semibold text-fg">{plant.name}</span>
							<span class="min-w-0 truncate text-xs text-fg-muted"
								>{plant.regionName ?? "State grid"} · {plant.label}</span
							>
							<span class="ml-auto font-mono text-xs shrink-0 {plant.underConstruction ? 'text-warning' : 'text-fg'}">
								{plant.underConstruction ? "Under construction" : plant.operational ? `${plant.output} MW` : "Offline"}
							</span>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	</div>

	<section class="panel rounded-sm p-5">
		<h2 class="section-title text-base">Power history</h2>
		<div class="grid gap-4 sm:grid-cols-2">
			<Sparkline
				values={data.history.map((h) => h.power)}
				label="Available capacity (MW)"
				color="var(--color-primary)"
			/>
			<Sparkline
				values={data.history.map((h) => h.usedPower)}
				label="Industry reserved (MW)"
				color="var(--color-warning)"
			/>
		</div>
		<p class="mt-2 text-xs text-fg-muted">
			Every day at midnight the grid is recorded with the rest of the world. Factors such as blockade, grid degradation,
			fuel deliveries and unpaid upkeep reduce what the plants can actually provide. Current factors: fuel {data.energy
				.fuelFactor}% · upkeep {data.energy.maintenanceFactor}% ·
			{data.blockaded ? "blockade active" : "no blockade"}.
		</p>
	</section>

	<div class="grid gap-4 lg:grid-cols-2 items-start">
		<!-- Refined-fuel policy -->
		<form
			method="POST"
			action="?/setPolicy"
			use:enhance={() =>
				async ({ result, update }) => {
					await update({ reset: false });
					toastResult(result);
				}}
			class="panel rounded-sm p-5 space-y-4"
		>
			<h2 class="section-title"><FluentCart20Filled class="size-5 text-positive-fg" /> Refined-fuel policy</h2>
			<p class="text-xs text-fg-muted">
				Each day the state's refined fuel is split into these three pools. Export fuel leaves the country and pays into
				the treasury; the military reserve funds naval operations; the civilian pool eases home heating.
			</p>
			<div class="grid grid-cols-3 gap-3">
				<div>
					<label for="civilian" class="field-label">Civilian %</label>
					<input
						id="civilian"
						name="civilian"
						type="number"
						min="0"
						max="100"
						bind:value={civilian}
						class="field-control rounded-sm px-3 py-2 font-mono w-full"
					/>
				</div>
				<div>
					<label for="military" class="field-label">Military %</label>
					<input
						id="military"
						name="military"
						type="number"
						min="0"
						max="100"
						bind:value={military}
						class="field-control rounded-sm px-3 py-2 font-mono w-full"
					/>
				</div>
				<div>
					<label for="export" class="field-label">Export %</label>
					<input
						id="export"
						name="export"
						type="number"
						min="0"
						max="100"
						bind:value={exportShare}
						class="field-control rounded-sm px-3 py-2 font-mono w-full"
					/>
				</div>
			</div>
			<div class="flex items-center justify-between gap-3">
				<p class="text-xs {shareTotal === 100 ? 'text-positive-fg' : 'text-red-300'}">
					Total {shareTotal}% · must add to 100
				</p>
				<Button type="submit" disabled={shareTotal !== 100 || !data.role}>Apply policy</Button>
			</div>
		</form>

		<!-- Site a new plant -->
		<form
			method="POST"
			action="?/buildPlant"
			use:enhance={() =>
				async ({ result, update }) => {
					await update({ reset: false });
					toastResult(result);
				}}
			class="panel rounded-sm p-5 space-y-4"
		>
			<h2 class="section-title"><FluentFlash20Filled class="size-5 text-primary-fg" /> Site a power plant</h2>
			<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
				<div class="min-w-0">
					<label for="regionId" class="field-label">Region</label>
					<SearchSelect
						id="regionId"
						name="regionId"
						items={regionItems}
						bind:value={selectedRegionId}
						showId
						placeholder="Choose a region…"
						searchPlaceholder="Search regions…"
						empty="No region by that name."
					/>
				</div>
				<div class="min-w-0">
					<label for="plantName" class="field-label">Plant name</label>
					<input
						id="plantName"
						name="name"
						bind:value={plantName}
						minlength="3"
						placeholder="e.g. Sahara Solar I"
						class="field-control rounded-sm px-3 py-2.5 w-full"
					/>
				</div>
			</div>
			<input type="hidden" name="plantType" value={selectedType} />

			<div class="flex flex-wrap gap-1.5" role="group" aria-label="Plant type">
				{#each selectedRegion?.previews ?? [] as option (option.type)}
					<button
						type="button"
						onclick={() => (selectedType = option.type)}
						aria-pressed={selectedType === option.type}
						class="tap-target px-2.5 py-1.5 rounded-sm border text-xs transition-colors {selectedType === option.type
							? 'border-primary bg-primary/12 text-primary-fg'
							: 'border-line/20 text-fg-muted hover:text-fg'}"
					>
						{option.icon}
						{option.label}
					</button>
				{/each}
			</div>

			{#if preview}
				<div class="panel-muted rounded-sm p-3 space-y-2 text-xs">
					<div class="flex items-center justify-between gap-3">
						<span class="text-fg-soft">Expected output</span>
						<span class="font-mono font-bold text-primary-fg">{preview.output} MW</span>
					</div>
					<div class="flex items-center justify-between gap-3">
						<span class="text-fg-soft">Siting factor</span>
						<span class="font-mono text-fg">{Math.round(preview.factor * 100)}% · grid {preview.gridRequired}+</span>
					</div>
					<div class="flex items-center justify-between gap-3">
						<span class="text-fg-soft">Build time</span>
						<span class="font-mono text-fg">{preview.days} days</span>
					</div>
					<div class="flex items-center justify-between gap-3">
						<span class="text-fg-soft">Imported components</span>
						<span class="font-mono text-fg">{formatCurrency(preview.partsCost)}</span>
					</div>
					{#if preview.notes.length}
						<p class="text-fg-muted">{preview.notes.join(" · ")}</p>
					{/if}
					{#if preview.problems.length}
						<ul class="text-red-300 space-y-0.5">
							{#each preview.problems as problem}<li>· {problem}</li>{/each}
						</ul>
					{:else}
						<p class="text-positive-fg">Site approved. Materials and treasury are available.</p>
					{/if}
				</div>
			{/if}
			<div class="flex justify-end">
				<Button type="submit" disabled={!canBuild}>Start construction</Button>
			</div>
		</form>
	</div>

	<!-- Network and storage note -->
	<section class="panel-muted rounded-sm p-4 flex items-start gap-3">
		<FluentBattery20Filled class="size-5 shrink-0 text-positive-fg" />
		<div class="text-xs text-fg-muted space-y-1">
			<p class="text-fg font-semibold">Grid networks and battery storage</p>
			<p>
				Each grid-network level adds 120 MW of transmission capacity in a region and unlocks larger plants; battery
				storage adds 60 MW of dispatchable capacity and smooths solar and wind. Battery parks above add 120 MW each on
				top. Base grid and storage levels still come from the
				<a href="/state/{data.state.id}/construction" class="text-primary-hover hover:underline">
					state construction office
				</a>.
			</p>
		</div>
	</section>
</PageContainer>
