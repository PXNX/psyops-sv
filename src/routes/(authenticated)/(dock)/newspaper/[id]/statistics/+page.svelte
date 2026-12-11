<!-- src/routes/(authenticated)/(dock)/newspaper/[id]/statistics/+page.svelte -->
<!-- Analytics for one paper: headline figures, the 30-day series and the
     stories that pull the most readers. -->
<script lang="ts">
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentEye20Filled from "~icons/fluent/eye-20-filled";
	import FluentHeart20Filled from "~icons/fluent/heart-20-filled";
	import FluentDocument20Filled from "~icons/fluent/document-20-filled";
	import FluentArrowTrending20Filled from "~icons/fluent/arrow-trending-20-filled";
	import FluentCalendar20Filled from "~icons/fluent/calendar-20-filled";
	import FluentChartMultiple20Regular from "~icons/fluent/chart-multiple-20-regular";
	import FluentDataBarVertical20Filled from "~icons/fluent/data-bar-vertical-20-filled";
	import FluentDataArea20Filled from "~icons/fluent/data-area-20-filled";
	import FluentTrophy20Filled from "~icons/fluent/trophy-20-filled";
	import MdiNewspaper from "~icons/mdi/newspaper";
	import { Chart, Svg, Tooltip } from "layerchart";
	import { Area, Bars, Axis } from "layerchart";
	import { scaleBand } from "d3-scale";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import { dtgShortDate } from "#lib/utils/dtg.js";

	const { data } = $props();

	const stats = $derived(data.stats);

	function formatDate(date: Date | string) {
		return dtgShortDate(date);
	}

	function formatNumber(num: number) {
		if (num >= 1000000) {
			return (num / 1000000).toFixed(1) + "M";
		}
		if (num >= 1000) {
			return (num / 1000).toFixed(1) + "K";
		}
		return num.toString();
	}

	/** 30 daily bands would overlap their labels: print every fifth day. */
	function axisDate(date: Date | string) {
		return new Date(date).getUTCDate() % 5 === 0 ? formatDate(date) : "";
	}

	const engagement = $derived(stats.totalViews > 0 ? (stats.totalLikes / stats.totalViews) * 100 : 0);
	const avgViews = $derived(stats.totalArticles > 0 ? stats.totalViews / stats.totalArticles : 0);
	const maxArticleViews = $derived(stats.topArticles.reduce((max, a) => Math.max(max, a.views), 0));

	const subscriberChartData = $derived(
		stats.subscriberGrowth.map((point) => ({ date: new Date(point.date), count: point.count }))
	);
	const viewsChartData = $derived(
		stats.viewsOverTime.map((point) => ({ date: new Date(point.date), count: point.count }))
	);

	const gridStyle = "stroke: color-mix(in oklab, var(--color-line) 22%, transparent)";
</script>

