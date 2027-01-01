<!-- src/routes/(authenticated)/(dock)/intel/+page.svelte -->
<!-- J2 console: key figures, the regions under watch with their fused
     picture, the recon imagery and the report archive; passes in flight and
     the sensor table sit in the side rail. -->
<script lang="ts">
	import { DrillInvite } from "#lib/component/drill/index.js";
	import { enhance } from "$app/forms";
	import { invalidateAll } from "$app/navigation";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { Button } from "#lib/component/ui/index.js";
	import { ImageryGallery, type ImageryItem } from "#lib/component/recon/index.js";
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import { toImageryInput } from "#lib/utils/sensor-image.js";
	import { SENSORS, type SensorId } from "#lib/config/index.js";
	import { countdown } from "#lib/utils/military.js";
	import { dtg } from "#lib/utils/dtg.js";
	import { countUp } from "#lib/utils/count-up.js";
	import IconRadar from "~icons/fluent/radar-20-regular";
	import IconEye from "~icons/fluent/eye-20-regular";
	import IconImage from "~icons/fluent/image-multiple-20-regular";
	import IconArchive from "~icons/fluent/archive-20-regular";
	import IconSend from "~icons/fluent/send-20-regular";
	import IconNetwork from "~icons/fluent/plug-connected-20-regular";
	import IconDrone from "~icons/mdi/quadcopter";
	import IconSatellite from "~icons/mdi/satellite-variant";
	import RegionWatch from "./RegionWatch.svelte";
	import ReportArchive from "./ReportArchive.svelte";
	import { LEVEL_LABEL } from "./labels";
	import { tick } from "svelte";

	const { data } = $props();

	let now = $state(new Date());
	$effect(() => {
		const t = setInterval(() => (now = new Date()), 30_000);
		return () => clearInterval(t);
	});

	let showStale = $state(true);
	const reports = $derived(showStale ? data.reports : data.reports.filter((r) => r.fresh));
	// Recon frames, newest first: every pass that returned a picture.
	const imagery: ImageryItem[] = $derived(
		reports.map((r) => ({
			input: toImageryInput({ ...r, regionId: r.region.id }, r.imagery),
			fresh: r.fresh,
			regionName: r.region.name
		}))
	);
	let gallery: ImageryGallery | undefined = $state();
	// The contact sheet is a viewer, not a second copy of every print: it only
	// appears when a report's attached print is clicked.
	let showImagery = $state(false);
	async function openImagery(id: number) {
		showImagery = true;
		await tick();
		gallery?.show(id);
	}

	const freshCount = $derived(data.reports.filter((r) => r.fresh).length);
	const avgConfidence = $derived(
		data.pictures.length ? data.pictures.reduce((s, p) => s + p.picture.confidence, 0) / data.pictures.length : 0
	);
	const avgLevel = $derived(
		avgConfidence >= 0.75 ? "high" : avgConfidence >= 0.5 ? "medium" : avgConfidence >= 0.25 ? "low" : "none"
	);
	// How many regions each confidence band has - a distribution instead of a
	// single averaged percentage that hides the spread.
	const levelCounts = $derived.by(() => {
		const counts = { high: 0, medium: 0, low: 0, none: 0 };
		for (const p of data.pictures) counts[p.picture.level] += 1;
		return counts;
	});
	const hostiles = $derived(data.pictures.reduce((s, p) => s + p.picture.knownUnits, 0));
	const hostileRegions = $derived(data.pictures.filter((p) => p.picture.knownUnits > 0).length);
	// Hostile regions where a deeper spy network would add installations and exact types.
	const shallow = $derived(data.pictures.filter((p) => !p.own && p.depth < 3).length);

	const sensorShort = (s: string) => SENSORS[s as SensorId]?.short ?? s;
</script>

<svelte:head>
	<title>Intelligence · PsyOps</title>
</svelte:head>

