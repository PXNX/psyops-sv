<!-- src/routes/(authenticated)/(dock)/intel/RegionWatch.svelte -->
<!-- Regions under watch as SITREP cards, filed by confidence band: region coat,
     sensor tags, a confidence gauge, the hostile forces seen per category as
     tactical symbols, and a blind-observation strip. -->
<script lang="ts">
	import { Badge } from "#lib/component/ui/index.js";
	import { UnitBadge } from "#lib/component/tactical/index.js";
	import { SENSORS, UNIT_CATEGORIES, type SensorId } from "#lib/config/index.js";
	import { ageLabel } from "#lib/utils/military.js";
	import { regionCoatUrl } from "#lib/utils/formatting.js";
	import IconChevron from "~icons/fluent/chevron-right-20-regular";
	import IconDrone from "~icons/mdi/quadcopter";
	import IconSatellite from "~icons/mdi/satellite-variant";
	import type { PageData } from "./$types";
	import { CATEGORY_LABEL, LEVEL_LABEL, LEVEL_TONE, pct } from "./labels";

	interface Props {
		pictures: PageData["pictures"];
		now: Date;
	}
	let { pictures, now }: Props = $props();

	const sensorShort = (s: string) => SENSORS[s as SensorId]?.short ?? s;
	const sensorIcon = (s: string) => (SENSORS[s as SensorId]?.platform === "drone" ? IconDrone : IconSatellite);
	const gaugeTone = (level: string) =>
		level === "high" ? "progress-fill-calm" : level === "medium" ? "progress-fill-calm" : "progress-fill-hostile";
	const bandLamp = (level: string) =>
		level === "high"
			? "bg-positive"
			: level === "medium"
				? "bg-primary"
				: level === "low"
					? "bg-warning"
					: "bg-hostile";

	// Biggest known threat first, then the most certain picture.
	const rows = $derived(
		pictures.toSorted(
			(a, b) => b.picture.knownUnits - a.picture.knownUnits || b.picture.confidence - a.picture.confidence
		)
	);
	const BANDS = [
		{ level: "high", label: "High confidence" },
		{ level: "medium", label: "Medium confidence" },
		{ level: "low", label: "Low confidence" },
		{ level: "none", label: "Blind" }
	] as const;
	const bands = $derived(
		BANDS.map((band) => ({ ...band, rows: rows.filter((r) => r.picture.level === band.level) })).filter(
			(b) => b.rows.length
		)
	);
</script>

