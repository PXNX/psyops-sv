<!-- src/routes/(authenticated)/(dock)/civic/+page.svelte -->
<!-- Patronage: the oligarch's ledger across every region. A hero with the
     patron's standing, stat tiles, works in progress, every building paid for
     (each links to its region's patronage page, where funding, expansions and
     plaques happen), the regional desks and a timeline of everything paid for. -->
<script lang="ts">
	import PageContainer from "#lib/component/PageContainer.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { Button, OddsRing } from "#lib/component/ui/index.js";
	import { dtgDate } from "#lib/utils/dtg.js";
	import { CIVIC_BUILDINGS, isCivicBuildingType } from "#lib/config/game/civic.config.js";
	import CivicArt from "#lib/component/civic/CivicArt.svelte";
	import CivicProjectCard from "#lib/component/civic/CivicProjectCard.svelte";
	import IconMoney from "~icons/fluent/money-20-regular";
	import IconHome from "~icons/fluent/home-20-regular";
	import IconTrophy from "~icons/fluent/trophy-20-regular";
	import IconRibbon from "~icons/fluent/ribbon-20-regular";
	import IconCheck from "~icons/fluent/checkmark-circle-20-regular";
	import IconExpand from "~icons/fluent/arrow-circle-up-20-regular";
	import IconPlaque from "~icons/fluent/signature-20-regular";
	import IconWrench from "~icons/fluent/wrench-20-regular";
	import IconChevron from "~icons/fluent/chevron-right-20-regular";

	let { data } = $props();

	// ── Derived figures ───────────────────────────────────────────────────
	const homeHref = $derived(data.homeRegionId != null ? `/region/${data.homeRegionId}/patronage` : null);

	const buildingName = (type: string) => (isCivicBuildingType(type) ? CIVIC_BUILDINGS[type].name : type);
	const progressOf = (start: Date | string | null, end: Date | string | null) => {
		if (!start || !end) return null;
		const from = new Date(start).getTime();
		const to = new Date(end).getTime();
		if (to <= from) return data.now >= to ? 100 : 0;
		return Math.max(0, Math.min(100, Math.round(((data.now - from) / (to - from)) * 100)));
	};

	// Everything still being built or expanded, soonest deadline first.
	const activeWorks = $derived(
		data.projects
			.map((p) => {
				const expanding = !!p.completedAt && !!p.upgradeCompletesAt;
				const start = expanding ? (p.upgradedAt ?? p.completedAt) : p.startedAt;
				const end = expanding ? p.upgradeCompletesAt : p.completesAt;
				return { ...p, expanding, end, progress: progressOf(start, end) };
			})
			.filter((p) => !p.completedAt || p.upgradeCompletesAt)
			.sort((a, b) => new Date(a.end ?? 0).getTime() - new Date(b.end ?? 0).getTime())
	);

	const regionTotals = $derived({
		regions: data.goodwillView.length,
		buildings: data.goodwillView.reduce((sum, r) => sum + r.buildings, 0),
		mine: data.goodwillView.reduce((sum, r) => sum + r.mine, 0)
	});

	const money = (n: number) =>
		n >= 1_000_000
			? `$${+(n / 1_000_000).toFixed(1)}M`
			: n >= 1000
				? `$${+(n / 1000).toFixed(n % 1000 ? 1 : 0)}k`
				: `$${Math.round(n)}`;
	const fmt = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-US");
	const pct = (n: number) => `${Math.round(n * 100)}%`;
	const tone = (score: number) =>
		score >= 60
			? { text: "text-positive-fg", bar: "bg-positive" }
			: score < 35
				? { text: "text-hostile-fg", bar: "bg-hostile" }
				: { text: "text-fg", bar: "bg-primary" };

	const HISTORY_ICON = {
		funded: IconMoney,
		opened: IconCheck,
		expanding: IconWrench,
		expanded: IconExpand,
		dedicated: IconPlaque
	} as const;
</script>

<svelte:head>
	<title>Patronage · PsyOps</title>
</svelte:head>

