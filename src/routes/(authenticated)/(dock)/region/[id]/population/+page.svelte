<!-- src/routes/(authenticated)/(dock)/region/[id]/population/+page.svelte -->
<!-- The region's civil register: residents in order of registration. -->
<script lang="ts">
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentArrowSort20Filled from "~icons/fluent/arrow-sort-20-filled";
	import FluentChevronLeft20Filled from "~icons/fluent/chevron-left-20-filled";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import UserLink from "#lib/component/UserLink.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { Button, IconButton, Badge } from "#lib/component/ui/index.js";
	import Sparkline from "#lib/component/charts/Sparkline.svelte";
	import CivilianNeeds from "../CivilianNeeds.svelte";
	import { formatDate } from "#lib/utils/formatting.js";

	const { data } = $props();

	function toggleSort() {
		const url = new URL(window.location.href);
		url.searchParams.set("sort", data.sortOrder === "asc" ? "desc" : "asc");
		url.searchParams.set("page", "1");
		window.location.href = url.toString();
	}

	function goToPage(pageNum: number) {
		const url = new URL(window.location.href);
		url.searchParams.set("page", pageNum.toString());
		window.location.href = url.toString();
	}

	const totalPages = $derived(Math.ceil(data.totalResidents / data.pageSize));
</script>

<svelte:head>
	<title>{`Population · ${data.region.name} · PsyOps`}</title>
</svelte:head>

