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

<div class="space-y-4 pt-2 pb-2">
	{#each bands as band (band.level)}
		<section aria-label={band.label}>
			<h3
				class="flex items-center gap-2 border-b border-line/15 pb-1 font-mono text-[9px] font-normal tracking-[0.18em] text-fg-faint uppercase"
			>
				<span class="size-1.5 rounded-full {bandLamp(band.level)}" aria-hidden="true"></span>
				<span>{band.label}</span>
				<span class="ml-auto">{band.rows.length}</span>
			</h3>
			<ul class="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
				{#each band.rows as { region, picture }, i (region.id)}
					{const blind = $derived(UNIT_CATEGORIES.filter((c) => picture.categories[c].coverage === 0))}
					{const seen = $derived(
						UNIT_CATEGORIES.filter((c) => picture.categories[c].coverage > 0 && picture.categories[c].count)
					)}
					{const usable = $derived(picture.sensors.some((s) => s.outcome === "ok"))}
					{const observed = $derived(picture.latestObservedAt ? ageLabel(picture.latestObservedAt, now) : "—")}
					<li
						class="group panel-muted animate-rise-in overflow-hidden rounded-sm"
						style="--rise-delay: {Math.min(i, 8) * 45}ms"
					>
						<a href="/region/{region.id}" class="flex h-full flex-col gap-2 p-2.5">
							<header class="flex items-center gap-2">
								<img src={regionCoatUrl(region.id, 64)} alt="" class="size-8 shrink-0 object-contain" />
								<div class="min-w-0 flex-1">
									<p class="truncate text-sm font-semibold text-fg group-hover:text-primary-fg">{region.name}</p>
									<p class="truncate font-mono text-[9px] tracking-[0.1em] text-fg-faint uppercase">
										SITREP-{String(region.id).padStart(3, "0")} · {region.ownerName ?? "Unclaimed"}
									</p>
								</div>
								<IconChevron class="size-3.5 shrink-0 text-fg-faint transition-transform group-hover:translate-x-0.5" />
							</header>

							<!-- Confidence gauge -->
							<div
								class="flex items-center gap-2"
								title="Share of the enemy order of battle the fresh passes could have seen"
							>
								<progress
									class="progress-fill progress-glide h-1 flex-1 overflow-hidden rounded-full bg-surface-0 ring-1 ring-line/10 {gaugeTone(
										picture.level
									)}"
									value={picture.confidence * 100}
									max={100}
									aria-label="Picture confidence {pct(picture.confidence)}"
								></progress>
								<span class="data shrink-0 text-[10px] text-fg">{pct(picture.confidence)}</span>
								<Badge tone={LEVEL_TONE[picture.level]} size="xs">{LEVEL_LABEL[picture.level]}</Badge>
							</div>

							<!-- Known forces -->
							<div class="flex min-h-6 flex-wrap items-center gap-x-2 gap-y-1">
								{#if !usable}
									<span class="text-[11px] text-warning">No usable pass yet</span>
								{:else}
									{#each seen as c (c)}
										{const cat = $derived(picture.categories[c])}
										<UnitBadge
											affiliation="hostile"
											unitType={c}
											count={cat.count}
											estimated={cat.estimated}
											size={18}
											title="{CATEGORY_LABEL[c]}: {cat.estimated ? '~' : ''}{cat.count} ({pct(cat.coverage)} detection)"
										/>
									{/each}
									{#if !seen.length}
										<span class="text-[11px] text-positive-fg">No hostile forces seen</span>
									{/if}
									{#if blind.length}
										<span class="flex flex-wrap items-center gap-1 text-[10px] text-fg-faint">
											<span class="uppercase tracking-wide">Redacted</span>
											{#each blind as c (c)}
												<span
													class="inline-block h-2.5 w-7 rounded-[1px] bg-fg-faint/80 align-middle"
													title="{CATEGORY_LABEL[c]}: not observed"
													aria-label="{CATEGORY_LABEL[c]}: not observed"
												></span>
											{/each}
										</span>
									{/if}
								{/if}
							</div>

							<!-- Sensor tags + age -->
							<footer class="mt-auto flex items-end justify-between gap-2 border-t border-line/10 pt-1.5">
								<div class="flex min-w-0 flex-wrap items-center gap-1">
									{#each picture.sensors as s (s.reportId)}
										{const SensorIcon = $derived(sensorIcon(s.sensor))}
										<span
											class="flex items-center gap-0.5 border border-line/15 px-1 py-0.5 font-mono text-[9px] {s.outcome ===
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
								<span class="data shrink-0 text-[9px] text-fg-faint">{observed}</span>
							</footer>

							<!-- Observation strip: one tick per pass, filled when usable -->
							<span class="flex h-1 overflow-hidden rounded-full bg-surface-0" aria-hidden="true">
								{#each picture.sensors as s (s.reportId)}
									<span class="h-full flex-1 {s.outcome === 'ok' ? 'bg-primary' : 'bg-fg-faint/30'}"></span>
								{/each}
							</span>
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/each}
</div>
