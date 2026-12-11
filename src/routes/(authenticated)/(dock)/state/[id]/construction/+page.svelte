<!-- src/routes/(authenticated)/(dock)/state/[id]/construction/+page.svelte -->
<script lang="ts">
	import { untrack } from "svelte";
	import { enhance } from "$app/forms";
	import FluentBuildingFactory20Filled from "~icons/fluent/building-factory-20-filled";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import SectionCard from "#lib/component/SectionCard.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import ConstructionQueue from "#lib/component/ConstructionQueue.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import { Button } from "#lib/component/ui/index.js";
	import { BUILDING_TEMPLATES, HOUSING, VALID_BUILDING_TYPES } from "#lib/config/index.js";
	import { regionCoatUrl } from "#lib/utils/formatting.js";
	import { toastResult } from "#lib/ui/toast.svelte.js";

	const { data } = $props();
	const columns = VALID_BUILDING_TYPES.map((t) => BUILDING_TEMPLATES[t]);
	let rentDraft = $state(untrack(() => data.housing.rent));
</script>

<PageContainer maxWidth="6xl">
	<PageHeader
		title="Construction"
		subtitle="Public buildings across {data.state.name}"
		icon={FluentBuildingFactory20Filled}
		backHref="/state/{data.state.id}"
		backLabel={data.state.name}
	>
		{#snippet actions()}
			{#if data.canPropose}
				<Button href="/state/{data.state.id}/proposal/create" variant="secondary">Propose a building</Button>
			{/if}
		{/snippet}
	</PageHeader>

	<SectionCard>
		<h2 class="section-title mb-3">Under construction</h2>
		{#if data.pendingConstructions.length}
			<ConstructionQueue items={data.pendingConstructions} />
		{:else}
			<EmptyState
				icon={FluentBuildingFactory20Filled}
				title="Nothing is being built"
				subtitle="The government and parliament start buildings in a region."
			/>
		{/if}
	</SectionCard>

	<SectionCard>
		<h2 class="section-title mb-3">Regions</h2>
		{#if data.regions.length === 0}
			<p class="text-sm text-fg-muted">This state has no regions.</p>
		{:else}
			<div class="overflow-x-auto -mx-1">
				<table class="w-full text-sm">
					<thead>
						<tr class="text-[10px] text-fg-muted uppercase tracking-wide text-left">
							<th class="px-1 py-2 font-normal">Region</th>
							{#each columns as c (c.type)}
								<th class="px-1 py-2 font-normal text-center" title={c.statLabel}>
									<span aria-hidden="true">{c.icon}</span><span class="sr-only">{c.statLabel}</span>
								</th>
							{/each}
						</tr>
					</thead>
					<tbody class="divide-y divide-line/10">
						{#each data.regions as r (r.id)}
							<tr class="hover:bg-surface-9/60">
								<td class="px-1 py-1.5">
									<a href="/region/{r.id}/construction" class="flex items-center gap-2 min-w-0 group">
										<img src={regionCoatUrl(r.id)} alt="" class="size-6 shrink-0" loading="lazy" />
										<span class="truncate text-fg-body group-hover:text-primary-hover">{r.name}</span>
									</a>
								</td>
								{#each columns as c (c.type)}
									<td class="px-1 py-1.5 text-center font-mono {r[c.stat] ? 'text-fg' : 'text-fg-muted/60'}">
										{r[c.stat] ?? 0}
									</td>
								{/each}
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</SectionCard>

	<SectionCard>
		<div class="flex flex-wrap items-baseline justify-between gap-2">
			<h2 class="section-title">Housing &amp; rents</h2>
			<span class="text-xs text-fg-muted">{data.housing.households} of {data.housing.units} households rented</span>
		</div>

		<div class="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
			<div>
				<p class="text-fg-muted">Gross rent / day</p>
				<p class="font-mono font-bold text-fg">${data.housing.dailyRevenue.toLocaleString()}</p>
			</div>
			<div>
				<p class="text-fg-muted">Property tax / day</p>
				<p class="font-mono font-bold text-warning">
					${data.housing.taxDaily.toLocaleString()}
					<span class="text-[10px] font-normal text-fg-muted">
						({Math.round(data.housing.propertyTaxRate * 100)}%)
					</span>
				</p>
			</div>
			<div>
				<p class="text-fg-muted">To owners / day</p>
				<p class="font-mono font-bold text-positive-fg">${data.housing.ownerDaily.toLocaleString()}</p>
			</div>
			<div>
				<p class="text-fg-muted">To treasury / day</p>
				<p class="font-mono font-bold text-fg-soft">${data.housing.treasuryDaily.toLocaleString()}</p>
			</div>
			<div>
				<p class="text-fg-muted">Rent / household</p>
				<p class="font-mono font-bold text-fg">${data.housing.rent}</p>
			</div>
			<div>
				<p class="text-fg-muted">Weekly gross</p>
				<p class="font-mono font-bold text-fg">${data.housing.weeklyRevenue.toLocaleString()}</p>
			</div>
			<div>
				<p class="text-fg-muted">Stability</p>
				<p class="font-mono font-bold {data.housing.stability < 0 ? 'text-red-300' : 'text-positive-fg'}">
					{data.housing.stability}
				</p>
			</div>
		</div>

		<p class="mt-3 text-xs text-fg-muted">
			Rent goes to the players who built the housing; the state takes
			{Math.round(data.housing.propertyTaxRate * 100)}% property tax from it. Housing with no recorded owner pays into
			the treasury.
		</p>

		{#if data.housing.you}
			<div class="panel-muted mt-3 rounded-sm p-3">
				<div class="flex flex-wrap items-baseline justify-between gap-2">
					<p class="text-[10px] tracking-wide text-fg-muted uppercase">Your housing</p>
					<span class="font-mono text-[11px] text-fg-faint">{data.housing.you.levels} levels owned</span>
				</div>
				<div class="mt-2 grid grid-cols-3 gap-3 text-xs">
					<div>
						<p class="text-fg-muted">Net / day</p>
						<p class="font-mono font-bold text-positive-fg">${data.housing.you.daily.toLocaleString()}</p>
					</div>
					<div>
						<p class="text-fg-muted">Net / week</p>
						<p class="font-mono font-bold text-fg">${data.housing.you.weekly.toLocaleString()}</p>
					</div>
					<div>
						<p class="text-fg-muted">Tax withheld / day</p>
						<p class="font-mono font-bold text-warning">${data.housing.you.taxDaily.toLocaleString()}</p>
					</div>
				</div>
			</div>
		{/if}

		{#if data.housing.stability < 0}
			<p class="mt-2 text-xs text-red-300">
				Rent above ${HOUSING.fairRent} per household is resented - civilians blame the government.
			</p>
		{/if}

		{#if data.canSetRent}
			<form
				method="POST"
				action="?/setRent"
				use:enhance={() =>
					async ({ result, update }) => {
						await update({ reset: false });
						toastResult(result);
					}}
				class="mt-3 flex flex-wrap items-end gap-3"
			>
				<label class="min-w-48 flex-1">
					<span class="field-label">Rent per household per day (${HOUSING.rentMin}-${HOUSING.rentMax})</span>
					<input
						type="range"
						name="rent"
						min={HOUSING.rentMin}
						max={HOUSING.rentMax}
						bind:value={rentDraft}
						class="range range-sm mt-2 w-full"
					/>
				</label>
				<span class="font-mono text-sm text-fg">${rentDraft}</span>
				<Button type="submit" size="sm">Set rent</Button>
			</form>
		{:else}
			<p class="mt-2 text-xs text-fg-muted">Only the president or economy minister can change the rent.</p>
		{/if}

		{#if data.housing.owners.length}
			<div class="mt-4">
				<h3 class="text-[10px] tracking-wide text-fg-muted uppercase">Landlords</h3>
				<ul class="mt-1 divide-y divide-line/10 text-xs">
					{#each data.housing.owners as owner (owner.id)}
						<li class="flex flex-wrap items-center justify-between gap-2 py-1.5">
							<UserLink id={owner.id} name={owner.name} size="xs" />
							<span class="font-mono text-fg-muted">
								{owner.levels} levels · ${owner.daily.toLocaleString()}/day net
								<span class="text-warning">· ${owner.taxDaily.toLocaleString()} tax</span>
							</span>
						</li>
					{/each}
				</ul>
			</div>
		{/if}

		{#if data.housing.regions.some((region) => region.units > 0)}
			<ul class="mt-3 divide-y divide-line/10 text-xs">
				{#each data.housing.regions.filter((region) => region.units > 0) as region (region.id)}
					<li class="flex flex-wrap items-center justify-between gap-2 py-1.5">
						<span class="text-fg-soft">
							{data.regions.find((r) => r.id === region.id)?.name ?? `Region ${region.id}`}
						</span>
						<span class="font-mono text-fg-muted">
							{region.occupied}/{region.units} rented · ${region.daily.toLocaleString()}/day · {region.owned}
							owned · ${region.taxDaily.toLocaleString()} tax
						</span>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="mt-3 text-xs text-fg-muted">
				No housing yet - build a housing block in a region and it starts earning rent for its owner.
			</p>
		{/if}
	</SectionCard>
</PageContainer>
