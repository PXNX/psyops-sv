<!-- src/routes/(authenticated)/(dock)/state/[id]/power/+page.svelte -->
<!-- Why the power rating has its value, and how every other state compares. -->
<script lang="ts">
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentTrophy20Filled from "~icons/fluent/trophy-20-filled";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import IntelValue from "#lib/component/intel/IntelValue.svelte";
	import IntelNote from "#lib/component/intel/IntelNote.svelte";

	let { data } = $props();

	const rank = $derived(data.ranking.findIndex((row) => row.id === data.state.id) + 1);
	const maxScore = $derived(Math.max(1, ...data.ranking.map((row) => row.score.value ?? 0)));
	const score = $derived(data.power?.score.value ?? 0);
	const exactPoints = $derived((data.power?.components ?? []).filter((component) => component.points.kind === "exact"));
	const exactTotal = $derived(
		exactPoints.reduce(
			(sum, component) => sum + (component.points.kind === "exact" ? Math.max(0, component.points.value) : 0),
			0
		)
	);
	const pointsOf = (component: (typeof exactPoints)[number]) =>
		component.points.kind === "exact" ? component.points.value : 0;
	const componentShare = (points: number) => (exactTotal > 0 ? (Math.max(0, points) / exactTotal) * 100 : 0);
	const barTones = ["bg-primary", "bg-friendly", "bg-positive", "bg-warning", "bg-hostile", "bg-fg-muted"];
</script>

<svelte:head>
	<title>Power rating · {data.state.name} · PsyOps</title>
</svelte:head>

