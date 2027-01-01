<!-- src/routes/(authenticated)/(dock)/intel/IntelReport.svelte -->
<!-- One INTREP opened from the archive, printed as a case-file sheet: a
     folder tab, stamped classification, typewritten particulars, the findings
     table (redacted where the sensor was blind, marked where it only
     estimated) and the attached sensor print with its caption. -->
<script lang="ts">
	import UserLink from "#lib/component/UserLink.svelte";
	import { Conditions, UnitBadge } from "#lib/component/tactical/index.js";
	import SensorImage from "#lib/component/recon/SensorImage.svelte";
	import { toImageryInput } from "#lib/utils/sensor-image.js";
	import {
		SENSORS,
		UNIT_CATEGORIES,
		WEATHER_LABEL,
		type Cover,
		type SensorId,
		type Weather
	} from "#lib/config/index.js";
	import { dtg, formatLatLon } from "#lib/utils/military.js";
	import IconBattle from "~icons/fluent/flash-20-regular";
	import type { PageData } from "./$types";
	import { CATEGORY_LABEL, pct, reportNo, typeLabel } from "./labels";

	interface Props {
		report: PageData["reports"][number];
		onImagery: (reportId: number) => void;
	}
	let { report: r, onImagery }: Props = $props();
	const f = $derived(r.findings);
	const sensor = $derived(SENSORS[r.sensor as SensorId]);
	const platform = $derived(sensor?.platform ?? "satellite");
	// The print attached to the file: the same frame the imagery gallery shows.
	const print = $derived(
		toImageryInput(
			{ id: r.id, regionId: r.region.id, sensor: r.sensor, findings: r.findings, observedAt: r.observedAt },
			r.imagery
		)
	);

	const typesIn = (c: string) =>
		f.unitTypes?.filter(
			(t) =>
				t.unitType === c ||
				(c === "vehicle" && ["armor", "mechanized", "air_defence"].includes(t.unitType)) ||
				(c === "air" && ["fighter_squadron", "bomber_squadron"].includes(t.unitType))
		) ?? [];
</script>

