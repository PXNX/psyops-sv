<script lang="ts">
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import Logo from "#lib/component/Logo.svelte";
	import Candle from "#lib/component/live/Candle.svelte";
	import { Button } from "#lib/component/ui/index.js";
	import FluentBuildingGovernment20Filled from "~icons/fluent/building-government-20-filled";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentHome20Filled from "~icons/fluent/home-20-filled";
	import FluentHistory20Filled from "~icons/fluent/history-20-filled";
	import FluentHourglass20Filled from "~icons/fluent/hourglass-20-filled";
	import { formatDate, getDurationText } from "#lib/utils/formatting.js";
	import type { PageData } from "./$types";

	let { data }: { data: PageData } = $props();

	const DAY = 86_400_000;
	const days = (start: Date | string, end?: Date | string | null) =>
		end ? Math.max(1, Math.round((new Date(end).getTime() - new Date(start).getTime()) / DAY)) : 0;

	// Everything below is derived from the same rows the lists render.
	const fallen = $derived(data.fallenStates);
	const blocs = $derived(data.fallenBlocs);
	const hasFallen = $derived(fallen.length > 0 || blocs.length > 0);

	const stats = $derived.by(() => {
		const lifespans = [
			...fallen.map((s) => days(s.createdAt, s.capitulatedAt)),
			...blocs.map((b) => days(b.createdAt, b.capitulatedAt))
		];
		const longest = Math.max(0, ...lifespans);
		return {
			states: fallen.length,
			blocs: blocs.length,
			people: fallen.reduce((sum, s) => sum + s.population, 0),
			longest,
			years: new Set(
				[...fallen, ...blocs].filter((x) => x.capitulatedAt).map((x) => new Date(x.capitulatedAt!).getUTCFullYear())
			).size
		};
	});

	// Falls per year, oldest first, to give the memorial a sense of time.
	const byYear = $derived.by(() => {
		const counts = new Map<number, number>();
		for (const entry of [...fallen, ...blocs]) {
			if (!entry.capitulatedAt) continue;
			const year = new Date(entry.capitulatedAt).getUTCFullYear();
			counts.set(year, (counts.get(year) ?? 0) + 1);
		}
		const rows = [...counts.entries()].sort((a, b) => a[0] - b[0]);
		const peak = Math.max(1, ...rows.map((r) => r[1]));
		return rows.map(([year, count]) => ({ year, count, share: count / peak }));
	});

	// States grouped by the bloc they belonged to when they fell.
	const stateGroups = $derived.by(() => {
		const groups = new Map<string, { key: string; name: string; color: string | null; states: typeof fallen }>();
		for (const state of fallen) {
			const key = state.bloc ? String(state.bloc.id) : "none";
			const group = groups.get(key) ?? {
				key,
				name: state.bloc?.name ?? "Unaffiliated",
				color: state.bloc?.color ?? null,
				states: [] as typeof fallen
			};
			group.states.push(state);
			groups.set(key, group);
		}
		return [...groups.values()].sort((a, b) => b.states.length - a.states.length);
	});

	const lifespanShare = (start: Date | string, end?: Date | string | null) =>
		stats.longest === 0 ? 0 : Math.max(4, Math.round((days(start, end) / stats.longest) * 100));
</script>