<div class="space-y-4 pb-2">
	{#each bands as band (band.level)}
		<section aria-label={band.label}>
			<header
				class="flex items-center gap-2 border-b border-line/15 pb-1 font-mono text-[9px] tracking-[0.18em] text-fg-faint uppercase"
			>
				<span class="size-1.5 rounded-full {bandLamp(band.level)}" aria-hidden="true"></span>
				<span>{band.label}</span>
				<span class="ml-auto">{band.rows.length}</span>
			</header>
			<ul class="divide-y divide-line/10">
				{#each band.rows as { region, picture }, i (region.id)}
					{const blind = $derived(UNIT_CATEGORIES.filter((c) => picture.categories[c].coverage === 0))}
					{const seen = $derived(
						UNIT_CATEGORIES.filter((c) => picture.categories[c].coverage > 0 && picture.categories[c].count)
					)}
					{const usable = $derived(picture.sensors.some((s) => s.outcome === "ok"))}
					{const observed = $derived(picture.latestObservedAt ? ageLabel(picture.latestObservedAt, now) : "—")}
					<li class="group animate-rise-in" style="--rise-delay: {Math.min(i, 8) * 45}ms">
						<a
							href="/region/{region.id}"
							class="grid gap-x-3 gap-y-2 py-2.5 transition-colors hover:bg-surface-5/40 sm:grid-cols-[2.75rem_minmax(0,1fr)_7.5rem_7rem] sm:items-center"
						>
							<!-- Region coat -->
							<span class="relative hidden size-11 place-items-center border border-line/20 bg-surface-2 sm:grid">
								<img src={regionCoatUrl(region.id, 64)} alt="" class="size-8 object-contain" />
							</span>

							<!-- Identity + known forces -->
							<div class="min-w-0">
								<div class="flex min-w-0 flex-wrap items-baseline gap-x-2">
									<span class="truncate font-semibold text-fg group-hover:text-primary-fg">{region.name}</span>
									<span class="data text-[9px] text-fg-faint">SITREP-{String(region.id).padStart(3, "0")}</span>
									<span class="truncate text-[11px] text-fg-muted">{region.ownerName ?? "Unclaimed"}</span>
								</div>
								<div class="mt-1 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
									{#if !usable}
										<span class="text-xs text-warning">No usable pass yet — re-task with another sensor</span>
									{:else}
										{#each seen as c (c)}
											{const cat = $derived(picture.categories[c])}
											<UnitBadge
												affiliation="hostile"
												unitType={c}
												count={cat.count}
												estimated={cat.estimated}
												size={20}
												title="{CATEGORY_LABEL[c]}: {cat.estimated ? '~' : ''}{cat.count} ({pct(
													cat.coverage
												)} detection)"
											/>
										{/each}
										{#if !seen.length}
											<span class="text-xs text-positive-fg">No hostile forces seen</span>
										{/if}
										{#if blind.length}
											<span class="flex flex-wrap items-center gap-1 text-[11px] text-fg-faint">
												<span class="uppercase tracking-wide">Redacted:</span>
												{#each blind as c (c)}
													<span
														class="inline-block h-2.5 w-9 rounded-[1px] bg-fg-faint/80 align-middle"
														title="{CATEGORY_LABEL[c]}: not observed"
														aria-label="{CATEGORY_LABEL[c]}: not observed"
													></span>
												{/each}
											</span>
										{/if}
									{/if}
								</div>
							</div>

							<!-- Confidence gauge -->
							<div title="Share of the enemy order of battle the fresh passes could have seen">
								<div class="flex items-baseline justify-between gap-2">
									<span class="font-mono text-[9px] tracking-[0.12em] text-fg-faint uppercase">Conf.</span>
									<span class="data text-xs text-fg">{pct(picture.confidence)}</span>
								</div>
								<progress
									class="progress-fill progress-glide mt-1 block h-1 w-full overflow-hidden rounded-full bg-surface-0 ring-1 ring-line/10 {gaugeTone(
										picture.level
									)}"
									value={picture.confidence * 100}
									max={100}
									aria-label="Picture confidence {pct(picture.confidence)}"
								></progress>
								<div class="mt-1 flex items-center justify-between gap-1">
									<Badge tone={LEVEL_TONE[picture.level]} size="xs">{LEVEL_LABEL[picture.level]}</Badge>
									<span class="data text-[9px] text-fg-faint">{observed}</span>
								</div>
							</div>

							<!-- Observation strip: one tag and one tick per sensor pass -->
							<div class="min-w-0">
								<div class="flex flex-wrap items-center gap-1 sm:justify-end">
									{#each picture.sensors as s (s.reportId)}
										{@const SensorIcon = sensorIcon(s.sensor)}
										<span
											class="flex items-center gap-0.5 rounded-[1px] border border-line/15 px-1 py-0.5 font-mono text-[9px] {s.outcome ===
											'ok'
												? 'text-fg-soft'
												: 'text-fg-faint line-through'}"
											title="{SENSORS[s.sensor as SensorId]?.label ?? s.sensor} · {s.outcome === 'ok'
												? `${pct(s.confidence)} detection`
												: s.outcome}"
										>
											<SensorIcon class="size-2.5" />
											{sensorShort(s.sensor)}
										</span>
									{/each}
								</div>
								<div class="mt-1 flex items-center justify-end gap-1">
									<span class="flex h-1.5 w-full max-w-28 overflow-hidden rounded-full bg-surface-0" aria-hidden="true">
										{#each picture.sensors as s (s.reportId)}
											<span class="h-full flex-1 {s.outcome === 'ok' ? 'bg-primary' : 'bg-fg-faint/30'}"></span>
										{/each}
									</span>
									<IconChevron class="size-4 shrink-0 text-fg-faint transition-transform group-hover:translate-x-0.5" />
								</div>
							</div>
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/each}
</div>