<PageContainer maxWidth="6xl">
	<PageHeader
		title="Statistics"
		documentTitle="Statistics · {data.newspaper.name}"
		backHref="/newspaper/{data.newspaper.id}"
		backLabel={data.newspaper.name}
		icon={FluentChartMultiple20Regular}
	/>

	<!-- Headline figures -->
	<dl class="grid grid-cols-2 gap-2 sm:grid-cols-4">
		<div class="panel rounded-sm p-3 sm:p-4 min-w-0">
			<dt class="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-fg-muted">
				<FluentPeople20Filled class="size-3.5 shrink-0 text-friendly" />
				Subscribers
			</dt>
			<dd class="mt-1 font-mono text-xl text-fg sm:text-2xl">{formatNumber(stats.totalSubscribers)}</dd>
			<dd class="mt-1 flex items-center gap-1 text-[11px] text-fg-muted">
				{#if stats.newSubscribers30d > 0}
					<FluentArrowTrending20Filled class="size-3 text-positive" />
					<span class="text-positive-fg">+{stats.newSubscribers30d}</span>
				{:else}
					<span>No change</span>
				{/if}
				<span>· 30d</span>
			</dd>
		</div>

		<div class="panel rounded-sm p-3 sm:p-4 min-w-0">
			<dt class="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-fg-muted">
				<FluentEye20Filled class="size-3.5 shrink-0 text-positive" />
				Views
			</dt>
			<dd class="mt-1 font-mono text-xl text-fg sm:text-2xl">{formatNumber(stats.totalViews)}</dd>
			<dd class="mt-1 truncate text-[11px] text-fg-muted">{formatNumber(stats.views30d)} in 30 days</dd>
		</div>

		<div class="panel rounded-sm p-3 sm:p-4 min-w-0">
			<dt class="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-fg-muted">
				<FluentHeart20Filled class="size-3.5 shrink-0 text-hostile-fg" />
				Likes
			</dt>
			<dd class="mt-1 font-mono text-xl text-fg sm:text-2xl">{formatNumber(stats.totalLikes)}</dd>
			<dd class="mt-1 truncate text-[11px] text-fg-muted">{engagement.toFixed(1)}% of views</dd>
		</div>

		<div class="panel rounded-sm p-3 sm:p-4 min-w-0">
			<dt class="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-fg-muted">
				<FluentDocument20Filled class="size-3.5 shrink-0 text-primary-fg" />
				Stories
			</dt>
			<dd class="mt-1 font-mono text-xl text-fg sm:text-2xl">{formatNumber(stats.totalArticles)}</dd>
			<dd class="mt-1 truncate text-[11px] text-fg-muted">{formatNumber(Math.round(avgViews))} avg views</dd>
		</div>
	</dl>

	<!-- 30-day series -->
	<div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
		<section class="panel rounded-sm p-4">
			<div class="mb-3 flex items-start justify-between gap-2">
				<h2 class="section-title">
					<FluentDataArea20Filled class="size-4 text-friendly" />
					Subscribers · 30 days
				</h2>
				{#if stats.totalSubscribers > 0}
					<span class="shrink-0 font-mono text-xs text-fg-muted">{stats.totalSubscribers} total</span>
				{/if}
			</div>

			{#if stats.totalSubscribers === 0}
				<div class="panel-muted flex flex-col items-center rounded-sm px-4 py-12 text-center text-fg-muted">
					<FluentPeople20Filled class="mb-2 size-8 opacity-30" />
					<p class="text-sm">No subscribers yet</p>
					<p class="mt-1 text-xs">Readers who follow the paper will appear here.</p>
				</div>
			{:else}
				<div class="h-64">
					<Chart
						data={subscriberChartData}
						x="date"
						xScale={scaleBand().padding(0.2)}
						y="count"
						yDomain={[0, null]}
						yNice
						padding={{ left: 40, bottom: 40, top: 10, right: 10 }}
					>
						<Svg>
							<Axis placement="left" grid={{ style: gridStyle }} />
							<Axis placement="bottom" format={(d) => axisDate(d)} rule />
							<Area class="fill-friendly/15" />
							<Area line={{ class: "stroke-friendly stroke-2" }} />
						</Svg>
						<Tooltip.Root let:data>
							<Tooltip.Header>{formatDate(data.date)}</Tooltip.Header>
							<Tooltip.List>
								<Tooltip.Item
									label="Subscribers"
									value={data.count.toLocaleString()}
									valueClass="text-friendly font-bold"
								/>
							</Tooltip.List>
						</Tooltip.Root>
					</Chart>
				</div>
			{/if}
		</section>

		<section class="panel rounded-sm p-4">
			<div class="mb-3 flex items-start justify-between gap-2">
				<h2 class="section-title">
					<FluentDataBarVertical20Filled class="size-4 text-positive" />
					Views · 30 days
				</h2>
				{#if stats.views30d > 0}
					<span class="shrink-0 font-mono text-xs text-fg-muted">{stats.views30d} reads</span>
				{/if}
			</div>

			{#if stats.views30d === 0}
				<div class="panel-muted flex flex-col items-center rounded-sm px-4 py-12 text-center text-fg-muted">
					<FluentEye20Filled class="mb-2 size-8 opacity-30" />
					<p class="text-sm">No views in the last 30 days</p>
					<p class="mt-1 text-xs">Publish a story and its reads will show up here.</p>
				</div>
			{:else}
				<div class="h-64">
					<Chart
						data={viewsChartData}
						x="date"
						xScale={scaleBand().padding(0.2)}
						y="count"
						yDomain={[0, null]}
						yNice
						padding={{ left: 40, bottom: 40, top: 10, right: 10 }}
					>
						<Svg>
							<Axis placement="left" grid={{ style: gridStyle }} />
							<Axis placement="bottom" format={(d) => axisDate(d)} rule />
							<Bars radius={1} class="fill-positive/80 hover:fill-positive transition-colors" />
						</Svg>
						<Tooltip.Root let:data>
							<Tooltip.Header>{formatDate(data.date)}</Tooltip.Header>
							<Tooltip.List>
								<Tooltip.Item label="Views" value={data.count.toLocaleString()} valueClass="text-positive font-bold" />
							</Tooltip.List>
						</Tooltip.Root>
					</Chart>
				</div>
				{#if stats.peakViewsDay.count > 0}
					<p class="mt-2 flex items-center gap-1.5 font-mono text-[11px] text-fg-muted">
						<FluentCalendar20Filled class="size-3.5" />
						Peak day {formatDate(stats.peakViewsDay.date)} · {stats.peakViewsDay.count} views
					</p>
				{/if}
			{/if}
		</section>
	</div>

	<!-- Best performing articles -->
	<section class="space-y-2">
		<div class="flex items-end justify-between gap-2">
			<div>
				<h2 class="section-title">
					<FluentTrophy20Filled class="size-4 text-primary-fg" />
					Best performing
				</h2>
				<p class="mt-1 text-xs text-fg-muted">By all-time views. Bars are relative to the top story.</p>
			</div>
		</div>

		{#if stats.topArticles.length === 0}
			<div class="panel-muted flex flex-col items-center rounded-sm px-4 py-10 text-center text-fg-muted">
				<MdiNewspaper class="mb-2 size-8 opacity-30" />
				<p class="text-sm">No articles published yet</p>
				<p class="mt-1 text-xs">Once the paper prints something, its best stories rank here.</p>
			</div>
		{:else}
			<ul class="panel divide-y divide-line/10 overflow-hidden rounded-sm">
				{#each stats.topArticles as article, index (article.id)}
					{@const viewsPct = maxArticleViews > 0 ? Math.max(2, (article.views / maxArticleViews) * 100) : 0}
					<li>
						<a
							href="/posts/{article.id}"
							class="group flex min-w-0 items-center gap-3 px-3 py-3 transition-colors hover:bg-surface-5 sm:px-4"
						>
							<span
								class="w-5 shrink-0 text-center font-mono text-xs {index === 0 ? 'text-primary-fg' : 'text-fg-muted'}"
							>
								{index + 1}
							</span>
							<span class="min-w-0 flex-1">
								<span class="flex items-baseline justify-between gap-2">
									<span class="truncate text-sm font-semibold text-fg transition-colors group-hover:text-primary-fg">
										{article.title}
									</span>
									<span class="shrink-0 font-mono text-xs text-fg-muted">{formatDate(article.publishDate)}</span>
								</span>
								<span class="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-8">
									<span class="block h-full rounded-full bg-positive/70 transition-all" style:width={`${viewsPct}%`}
									></span>
								</span>
							</span>
							<span class="flex shrink-0 items-center gap-3 font-mono text-xs">
								<span class="inline-flex items-center gap-1 text-positive" title="Views">
									<FluentEye20Filled class="size-3.5" />{article.views}
								</span>
								<span class="inline-flex items-center gap-1 text-hostile-fg" title="Likes">
									<FluentHeart20Filled class="size-3.5" />{article.likes}
								</span>
							</span>
						</a>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</PageContainer>
