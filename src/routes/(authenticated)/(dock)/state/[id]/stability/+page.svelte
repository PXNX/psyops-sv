<!-- src/routes/(authenticated)/(dock)/state/[id]/stability/+page.svelte -->
<!-- Where the regime stability number comes from: one capped contribution per
     lever, added to a neutral baseline and clamped to 0-100. -->
<script lang="ts">
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import IntelNote from "#lib/component/intel/IntelNote.svelte";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentPerson20Filled from "~icons/fluent/person-20-filled";
	import FluentWarning20Filled from "~icons/fluent/warning-20-filled";
	import FluentLeafTwo20Filled from "~icons/fluent/leaf-two-20-filled";
	import FluentTarget20Filled from "~icons/fluent/target-20-filled";
	import FluentShieldCheckmark20Filled from "~icons/fluent/shield-checkmark-20-filled";

	let { data } = $props();
	const pct = (n: number) => `${Math.round(n * 100)}%`;

	const score = $derived(data.stability?.score ?? 0);
	const tone = $derived(score >= 60 ? "positive" : score >= 35 ? "warning" : "hostile");
	const toneText = { positive: "text-positive-fg", warning: "text-warning", hostile: "text-hostile-fg" } as const;
	const toneStroke = { positive: "stroke-positive", warning: "stroke-warning", hostile: "stroke-hostile" } as const;

	const breakdown = $derived(
		(data.stability?.breakdown ?? []).toSorted((a, b) => Math.abs(b.value) - Math.abs(a.value))
	);
	const maxAbs = $derived(Math.max(1, ...breakdown.map((item) => Math.abs(item.value))));
	const gains = $derived(breakdown.filter((item) => item.value > 0).reduce((sum, item) => sum + item.value, 0));
	const losses = $derived(breakdown.filter((item) => item.value < 0).reduce((sum, item) => sum + item.value, 0));

	// A ring that fills clockwise from the top.
	const RADIUS = 42;
	const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
	const dash = $derived((Math.max(0, Math.min(100, score)) / 100) * CIRCUMFERENCE);

	const facts = $derived(
		data.facts
			? [
					{ label: "Civilians", value: data.facts.population.toLocaleString(), icon: FluentPeople20Filled },
					{ label: "Soldiers / 1,000", value: data.facts.conscription.toFixed(1), icon: FluentPerson20Filled },
					{ label: "Hardship", value: pct(data.facts.hardship), icon: FluentWarning20Filled },
					{
						label: "Environment",
						value: data.facts.environment,
						icon: FluentLeafTwo20Filled
					},
					{ label: "At war", value: data.facts.atWar ? "Yes" : "No", icon: FluentTarget20Filled },
					{ label: "Defending", value: data.facts.defending ? "Yes" : "No", icon: FluentShieldCheckmark20Filled }
				]
			: []
	);
</script>

<svelte:head>
	<title>Regime stability · {data.state.name} · PsyOps</title>
</svelte:head>