<article class="intel-dossier animate-rise-in relative mt-1" style="--rise-delay: 40ms">
	<!-- Folder tab -->
	<div class="flex flex-wrap items-end gap-1 pl-2 sm:pl-3">
		<span class="dossier-tab">{reportNo(r.id)}</span>
		<span class="dossier-tab dossier-tab-alt">{sensor?.short ?? r.sensor}</span>
		<span class="ml-auto pb-1 font-mono text-[10px] uppercase tracking-[0.16em] text-fg-muted">
			{r.region.name}
		</span>
	</div>

	<div class="paper dossier-sheet rounded-sm rounded-tl-none border border-line/30 px-3 pt-4 pb-3 sm:px-5 sm:pt-5">
		<!-- Masthead with stamped classification -->
		<header class="border-b-2 border-double border-line/50 pb-3">
			<div
				class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 font-mono text-[10px] uppercase tracking-[0.18em] text-fg-muted"
			>
				<span>J2 · Directorate of Intelligence</span>
				<span class="data">{dtg(r.observedAt)}</span>
			</div>
			<div class="mt-2 flex flex-wrap items-start justify-between gap-3">
				<div class="min-w-0">
					<h3 class="font-mono text-base leading-tight font-bold tracking-[0.12em] text-fg uppercase sm:text-lg">
						Intelligence report
					</h3>
					<p class="mt-0.5 truncate font-mono text-[11px] uppercase tracking-[0.1em] text-fg-soft">
						Subj: {r.region.name} · {sensor?.label ?? r.sensor}
					</p>
				</div>
				<div class="flex flex-wrap items-center gap-1.5">
					<span class="stamp" style="--stamp-tilt: -5deg">Secret</span>
					<span class="stamp" style="--stamp-tilt: 4deg">Eyes only</span>
				</div>
			</div>
		</header>

		<div class="grid gap-5 py-4 md:grid-cols-[minmax(0,15rem)_1fr]">
			<!-- Particulars + attached print -->
			<aside class="min-w-0 space-y-3">
				<dl class="grid grid-cols-[4.5rem_1fr] gap-x-3 gap-y-1.5 text-sm">
					<dt class="pt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted">DTG</dt>
					<dd class="data text-xs text-fg-soft">{dtg(r.observedAt)}</dd>
					<dt class="pt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted">Grid</dt>
					<dd class="data text-xs text-fg-soft">
						{r.region.lat != null && r.region.lon != null ? formatLatLon(r.region.lat, r.region.lon) : "—"}
					</dd>
					<dt class="pt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted">Platform</dt>
					<dd class="font-mono text-xs text-fg-soft uppercase">{platform === "drone" ? "UAV" : "Satellite"}</dd>
					<dt class="pt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted">Sensor</dt>
					<dd class="text-fg-soft">{sensor?.label ?? r.sensor}</dd>
					<dt class="pt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted">Conditions</dt>
					<dd>
						<Conditions
							weather={f.conditions.weather as Weather}
							night={f.conditions.night}
							cover={f.conditions.cover as Cover}
							compact
						/>
					</dd>
					<dt class="pt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted">Filed by</dt>
					<dd>
						{#if r.filedBy}
							<UserLink id={r.filedBy.id} name={r.filedBy.name} avatar={r.filedBy.avatar} size="xs" />
						{:else}<span class="text-fg-muted">—</span>{/if}
					</dd>
					<dt class="pt-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted">Valid to</dt>
					<dd class="data text-xs text-fg-soft">{dtg(r.expiresAt)}</dd>
				</dl>

				<button type="button" class="photo-print group block w-full text-left" onclick={() => onImagery(r.id)}>
					<span class="block border border-line/40 bg-surface-2 p-1">
						<SensorImage input={print} variant="mini" />
					</span>
					<span
						class="mt-1 block font-mono text-[10px] leading-snug tracking-[0.06em] text-fg-muted uppercase group-hover:text-fg"
					>
						Fig. 1 · {sensor?.short ?? r.sensor} frame · {r.region.name}
					</span>
					<span class="block font-mono text-[9px] tracking-[0.06em] text-fg-faint uppercase">
						Attached print · click to enlarge
					</span>
				</button>
			</aside>

			<!-- Findings -->
			<div class="min-w-0 space-y-3">
				{#if f.outcome === "intercepted"}
					<p class="font-mono text-xs font-bold uppercase tracking-[0.12em] text-[var(--color-stamp)]">
						{platform === "satellite" ? "Satellite pass lost" : "UAV lost"} · no imagery returned
					</p>
					<p class="text-sm text-fg-soft">
						{platform === "satellite" ? "The satellite was engaged" : "The drone was shot down"}
						{f.airDefence?.units
							? ` by ${f.airDefence.units} air-defence unit${f.airDefence.units === 1 ? "" : "s"}`
							: " over the target"}{f.airDefence ? ` (${pct(f.airDefence.interceptChance)} intercept chance)` : ""}. The
						platform is written off.
					</p>
				{:else if f.outcome === "obscured"}
					<p class="font-mono text-xs font-bold uppercase tracking-[0.12em] text-[var(--color-stamp)]">
						No observation
					</p>
					<p class="text-sm text-fg-soft">
						Sensor could not see the ground ({(
							WEATHER_LABEL[f.conditions.weather as Weather] ?? f.conditions.weather
						).toLowerCase()}{f.conditions.night ? ", night" : ""}). Try SAR or a thermal pass.
					</p>
				{:else}
					<div class="overflow-x-auto">
						<table class="w-full text-sm">
							<thead>
								<tr class="text-left font-mono text-[10px] uppercase tracking-[0.12em] text-fg-muted">
									<th class="py-1 pr-3 font-medium">Hostile</th>
									<th class="py-1 pr-3 text-right font-medium">Count</th>
									<th class="py-1 text-right font-medium">Detection</th>
								</tr>
							</thead>
							<tbody>
								{#each UNIT_CATEGORIES as c (c)}
									{const seen = $derived(f.categories.find((x) => x.category === c))}
									{const coverage = $derived(f.coverage[c] ?? 0)}
									{const uncertain = $derived(coverage > 0 && (coverage < 0.35 || !!seen?.estimated))}
									{const types = $derived(typesIn(c))}
									<tr class="border-b border-dashed border-line/25 last:border-0">
										<td class="py-1.5 pr-3">
											<span class="inline-flex items-center gap-2">
												<UnitBadge affiliation={coverage ? "hostile" : "unknown"} unitType={c} size={16} />
												<span class="font-mono text-[11px] uppercase tracking-wide">{CATEGORY_LABEL[c]}</span>
											</span>
											{#if types.length && !(types.length === 1 && types[0].unitType === c)}
												<div class="pl-8 font-mono text-[10px] text-fg-muted">
													{types.map((t) => `${typeLabel(t.unitType)} ${t.estimated ? "~" : ""}${t.count}`).join(" · ")}
												</div>
											{/if}
										</td>
										<td class="data py-1.5 pr-3 text-right">
											{#if !coverage}
												<span
													class="inline-block h-3 w-14 rounded-[1px] bg-[var(--color-ink)] align-middle opacity-80"
													title="Not observed"
													aria-label="Not observed"
												></span>
											{:else if seen}
												<span
													class={uncertain ? "uncertain font-bold" : "font-bold"}
													title={uncertain ? "Low-confidence estimate" : undefined}
												>
													{seen.estimated ? "~" : ""}{seen.count}
												</span>
											{:else}
												<span class="text-fg-muted">0</span>
											{/if}
										</td>
										<td class="data py-1.5 text-right text-fg-soft">
											{#if coverage}{pct(coverage)}{:else}<span class="text-fg-faint">blind</span>{/if}
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</div>

					{#if f.firingPositions}
						<p class="font-mono text-[11px] text-fg-soft">
							<span class="font-semibold text-fg uppercase">Firing positions (thermal):</span>
							<span class="data">{f.firingPositions.count}</span> · {pct(f.firingPositions.confidence)} fix
						</p>
					{/if}
					{#if f.airDefence && f.airDefence.units}
						<p class="font-mono text-[11px] text-fg-soft">
							<span class="font-semibold text-fg uppercase">Air defence encountered:</span>
							<span class="data">{f.airDefence.units}</span> unit{f.airDefence.units === 1 ? "" : "s"}
						</p>
					{/if}
					{#if f.buildings}
						<p class="font-mono text-[11px] text-fg-soft">
							<span class="font-semibold text-fg uppercase">Installations:</span>
							<span class="data">
								FORT {f.buildings.fortifications} · INFRA {f.buildings.infrastructure} · PWR {f.buildings.economy} · EDU {f
									.buildings.education} · MED {f.buildings.hospitals} · RADAR {f.buildings.radar ?? 0}
							</span>{f.buildings.underConstruction ? ` · ${f.buildings.underConstruction} under construction` : ""}
						</p>
					{/if}
					{#if f.battle}
						<a
							href="/battle/{f.battle.id}"
							class="flex min-h-10 flex-wrap items-center gap-x-2 gap-y-0.5 rounded-sm border border-line/30 bg-surface-2 px-3 py-2 text-xs hover:border-line/60"
						>
							<IconBattle class="size-4 text-[var(--color-stamp)]" />
							<span class="font-mono font-bold uppercase tracking-wide text-[var(--color-stamp)]">
								Battle · {f.battle.phase}
							</span>
							<span class="data text-fg-soft">
								{f.battle.attackerStateName}
								{f.battle.attacker.units} units / {f.battle.attacker.strength} str — {f.battle.defenderStateName}
								{f.battle.defender.units} units / {f.battle.defender.strength} str
							</span>
						</a>
					{/if}
				{/if}
			</div>
		</div>

		<!-- Footer: end of report -->
		<footer
			class="flex flex-wrap items-center justify-between gap-2 border-t border-line/30 pt-2 font-mono text-[10px] uppercase tracking-[0.18em] text-fg-muted"
		>
			<span>End of report · {reportNo(r.id)}</span>
			{#if !r.fresh}
				<span class="stamp" style="--stamp-tilt: -6deg">Superseded</span>
			{:else}
				<span class="stamp" style="--stamp-tilt: 2deg; --color-stamp: #2f6b46">Active</span>
			{/if}
		</footer>
	</div>
</article>

<style>
	.dossier-tab {
		display: inline-block;
		border: 1px solid color-mix(in oklab, var(--color-ink) 25%, transparent);
		border-bottom: 0;
		border-radius: 0.25rem 0.25rem 0 0;
		background: var(--color-paper);
		padding: 0.2rem 0.65rem;
		font-family: var(--font-mono);
		font-size: 10px;
		font-weight: 700;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: var(--color-ink);
	}
	.dossier-tab-alt {
		background: var(--color-paper-shade);
		color: color-mix(in oklab, var(--color-ink) 72%, var(--color-paper));
	}
	.dossier-sheet {
		background-image:
			repeating-linear-gradient(0deg, transparent 0 27px, rgb(0 0 0 / 0.025) 27px 28px),
			radial-gradient(120% 90% at 50% 0%, transparent 60%, rgb(0 0 0 / 0.07));
		box-shadow:
			0 1px 0 rgb(255 255 255 / 0.45) inset,
			0 18px 40px -20px rgb(0 0 0 / 0.85);
	}
	.uncertain {
		text-decoration: underline dashed;
		text-underline-offset: 3px;
		text-decoration-thickness: 1px;
	}
	.photo-print {
		transform: rotate(-1.2deg);
		transition: transform 220ms ease;
	}
	.photo-print:hover {
		transform: rotate(0deg) translateY(-1px);
	}
	@media (prefers-reduced-motion: reduce) {
		.photo-print {
			transform: none;
			transition: none;
		}
	}
</style>