<PageContainer maxWidth="4xl">
	<PageHeader
		documentTitle={false}
		title="Power rating"
		subtitle={data.state.name}
		icon={FluentShield20Filled}
		backHref="/state/{data.state.id}"
		backLabel={data.state.name}
	/>

	<!-- The headline: your score, your rank and how the field looks. -->
	<section class="panel animate-soft-in mt-3 rounded-sm p-4 sm:p-5">
		<div class="flex flex-wrap items-center gap-4">
			<div class="min-w-0 flex-1">
				<p class="text-[10px] tracking-[0.25em] text-fg-muted uppercase">National power</p>
				<div class="mt-1 flex items-baseline gap-2">
					{#if data.power}
						<IntelValue estimate={data.power.score} variant="block" class="text-3xl font-bold text-fg" />
					{:else}
						<span class="font-mono text-3xl font-bold text-fg">0</span>
					{/if}
					<span class="text-sm text-fg-muted">points</span>
				</div>
				<p class="mt-1 text-xs text-fg-muted">
					Stored dossier rating <span class="font-mono text-fg-soft">{data.power?.storedRating ?? 0}</span>, set
					separately by officials.
				</p>
			</div>
			{#if rank > 0}
				<div class="rounded-sm border border-primary/30 bg-primary/10 px-4 py-3 text-center">
					<p class="flex items-center justify-center gap-1 text-[10px] tracking-wide text-primary-fg uppercase">
						<FluentTrophy20Filled class="size-3.5" /> Rank
					</p>
					<p class="mt-0.5 font-mono text-2xl font-bold text-primary-fg">#{rank}</p>
					<p class="text-[11px] text-fg-muted">of {data.ranking.length}</p>
				</div>
			{/if}
		</div>

		<div class="mt-4 flex items-center gap-2 text-xs">
			<a href="/state/{data.state.id}/energyusage" class="text-fg-muted transition-colors hover:text-primary-hover">
				See energy usage →
			</a>
		</div>
	</section>

	{#if !data.intel.exact}
		<IntelNote stateId={data.state.id} group="military" level={data.intel.level} class="mt-3" />
	{/if}

	<section class="panel mt-3 space-y-3 rounded-sm p-4 sm:p-5">
		<p class="text-sm text-fg-body">
			The rating is an explainable score from the state's territory, people, forces, fleet, industry, energy network and
			public buildings. Each component adds points, capped so one strength cannot run away with the score.
		</p>

		{#if exactPoints.length > 0}
			<div>
				<div class="flex h-2.5 overflow-hidden rounded-full bg-surface-7" aria-hidden="true">
					{#each exactPoints as component, i (component.key)}
						<div
							class="{barTones[i % barTones.length]} h-full transition-all duration-500"
							style="width: {componentShare(pointsOf(component))}%"
							title="{component.label}: {pointsOf(component)} points"
						></div>
					{/each}
				</div>
				<ul class="mt-2 flex flex-wrap gap-x-4 gap-y-1">
					{#each exactPoints as component, i (component.key)}
						<li class="flex items-center gap-1.5 text-[11px] text-fg-muted">
							<span class="size-1.5 rounded-full {barTones[i % barTones.length]}"></span>
							{component.label}
							<span class="font-mono text-fg-faint">+{pointsOf(component).toLocaleString()}</span>
						</li>
					{/each}
				</ul>
			</div>
		{/if}

		<div class="overflow-hidden rounded-sm border border-line/20">
			<div
				class="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-3 border-b border-line/20 bg-surface-2/50 px-3 py-2 text-[10px] tracking-wide text-fg-muted uppercase"
			>
				<span>Component</span><span class="text-right">Value</span><span class="text-right">Points</span>
			</div>
			{#each data.power?.components ?? [] as component (component.key)}
				<div
					class="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-3 border-b border-line/10 px-3 py-2 text-sm last:border-0"
				>
					<span class="min-w-0">
						<strong class="font-medium text-fg">{component.label}</strong>
						{#if component.detail}<span class="block text-xs text-fg-muted">{component.detail}</span>{/if}
					</span>
					<IntelValue estimate={component.value} wrap class="justify-end text-right text-fg-soft" />
					<span class="text-right text-fg">
						{#if component.points.kind === "exact"}<span class="font-mono">
								+{component.points.value.toLocaleString()}
							</span>{:else}<IntelValue estimate={component.points} wrap class="justify-end" />{/if}
					</span>
				</div>
			{/each}
			<div class="flex justify-between bg-primary/10 px-3 py-2 text-sm font-semibold text-fg">
				<span>Total score</span>
				{#if data.power}<IntelValue estimate={data.power.score} />{:else}<span class="font-mono">0</span>{/if}
			</div>
		</div>
	</section>

	<section class="panel mt-4 space-y-3 rounded-sm p-4 sm:p-5">
		<div class="flex items-baseline justify-between gap-2">
			<h2 class="section-title">All states, ranked</h2>
			<span class="font-mono text-[11px] text-fg-faint">{data.ranking.length} states</span>
		</div>
		<p class="text-xs text-fg-muted">
			Other states are ranked by your estimates of their score; only your own state's figures are exact.
		</p>
		<div class="max-h-[32rem] overflow-y-auto rounded-sm border border-line/20">
			{#each data.ranking as row, i (row.id)}
				<a
					href="/state/{row.id}"
					class="group flex items-center gap-3 border-b border-line/10 px-3 py-2 text-sm last:border-0 hover:bg-surface-5 {row.id ===
					data.state.id
						? 'bg-primary/10 text-primary-fg'
						: ''}"
				>
					<span class="w-5 shrink-0 font-mono text-xs text-fg-faint">#{i + 1}</span>
					<span class="min-w-0 flex-1">
						<span class="flex items-center gap-2">
							<span class="truncate">{row.name}</span>
							{#if row.id === data.state.id}
								<span class="text-[10px] tracking-wide text-primary-fg uppercase">you</span>
							{/if}
						</span>
						<span class="mt-1 block h-1 overflow-hidden rounded-full bg-line/10" aria-hidden="true">
							<span
								class="block h-full rounded-full bg-primary/45 transition-all duration-500 group-hover:bg-primary/70"
								style="width: {Math.max(2, ((row.score.value ?? 0) / maxScore) * 100)}%"
							></span>
						</span>
					</span>
					<span class="hidden shrink-0 items-center gap-1 font-mono text-xs text-fg-muted sm:flex">
						{row.regions}R · <IntelValue estimate={row.population} />
					</span>
					<IntelValue estimate={row.score} wrap class="shrink-0 justify-end text-right font-semibold" />
					<span class="w-12 text-right font-mono text-xs text-fg-faint" title="Stored dossier rating">
						{row.rating}
					</span>
				</a>
			{/each}
		</div>
	</section>
</PageContainer>