<PageContainer maxWidth="6xl">
	<!-- Classification banner -->
	<div
		class="flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 border-y border-line/15 bg-surface-2/60 px-3 py-1 font-mono text-[9px] tracking-[0.2em] text-fg-muted uppercase"
	>
		<span class="font-bold text-hostile-fg">Secret // J2</span>
		<span class="data">DTG {dtg(now)}</span>
		<span class="hidden sm:inline">Directorate of intelligence · eyes only</span>
	</div>
	<PageHeader
		documentTitle={false}
		kicker="J2 · Intelligence"
		title="Intelligence"
		subtitle={data.side
			? `Shared with ${data.side.stateName}${
					data.side.partners ? ` and ${data.side.partners} bloc partner${data.side.partners === 1 ? "" : "s"}` : ""
				} · reports stay fresh for 24 h`
			: undefined}
	>
		{#snippet actions()}
			<Button href="/map" size="sm" icon={IconSend} title="Pick a hostile region on the map to launch a pass">
				Order recon
			</Button>
		{/snippet}
	</PageHeader>

	{#if !data.side}
		<EmptyState
			icon={IconRadar}
			title="No state, no intelligence"
			subtitle="You need to live in a state to receive intelligence."
		>
			{#snippet actions()}
				<Button href="/map" variant="secondary" icon={IconSend}>Open the map</Button>
			{/snippet}
		</EmptyState>
	{:else}
		<!-- Status strip -->
		<section
			class="panel grid grid-cols-2 gap-px overflow-hidden rounded-sm bg-line/12 sm:grid-cols-4 [&>div]:bg-surface-4 [&>div]:px-4 [&>div]:py-3"
			aria-label="Intelligence status"
		>
			<div>
				<p class="section-title">Fresh reports</p>
				{#key freshCount}<p class="data text-2xl text-fg" use:countUp={freshCount}>{freshCount}</p>{/key}
				<p class="text-[11px] text-fg-faint">of {data.reports.length} archived</p>
			</div>
			<div>
				<p class="section-title">Regions watched</p>
				{#key data.pictures.length}<p class="data text-2xl text-fg" use:countUp={data.pictures.length}>
						{data.pictures.length}
					</p>{/key}
				<p class="text-[11px] text-fg-faint">
					{data.inFlight.length
						? `${data.inFlight.length} pass${data.inFlight.length === 1 ? "" : "es"} en route`
						: "no pass en route"}
				</p>
			</div>
			<div>
				<p class="section-title">Picture quality</p>
				<p class="data text-2xl text-fg">{data.pictures.length ? LEVEL_LABEL[avgLevel] : "—"}</p>
				<p class="text-[11px] text-fg-faint">
					{data.pictures.length
						? `${levelCounts.high} high · ${levelCounts.medium} medium · ${levelCounts.low + levelCounts.none} low`
						: "no fresh picture"}
				</p>
			</div>
			<div>
				<p class="section-title">Hostile contacts</p>
				{#key hostiles}<p class="data text-2xl {hostiles ? 'text-hostile-fg' : 'text-fg'}" use:countUp={hostiles}>
						{hostiles}
					</p>{/key}
				<p class="text-[11px] text-fg-faint">
					{hostileRegions ? `in ${hostileRegions} region${hostileRegions === 1 ? "" : "s"}` : "none seen"}
				</p>
			</div>
		</section>
	{/if}

	<div class="grid gap-2 sm:grid-cols-2">
		<DrillInvite drill="signal" />
		<DrillInvite drill="recon" />
	</div>

	{#if data.side}
		<!-- Fused picture board: the regions under watch, grouped by confidence -->
		<section class="panel overflow-hidden" aria-labelledby="picture-board-title">
			<div class="flex flex-wrap items-center justify-between gap-2 border-b border-line/15 bg-surface-5/50 px-4 py-2">
				<h2 id="picture-board-title" class="section-title">
					<IconEye class="size-4 text-primary-fg" /> Fused picture board
				</h2>
				<span class="font-mono text-[9px] tracking-[0.16em] text-fg-faint uppercase">
					{data.pictures.length} regions · grouped by confidence
				</span>
			</div>
			{#if data.pictures.length}
				<div class="px-4 pb-2">
					<RegionWatch pictures={data.pictures} {now} />
				</div>
			{:else}
				<p class="px-4 py-4 text-sm text-fg-muted">No fresh passes — pick a hostile region and send a sensor.</p>
			{/if}
		</section>

		<div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_17rem]">
			<!-- Main work area -->
			<div class="min-w-0 space-y-4">
				{#if showImagery && imagery.length}
					<section class="panel p-4">
						<div class="mb-3 flex flex-wrap items-center gap-2">
							<h2 class="section-title">
								<IconImage class="size-4 text-primary-fg" /> Imagery
								<span class="font-normal text-fg-faint normal-case"> · contact sheet </span>
								<span class="data font-normal text-fg-faint">{imagery.length}</span>
							</h2>
							<Button size="xs" variant="ghost" class="ml-auto" onclick={() => (showImagery = false)}>Close</Button>
						</div>
						<ImageryGallery bind:this={gallery} items={imagery} {now} captions />
					</section>
				{/if}

				<section class="panel px-4 pt-3 pb-2">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<h2 class="section-title">
							<IconArchive class="size-4 text-primary-fg" /> Report archive
							<span class="data font-normal text-fg-faint">{reports.length}</span>
						</h2>
						<label class="tap-target flex cursor-pointer items-center gap-2 text-xs text-fg-muted">
							<input type="checkbox" class="checkbox checkbox-xs" bind:checked={showStale} /> Show stale
						</label>
					</div>
					{#if reports.length}
						<div class="mt-2">
							<ReportArchive {reports} {now} onImagery={openImagery} />
						</div>
					{:else}
						<p class="py-4 text-sm text-fg-muted">
							{data.reports.length ? "No fresh reports — tick “Show stale” for older ones." : "No reports filed yet."}
						</p>
					{/if}
				</section>
			</div>

			<!-- Side rail -->
			<aside class="min-w-0 space-y-4 self-start lg:sticky lg:top-4">
				{#if data.platforms}
					<section id="platforms" class="panel scroll-mt-20 p-4">
						<h2 class="section-title mb-2"><IconDrone class="size-4 text-primary-fg" /> Recon platforms</h2>
						<dl class="grid grid-cols-[1fr_auto_auto] gap-x-3 gap-y-1 text-xs">
							<dt class="col-span-3 mt-1 font-mono text-[10px] tracking-[0.14em] text-fg-faint uppercase first:mt-0">
								Drones
							</dt>
							<dt class="text-fg-muted">Ready</dt>
							<dd class="data col-span-2 text-right text-fg">{data.platforms.drones.ready}</dd>
							<dt class="text-fg-muted">In flight</dt>
							<dd class="data col-span-2 text-right text-fg">{data.platforms.drones.inFlight}</dd>
							<dt class="text-fg-muted">Written off</dt>
							<dd class="data col-span-2 text-right {data.platforms.drones.lost ? 'text-hostile-fg' : 'text-fg'}">
								{data.platforms.drones.lost}
							</dd>
							<dt class="col-span-3 mt-2 font-mono text-[10px] tracking-[0.14em] text-fg-faint uppercase">
								Recon satellites
							</dt>
							<dt class="text-fg-muted">Operational</dt>
							<dd class="data col-span-2 text-right text-fg">{data.platforms.satellites.operational}</dd>
							<dt class="text-fg-muted">Destroyed</dt>
							<dd class="data col-span-2 text-right {data.platforms.satellites.lost ? 'text-hostile-fg' : 'text-fg'}">
								{data.platforms.satellites.lost}
							</dd>
						</dl>
						<form
							method="POST"
							action="?/buyDrone"
							class="mt-3"
							use:enhance={() =>
								async ({ result }) => {
									toastResult(result);
									if (result.type === "success") await invalidateAll();
								}}
						>
							<Button type="submit" size="xs" variant="secondary" icon={IconDrone}>
								Buy drone · ${data.platforms.droneCost.toLocaleString()}
							</Button>
						</form>
						<p class="mt-1.5 text-[11px] text-fg-muted">A pass needs a ready drone; a shot-down one is lost.</p>
						<a
							href="/domains#space"
							class="tap-target mt-2 inline-flex items-center gap-1.5 text-[11px] text-primary-fg hover:underline"
						>
							<IconSatellite class="size-3.5" /> Space overview · launch or replace a satellite
						</a>
					</section>
				{/if}

				<section class="panel p-4">
					<h2 class="section-title mb-2"><IconRadar class="size-4 text-primary-fg" /> En route</h2>
					{#if data.inFlight.length}
						<ul class="divide-y divide-line/15">
							{#each data.inFlight as m (m.id)}
								{const eta = $derived(countdown(m.completesAt, now))}
								<li class="flex items-center gap-2 py-2 text-sm">
									<span class="relative flex size-2 shrink-0" aria-hidden="true">
										<span class="absolute inset-0 rounded-full bg-primary motion-safe:animate-ping"></span>
										<span class="relative size-2 rounded-full bg-primary"></span>
									</span>
									<span class="min-w-0 flex-1">
										<a
											href="/region/{m.region.id}"
											class="tap-target block truncate font-medium text-fg hover:text-primary-fg"
										>
											{m.region.name}
										</a>
										<span class="data text-[11px] text-fg-faint">{sensorShort(m.sensor)}</span>
									</span>
									<span class="data shrink-0 text-xs text-fg-soft">{eta ? `ETA ${eta}` : "landing…"}</span>
								</li>
							{/each}
						</ul>
					{:else}
						<p class="text-xs text-fg-muted">No passes in flight.</p>
					{/if}
				</section>

				{#if shallow}
					<section class="panel p-4">
						<h2 class="section-title mb-1.5"><IconNetwork class="size-4 text-primary-fg" /> Spy network</h2>
						<p class="text-xs text-fg-muted">
							{shallow} watched region{shallow === 1 ? "" : "s"} without a deep network: installations and exact unit types
							stay hidden.
						</p>
						<a href="/ops/network" class="tap-target mt-1 inline-block text-xs text-primary-fg hover:underline">
							Build footholds
						</a>
					</section>
				{/if}
			</aside>
		</div>
	{/if}
</PageContainer>