<PageContainer maxWidth="6xl">
	<!-- Cover: the patron's standing, engraved on a plaque -->
	<header class="paper relative overflow-hidden rounded-sm">
		<CivicArt
			kind="skyline"
			class="pointer-events-none absolute inset-0 h-full w-full opacity-[0.12]"
			label="A town lit by private patronage"
		/>
		<div class="relative px-4 py-5 sm:px-6">
			<div class="flex flex-wrap items-start justify-between gap-4">
				<div class="min-w-0 flex-1">
					<p class="font-mono text-[9px] uppercase tracking-[0.24em] text-fg-muted">The patron's ledger</p>
					<h1 class="mt-1 break-words font-serif text-3xl leading-tight font-black text-fg sm:text-4xl">
						{data.rank.label}
					</h1>
					<p class="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-fg-muted">
						Patronage · {data.homeRegionName ?? "no home region"}
					</p>
				</div>
				<OddsRing value={data.rank.progress} color="var(--color-warning)" size={84} label="Progress to the next title">
					<span class="flex flex-col items-center leading-none">
						<IconTrophy class="size-5 text-warning" />
						<span class="data mt-1 text-xs text-fg">L{data.rank.level}</span>
					</span>
				</OddsRing>
			</div>

			<!-- Dedication plaque -->
			<div class="mt-5 border-2 border-double border-line/40 bg-surface-2/50 px-4 py-3">
				<div class="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/30 pb-1.5">
					<p class="font-serif text-xs font-bold uppercase tracking-[0.22em] text-fg">Plaque of dedication</p>
					<p class="font-mono text-[9px] uppercase tracking-[0.16em] text-fg-muted">Level {data.rank.level}</p>
				</div>
				<dl
					class="mt-2 grid gap-x-8 gap-y-1 font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted sm:grid-cols-2"
				>
					<div class="flex items-baseline gap-1.5">
						<dt>Goodwill</dt>
						<span class="min-w-4 flex-1 border-b border-dotted border-line/35"></span>
						<dd class="data text-fg">+{data.goodwill}</dd>
					</div>
					<div class="flex items-baseline gap-1.5">
						<dt>Invested</dt>
						<span class="min-w-4 flex-1 border-b border-dotted border-line/35"></span>
						<dd class="data text-fg">{money(data.invested)}</dd>
					</div>
					{#if data.rank.next}
						<div class="flex items-baseline gap-1.5">
							<dt>Next title</dt>
							<span class="min-w-4 flex-1 border-b border-dotted border-line/35"></span>
							<dd class="truncate text-fg">{data.rank.next.label}</dd>
						</div>
						<div class="flex items-baseline gap-1.5">
							<dt>More to earn</dt>
							<span class="min-w-4 flex-1 border-b border-dotted border-line/35"></span>
							<dd class="data text-fg">{data.rank.next.min - data.goodwill}</dd>
						</div>
					{:else}
						<div class="flex items-baseline gap-1.5">
							<dt>Standing</dt>
							<span class="min-w-4 flex-1 border-b border-dotted border-line/35"></span>
							<dd class="text-fg">the highest title</dd>
						</div>
						<div class="flex items-baseline gap-1.5">
							<dt>Per point</dt>
							<span class="min-w-4 flex-1 border-b border-dotted border-line/35"></span>
							<dd class="data text-fg">
								{data.goodwill ? money(data.invested / data.goodwill) : "nothing open"}
							</dd>
						</div>
					{/if}
				</dl>
			</div>

			<div class="mt-4 flex flex-wrap items-center justify-between gap-3">
				<p class="max-w-xl text-[11px] leading-relaxed text-fg-muted">
					Commission, expand and name buildings on a region's <span class="text-fg">Patronage</span> page: open any region
					and follow its patronage card.
				</p>
				{#if homeHref}
					<Button href={homeHref} variant="primary" icon={IconRibbon} class="max-w-full whitespace-normal text-left"
						>Fund in {data.homeRegionName}</Button
					>
				{/if}
			</div>
		</div>
	</header>

	<!-- Works in progress: what your money is currently building -->
	<section aria-labelledby="works-title">
		<div class="paper rounded-sm px-4 py-4 sm:px-5">
			<div class="flex items-baseline justify-between gap-2 border-b-[3px] border-double border-line/50 pb-2">
				<h2 id="works-title" class="font-serif text-sm font-black uppercase tracking-[0.2em]">Works in progress</h2>
				<span class="font-mono text-[9px] uppercase tracking-[0.16em] text-fg-muted">{activeWorks.length} open</span>
			</div>
			{#if !activeWorks.length}
				<p class="py-5 text-center font-serif text-sm italic text-fg-muted">
					Every building is finished. Commission the next one from a region's patronage desk.
				</p>
				{#if homeHref}
					<div class="pb-1 text-center">
						<Button href={homeHref} variant="secondary" size="sm" iconRight={IconChevron}>
							Open {data.homeRegionName}
						</Button>
					</div>
				{/if}
			{:else}
				<ul class="divide-y divide-line/20">
					{#each activeWorks as work (work.id)}
						<li class="py-2.5">
							<div class="flex items-baseline gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-fg-muted">
								<span>{work.expanding ? "Expansion order" : "Construction order"}</span>
								<span class="min-w-4 flex-1 border-b border-dotted border-line/30"></span>
								<span class="truncate text-fg">{work.regionName}</span>
							</div>
							<div class="mt-0.5 flex items-baseline justify-between gap-2">
								<p class="font-serif text-sm font-bold text-fg">{buildingName(work.buildingType)}</p>
								<span class="data shrink-0 text-[10px] text-fg-muted">
									{dtgDate(work.end ?? work.completesAt)}
								</span>
							</div>
							<progress
								class="progress progress-primary mt-1.5 h-1"
								max={100}
								value={work.progress ?? 0}
								aria-label="Build progress"
							></progress>
							<div class="data mt-0.5 flex items-center justify-between text-[10px] text-fg-faint">
								<span>{work.progress ?? 0}%</span>
								<span>
									{money(work.expanding ? (work.upgrade?.cost ?? 0) : work.invested)} committed
								</span>
							</div>
						</li>
					{/each}
				</ul>
			{/if}
		</div>
	</section>

	<!-- Your buildings -->
	<section aria-labelledby="mine-title">
		<h2 id="mine-title" class="section-title mb-2">
			Your buildings
			<span class="h-px flex-1 bg-line/15"></span>
			<span class="data normal-case tracking-normal text-fg-faint">{data.projects.length}</span>
		</h2>
		{#if !data.projects.length}
			<EmptyState
				title="Nothing built yet"
				subtitle="Open a region and fund a water works or a clinic on its patronage page to start buying goodwill."
			/>
		{:else}
			<ul class="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
				{#each data.projects as project (project.id)}
					<li class="min-w-0">
						<CivicProjectCard
							{project}
							wallet={data.walletBalance}
							plaqueCost={data.dedication.COST}
							plaqueMax={data.dedication.MAX_LENGTH}
							plaqueBonus={data.dedication.OPINION}
							manage={false}
						/>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
		<!-- Municipal register -->
		<section class="min-w-0" aria-labelledby="regions-title">
			<div class="paper rounded-sm px-4 py-4">
				<header
					class="flex flex-wrap items-baseline justify-between gap-2 border-b-[3px] border-double border-line/50 pb-2"
				>
					<h2 id="regions-title" class="font-serif text-sm font-black uppercase tracking-[0.2em]">
						Municipal register
					</h2>
					<span class="font-mono text-[9px] uppercase tracking-[0.14em] text-fg-muted">
						{regionTotals.regions} regions · {regionTotals.buildings} buildings · +{fmt(regionTotals.mine)} yours
					</span>
				</header>
				{#if !data.goodwillView.length}
					<p class="py-5 text-center font-serif text-sm italic text-fg-muted">
						Settle somewhere or fund a building to follow a region's mood.
					</p>
				{:else}
					<div class="overflow-x-auto">
						<table class="mt-1 w-full min-w-[30rem] text-sm">
							<thead>
								<tr class="border-b border-line/40 font-mono text-[9px] uppercase tracking-[0.14em] text-fg-muted">
									<th class="py-1 pr-2 text-left font-medium">Region</th>
									<th class="px-2 py-1 text-right font-medium">Bldg.</th>
									<th class="px-2 py-1 text-right font-medium">Opinion</th>
									<th class="px-2 py-1 text-right font-medium">Yours</th>
									<th class="py-1 pl-2 text-right font-medium">Next</th>
								</tr>
							</thead>
							<tbody>
								{#each data.goodwillView as row (row.regionId)}
									{const t = $derived(tone(row.opinion))}
									<tr class="border-b border-line/20 align-top last:border-0">
										<td class="min-w-0 py-1.5 pr-2">
											<a
												href="/region/{row.regionId}/patronage"
												class="flex items-center gap-1 font-medium text-fg hover:underline"
											>
												{#if row.home}<IconHome class="size-3.5 shrink-0 text-fg-muted" />{/if}
												<span class="truncate">{row.name}</span>
											</a>
											<span class="block truncate text-[10px] text-fg-muted">
												{#if row.stateId}
													<a href="/state/{row.stateId}" class="hover:underline">{row.stateName}</a>
												{:else}
													Unclaimed
												{/if}
											</span>
										</td>
										<td class="data px-2 py-1.5 text-right text-xs">{row.buildings}</td>
										<td class="data px-2 py-1.5 text-right text-xs {t.text}">{row.opinion}</td>
										<td class="data px-2 py-1.5 text-right text-xs">{row.mine ? `+${fmt(row.mine)}` : "—"}</td>
										<td class="data py-1.5 pl-2 text-right text-xs">{pct(row.nextMultiplier)}</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			</div>
		</section>

		<!-- Ruled history ledger -->
		<section class="min-w-0" aria-labelledby="history-title">
			<div class="paper rounded-sm px-4 py-4">
				<header
					class="flex flex-wrap items-baseline justify-between gap-2 border-b-[3px] border-double border-line/50 pb-2"
				>
					<h2 id="history-title" class="font-serif text-sm font-black uppercase tracking-[0.2em]">
						Ledger of donations
					</h2>
					<span class="font-mono text-[9px] uppercase tracking-[0.14em] text-fg-muted">
						{data.history.length} entries
					</span>
				</header>
				{#if !data.history.length}
					<p class="py-5 text-center font-serif text-sm italic text-fg-muted">
						Your first donation will start the record.
					</p>
				{:else}
					<div class="overflow-x-auto">
						<table class="mt-1 w-full min-w-[24rem] text-sm">
							<thead>
								<tr class="border-b border-line/40 font-mono text-[9px] uppercase tracking-[0.14em] text-fg-muted">
									<th class="py-1 pr-2 text-left font-medium">Date</th>
									<th class="px-2 py-1 text-left font-medium">Entry</th>
									<th class="py-1 pl-2 text-right font-medium">Kind</th>
								</tr>
							</thead>
							<tbody>
								{#each data.history as event, i (`${event.projectId}-${event.kind}-${i}`)}
									{const Icon = $derived(HISTORY_ICON[event.kind])}
									{const future = $derived(new Date(event.at).getTime() > data.now)}
									<tr class="border-b border-line/20 last:border-0 {future ? 'opacity-70' : ''}">
										<td class="data py-1.5 pr-2 align-top text-[10px] whitespace-nowrap text-fg-muted">
											{dtgDate(event.at)}
										</td>
										<td class="px-2 py-1.5 align-top text-xs leading-snug">{event.text}</td>
										<td class="py-1.5 pl-2 text-right align-top font-mono text-[9px] uppercase text-fg-muted">
											<span class="inline-flex items-center gap-1">
												<Icon class="size-3.5" />
												{future ? "due" : event.kind}
											</span>
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>
				{/if}
			</div>
		</section>
	</div>
</PageContainer>