<PageContainer maxWidth="5xl">
	<PageHeader
		documentTitle={false}
		title="Population"
		subtitle="{data.region.name} · {data.totalResidents.toLocaleString()} {data.totalResidents === 1
			? 'resident'
			: 'residents'}"
		icon={FluentPeople20Filled}
		backHref="/region/{data.region.id}"
		backLabel={data.region.name}
	/>

	<div class="grid items-start gap-4 lg:grid-cols-2">
		<section class="panel rounded-sm p-4">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<h2 class="section-title text-base">Civilian population</h2>
				{#if data.civilians.report}
					<span class="font-mono text-xs {data.civilians.report.annualRate < 0 ? 'text-error' : 'text-positive-fg'}">
						{data.civilians.report.annualRate >= 0 ? "+" : ""}{(data.civilians.report.annualRate * 100).toFixed(1)}% /
						year
					</span>
				{/if}
			</div>
			<p class="mt-1 font-mono text-xl font-bold text-fg">
				{data.civilians.population.toLocaleString()}
				<span class="text-xs font-normal text-fg-muted">· {data.civilians.density}/km²</span>
			</p>
			<Sparkline
				values={data.civilians.trend ?? []}
				label="Civilian population over the last 90 days"
				color="var(--color-positive)"
			/>
			<div class="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line/10 pt-2 text-xs">
				<span
					class="text-fg-muted"
					title="Share set by the region's education level: {(data.civilians.workforce.share * 100).toFixed(0)}%"
				>
					Civilian workforce · {(data.civilians.workforce.share * 100).toFixed(0)}% at education level {data.civilians
						.workforce.education} · {data.civilians.workforce.employed.toLocaleString()} employed
				</span>
				<span class="font-mono text-fg-body" title="Civilians still available for a company shift">
					{data.civilians.workforce.available.toLocaleString()} / {data.civilians.workforce.labour.toLocaleString()} free
				</span>
			</div>
			<div class="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs">
				<span class="text-fg-muted" title="Unemployment drags down civilian opinion in this region">
					Unemployed · {data.civilians.workforce.unemployed.toLocaleString()} ({Math.round(
						data.civilians.workforce.unemploymentShare * 100
					)}%)
				</span>
				{#if data.civilians.workforce.moodPenalty > 0}
					<span class="font-mono text-hostile-fg">−{data.civilians.workforce.moodPenalty} opinion</span>
				{/if}
			</div>
			{#if data.civilians.report?.contributions.length}
				<div class="mt-2 grid gap-1 text-xs sm:grid-cols-2">
					{#each data.civilians.report.contributions as c}
						<div class="flex justify-between gap-2 border-b border-line/10 py-1">
							<span class="text-fg-muted">{c.label}</span>
							<span class="font-mono {c.value < 0 ? 'text-error' : 'text-positive-fg'}">
								{c.value >= 0 ? "+" : ""}{c.value.toLocaleString()}
							</span>
						</div>
					{/each}
				</div>
			{/if}
		</section>

		<CivilianNeeds needs={data.civilianNeeds} />
	</div>

	<section class="panel rounded-sm p-4">
		<h2 class="section-title text-base">Recent migration</h2>
		{#if data.movement.length === 0}
			<EmptyState
				icon={FluentPeople20Filled}
				title="No recent movement"
				subtitle="Civilians have not moved in or out of this region lately."
				class="p-6"
			/>
		{:else}
			<ul class="mt-2 divide-y divide-line/10">
				{#each data.movement as flow (flow.id)}
					<li class="flex items-center gap-3 px-3 py-2 text-sm">
						<span class="font-mono text-xs text-fg-muted">{formatDate(flow.at)}</span>
						<span class="flex-1">
							{flow.arrived ? "Arrived" : "Departed"} · {flow.civilians.toLocaleString()} civilians
							{flow.arrived ? "from" : "to"}
							{flow.otherRegion}
						</span>
						{#if flow.neededVisa}
							<span class="text-hostile-fg text-xs">visa needed</span>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section class="space-y-3" aria-labelledby="residents-title">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<h2 id="residents-title" class="section-title">
				Registered residents
				<span class="h-px flex-1 bg-line/15"></span>
				<span class="data normal-case tracking-normal text-fg-faint">{data.totalResidents.toLocaleString()}</span>
			</h2>
			<Button variant="secondary" size="sm" icon={FluentArrowSort20Filled} onclick={toggleSort} class="shrink-0">
				<span class="hidden sm:inline">{data.sortOrder === "asc" ? "Oldest First" : "Newest First"}</span>
				<span class="sm:hidden">{data.sortOrder === "asc" ? "Oldest" : "Newest"}</span>
			</Button>
		</div>

		{#if data.residents.length === 0}
			<EmptyState icon={FluentPeople20Filled} title="Nobody registered yet" class="p-6" />
		{:else}
			<ol class="panel rounded-sm divide-y divide-line/10">
				{#each data.residents as resident, i (resident.userId)}
					{const isYou = $derived(resident.userId === data.currentUserId)}
					<li class="flex items-center gap-3 px-3 sm:px-4 py-2.5 {isYou ? 'bg-friendly/12' : ''}">
						<span class="w-10 shrink-0 font-mono text-xs text-fg-muted/70 text-right">
							{(data.currentPage - 1) * data.pageSize + i + 1}
						</span>
						<UserLink
							id={resident.userId}
							name={resident.user.name || "Anonymous"}
							avatar={resident.user.logo}
							class="flex-1"
						/>
						{#if isYou}
							<Badge tone="blue" size="xs">You</Badge>
						{/if}
						<span class="shrink-0 font-mono text-xs text-fg-muted">{formatDate(resident.movedInAt)}</span>
					</li>
				{/each}
			</ol>

			{#if totalPages > 1}
				<div class="flex items-center justify-center gap-2">
					<IconButton
						icon={FluentChevronLeft20Filled}
						label="Previous page"
						size="sm"
						disabled={data.currentPage === 1}
						onclick={() => goToPage(data.currentPage - 1)}
					/>

					<span class="text-sm font-mono text-fg-muted">
						{data.currentPage} / {totalPages}
					</span>

					<IconButton
						icon={FluentChevronRight20Filled}
						label="Next page"
						size="sm"
						disabled={data.currentPage === totalPages}
						onclick={() => goToPage(data.currentPage + 1)}
					/>
				</div>
			{/if}
		{/if}
	</section>
</PageContainer>