<PageContainer maxWidth="5xl">
	<PageHeader
		documentTitle={false}
		title="Regime stability"
		subtitle={data.state.name}
		icon={FluentShield20Filled}
		backHref="/state/{data.state.id}"
		backLabel={data.state.name}
	/>

	{#if !data.intel.exact}
		<IntelNote stateId={data.state.id} group="population" level={data.intel.level} />
	{/if}

	<!-- The score as a gauge, with what pushes it up and down beside it. -->
	<section class="panel animate-soft-in rounded-sm p-4 sm:p-5">
		{#if data.stability}
			<div class="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
				<div class="relative grid size-40 shrink-0 place-items-center">
					<svg viewBox="0 0 100 100" class="absolute inset-0 size-full -rotate-90" aria-hidden="true">
						<circle cx="50" cy="50" r={RADIUS} fill="none" class="stroke-surface-7" stroke-width="7" />
						<circle
							cx="50"
							cy="50"
							r={RADIUS}
							fill="none"
							class="{toneStroke[tone]} transition-all duration-700"
							stroke-width="7"
							stroke-linecap="round"
							stroke-dasharray="{dash} {CIRCUMFERENCE}"
						/>
					</svg>
					<div class="text-center">
						<p class="font-mono text-4xl font-bold text-fg">{score}</p>
						<p class="text-[10px] tracking-[0.2em] text-fg-muted uppercase">of 100</p>
					</div>
				</div>
				<div class="min-w-0 flex-1 text-center sm:text-left">
					<p class="{toneText[tone]} font-serif text-xl">{data.stability.label}</p>
					<p class="mt-1 text-sm text-fg-body">{data.stability.blurb}</p>
					<div class="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
						<span
							class="rounded-sm border border-positive/30 bg-positive/10 px-2 py-1 font-mono text-xs text-positive-fg"
						>
							+{gains.toFixed(1)} gains
						</span>
						<span class="rounded-sm border border-hostile/30 bg-hostile/10 px-2 py-1 font-mono text-xs text-hostile-fg">
							{losses.toFixed(1)} losses
						</span>
					</div>
				</div>
			</div>

			<details class="mt-4 text-xs text-fg-muted">
				<summary class="cursor-pointer font-medium text-fg-soft">How stability is calculated</summary>
				<p class="mt-2">
					Stability is how firmly this state's civilians support their government. It is calculated on read from records
					other systems already write — opinion in each region, war crimes, environmental law, conscription, education,
					wages, shortages and live covert effects. Each lever is capped, so one crisis cannot erase the whole score.
				</p>
			</details>

			<!-- One diverging bar per lever, scaled to the biggest contribution. -->
			<div class="mt-4 border-t border-line/15 pt-4">
				<div class="flex items-center justify-between gap-2">
					<h2 class="section-title">Contributions</h2>
					<span class="font-mono text-[11px] text-fg-faint">{breakdown.length} levers</span>
				</div>
				<ul class="mt-3 space-y-2">
					{#each breakdown as item (item.key)}
						{const width = $derived((Math.abs(item.value) / maxAbs) * 50)}
						<li
							class="grid grid-cols-[minmax(0,7rem)_1fr_3rem] items-center gap-2 text-sm sm:grid-cols-[minmax(0,9.5rem)_1fr_3.5rem] sm:gap-3"
						>
							<span class="truncate text-fg-body" title={item.label}>{item.label}</span>
							<div class="relative h-2.5 rounded-full bg-surface-7/70" aria-hidden="true">
								<span class="absolute inset-y-0 left-1/2 w-px bg-line/30"></span>
								<span
									class="absolute inset-y-0 rounded-full {item.value >= 0 ? 'bg-positive/70' : 'bg-hostile/70'}"
									style="left: {item.value >= 0 ? 50 : 50 - width}%; width: {width}%"
								></span>
							</div>
							<span class="text-right font-mono text-xs {item.value >= 0 ? 'text-positive-fg' : 'text-hostile-fg'}">
								{item.value >= 0 ? "+" : ""}{item.value.toFixed(1)}
							</span>
						</li>
					{/each}
				</ul>
				<div class="mt-3 flex justify-between rounded-sm bg-primary/10 px-3 py-2 text-sm font-semibold text-fg">
					<span>Final score</span><span class="font-mono">{score}</span>
				</div>
			</div>
		{:else}
			<p class="text-sm text-fg-muted">No exact stability figures are available for this state.</p>
		{/if}
	</section>

	{#if data.facts}
		<section class="panel rounded-sm p-4 sm:p-5">
			<h2 class="section-title">What feeds the score</h2>
			<dl class="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
				{#each facts as fact (fact.label)}
					{const Icon = $derived(fact.icon)}
					<div class="panel-muted animate-rise-in rounded-sm p-3">
						<dt class="flex items-center gap-1.5 text-[10px] tracking-wide text-fg-muted uppercase">
							<Icon class="size-3.5" />
							{fact.label}
						</dt>
						<dd class="mt-1 font-mono text-fg capitalize">{fact.value}</dd>
					</div>
				{/each}
			</dl>
			<p class="mt-3 text-xs text-fg-muted">
				Stability scales combat morale and the war-exhaustion limit, drives emigration below 35, and feeds the weekly
				civilian population change. See
				<a href="/state/{data.state.id}/civilians" class="text-primary-fg hover:underline">civilians</a>
				and <a href="/state/{data.state.id}/power" class="text-primary-fg hover:underline">national power</a>
				for related figures.
			</p>
		</section>
	{/if}
</PageContainer>