<PageContainer maxWidth="6xl">
	<PageHeader
		title="Fallen States & Blocs"
		icon={FluentBuildingGovernment20Filled}
		subtitle="A memorial to states and blocs that were conquered and dissolved."
	>
		{#snippet actions()}
			<Button variant="secondary" size="sm" href="/" icon={FluentHome20Filled}>Dashboard</Button>
		{/snippet}
	</PageHeader>

	{#if hasFallen}
		<!-- The memorial ledger: one quiet panel with everything the lists add up to. -->
		<section class="panel animate-soft-in relative overflow-hidden rounded-sm p-5 sm:p-6">
			<!-- Mourning band -->
			<div class="mb-4 flex items-center gap-3" aria-hidden="true">
				<span class="h-1.5 flex-1 bg-fg/85"></span>
				<span class="font-serif text-[11px] tracking-[0.4em] text-fg-muted uppercase">In memoriam</span>
				<span class="h-1.5 flex-1 bg-fg/85"></span>
			</div>
			<h2 class="mt-2 font-serif text-2xl text-heading">The map remembers</h2>

			<dl class="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
				<div class="panel-muted rounded-sm p-3">
					<dt class="flex items-center gap-1.5 text-[10px] tracking-wide text-fg-muted uppercase">
						<FluentBuildingGovernment20Filled class="size-3.5" /> States
					</dt>
					<dd class="mt-1 font-serif text-2xl leading-none text-fg">{stats.states.toLocaleString()}</dd>
				</div>
				<div class="panel-muted rounded-sm p-3">
					<dt class="flex items-center gap-1.5 text-[10px] tracking-wide text-fg-muted uppercase">
						<FluentFlag20Filled class="size-3.5" /> Blocs
					</dt>
					<dd class="mt-1 font-serif text-2xl leading-none text-fg">{stats.blocs.toLocaleString()}</dd>
				</div>
				<div class="panel-muted rounded-sm p-3">
					<dt class="flex items-center gap-1.5 text-[10px] tracking-wide text-fg-muted uppercase">
						<FluentPeople20Filled class="size-3.5" /> People
					</dt>
					<dd class="mt-1 font-serif text-2xl leading-none text-fg">{stats.people.toLocaleString()}</dd>
					<dd class="text-[11px] text-fg-faint">in fallen states</dd>
				</div>
				<div class="panel-muted rounded-sm p-3">
					<dt class="flex items-center gap-1.5 text-[10px] tracking-wide text-fg-muted uppercase">
						<FluentHourglass20Filled class="size-3.5" /> Longest reign
					</dt>
					<dd class="mt-1 font-serif text-2xl leading-none text-fg">{stats.longest.toLocaleString()}d</dd>
					<dd class="text-[11px] text-fg-faint">state or bloc</dd>
				</div>
			</dl>

			{#if byYear.length > 0}
				<div class="mt-5 border-t border-line/15 pt-4">
					<div class="flex items-center justify-between gap-2">
						<h3 class="section-title flex items-center gap-1.5">
							<FluentHistory20Filled class="size-3.5" /> Falls by year
						</h3>
						<span class="font-mono text-[11px] text-fg-faint">{stats.years} year{stats.years === 1 ? "" : "s"}</span>
					</div>
					<div class="mt-3 flex items-end gap-2">
						{#each byYear as row (row.year)}
							<div class="group flex min-w-0 flex-1 flex-col items-center gap-1">
								<span class="font-mono text-[10px] text-fg-muted">{row.count}</span>
								<div class="flex h-16 w-full items-end">
									<div
										class="w-full rounded-t-sm bg-hostile-fg/45 transition-all duration-500 group-hover:bg-hostile-fg/70"
										style="height: {Math.max(6, Math.round(row.share * 100))}%"
										title="{row.count} fell in {row.year}"
									></div>
								</div>
								<span class="font-mono text-[10px] text-fg-faint">{row.year}</span>
							</div>
						{/each}
					</div>
				</div>
			{/if}
		</section>

		{#if fallen.length}
			<!-- Fallen States -->
			<section class="space-y-3">
				<h2 class="flex items-center gap-2 text-sm font-bold tracking-wide text-fg-muted uppercase">
					<FluentBuildingGovernment20Filled class="size-4" />
					Fallen States
				</h2>

				{#if data.fallenStates.length > 0}
					<div class="space-y-4">
						{#each stateGroups as group (group.key)}
							<div class="animate-rise-in">
								<div class="mb-2 flex items-center gap-2 text-[11px] tracking-wide text-fg-muted uppercase">
									{#if group.color}
										<span class="size-2 rounded-full" style="background-color: {group.color};"></span>
									{/if}
									<span class="break-words">{group.name}</span>
									<span class="text-fg-faint">· {group.states.length}</span>
								</div>
								<div class="grid gap-2 md:grid-cols-2">
									{#each group.states as state (state.id)}
										<article
											class="paper relative rounded-sm border-2 border-line/60 p-4 transition-colors focus-within:border-line hover:border-line"
										>
											<a href="/state/{state.id}" class="group block">
												<div class="flex items-start gap-4">
													<Logo
														src={state.logo}
														alt={state.name}
														class="size-12 shrink-0 rounded-sm border border-line/30 opacity-80 grayscale"
														placeholderIcon={FluentBuildingGovernment20Filled}
														placeholderGradient="from-surface-11 to-surface-11"
													/>
													<div class="min-w-0 flex-1">
														<p class="font-mono text-[9px] tracking-[0.3em] text-fg-muted uppercase">In memoriam</p>
														<div class="flex flex-wrap items-center gap-2">
															<span class="break-words font-serif text-lg leading-tight text-fg group-hover:underline">
																{state.name}
															</span>
															{#if state.bloc}
																<span
																	class="border px-1.5 py-0.5 font-mono text-[9px] tracking-[0.1em] uppercase"
																	style="color: {state.bloc.color}; border-color: {state.bloc.color}40;"
																>
																	{state.bloc.name}
																</span>
															{/if}
														</div>
														<p class="mt-1 font-mono text-[10px] tracking-[0.1em] text-fg-muted uppercase">
															Est. {formatDate(state.createdAt)}{#if state.capitulatedAt}
																– Fell {formatDate(state.capitulatedAt)}{/if}
														</p>
														<p class="mt-1 flex items-center gap-1 text-xs text-fg-muted">
															<FluentPeople20Filled class="size-3.5" />
															{state.population.toLocaleString()} souls
														</p>
														<div class="mt-2 h-1 overflow-hidden bg-line/20" aria-hidden="true">
															<div
																class="h-full bg-hostile-fg/50"
																style="width: {lifespanShare(state.createdAt, state.capitulatedAt)}%"
															></div>
														</div>
													</div>
													<div class="shrink-0 text-right">
														<div class="font-serif text-xl leading-none text-fg-soft">
															{getDurationText(state.createdAt, state.capitulatedAt)}
														</div>
														<div class="mt-0.5 font-mono text-[9px] tracking-[0.16em] text-fg-muted uppercase">
															Existed
														</div>
													</div>
												</div>
											</a>
											<Candle
												subject="state:{state.id}"
												name={state.name}
												tally={data.candles[`state:${state.id}`]}
												class="mt-3 w-full sm:w-auto"
											/>
										</article>
									{/each}
								</div>
							</div>
						{/each}
					</div>
				{/if}
			</section>
		{/if}
		{#if blocs.length}
			<!-- Fallen Blocs -->
			<section class="space-y-3">
				<h2 class="flex items-center gap-2 text-sm font-bold tracking-wide text-fg-muted uppercase">
					<FluentFlag20Filled class="size-4" />
					Dissolved Blocs
				</h2>

				{#if data.fallenBlocs.length > 0}
					<div class="grid gap-2 md:grid-cols-2">
						{#each data.fallenBlocs as bloc (bloc.id)}
							<div
								class="paper animate-rise-in relative flex flex-wrap items-start gap-4 rounded-sm border-2 border-line/60 p-4"
								style="border-left: 3px solid {bloc.color};"
							>
								<Logo
									src={bloc.logo}
									alt={bloc.name}
									class="size-12 shrink-0 rounded-sm border border-line/30 opacity-80 grayscale"
									placeholderIcon={FluentFlag20Filled}
									placeholderGradient="from-surface-11 to-surface-11"
								/>
								<div class="min-w-0 flex-1">
									<p class="font-mono text-[9px] tracking-[0.3em] text-fg-muted uppercase">In memoriam</p>
									<span class="break-words font-serif text-lg leading-tight text-fg">{bloc.name}</span>
									<p class="mt-1 font-mono text-[10px] tracking-[0.1em] text-fg-muted uppercase">
										Est. {formatDate(bloc.createdAt)}{#if bloc.capitulatedAt}
											– Dissolved {formatDate(bloc.capitulatedAt)}{/if}
									</p>
									<div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-muted">
										<span class="flex items-center gap-1">
											<FluentBuildingGovernment20Filled class="size-3.5" />
											{bloc.memberStates} member{bloc.memberStates === 1 ? "" : "s"}
										</span>
									</div>
								</div>
								<div class="shrink-0 text-right">
									<div class="font-serif text-xl leading-none text-fg-soft">
										{getDurationText(bloc.createdAt, bloc.capitulatedAt)}
									</div>
									<div class="mt-0.5 font-mono text-[9px] tracking-[0.16em] text-fg-muted uppercase">Existed</div>
								</div>
								<Candle
									subject="bloc:{bloc.id}"
									name={bloc.name}
									tally={data.candles[`bloc:${bloc.id}`]}
									class="w-full"
								/>
							</div>
						{/each}
					</div>
				{/if}
			</section>
		{/if}
	{:else}
		<section class="panel rounded-sm p-5 text-sm text-fg-muted">
			No states or blocs have fallen yet. The map still belongs to the living.
		</section>
	{/if}
</PageContainer>
