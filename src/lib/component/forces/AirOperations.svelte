<!-- The aviation console: task ready squadrons with air missions. Shared by
     the Aviation tab of the Forces page and the (redirected) fleet console. -->
<script lang="ts">
	import HoldButton from "#lib/component/ui/HoldButton.svelte";
	import { untrack } from "svelte";
	import { enhance, type SubmitFunction } from "$app/forms";
	import {
		AIRCRAFT,
		AIR_MISSIONS,
		AIR_MISSION_IDS,
		airReach,
		airspaceSectorHexes,
		airspaceSectorIds,
		hexDistance,
		type Hex
	} from "#lib/config/index.js";
	import { Button, Badge, SearchSelect } from "#lib/component/ui/index.js";
	import { getRegionName } from "#lib/utils/formatting.js";
	import { toastResult } from "#lib/ui/toast.svelte.js";

	type Unit = { id: number; unitType: string; regionId: number; fuel: number; experience: number };
	type Region = { id: number; stateId: number | null; label: string; hex: Hex };
	type Mission = { kind: string; status: string; completesAt: string | null };
	type Airbase = { regionId: number; hex: Hex };
	/** An airgroup or division with its current deployment. */
	type Group = { id: number; name: string; airSectorId?: string | null; supportsGroupId?: number | null };

	interface Props {
		airSupport: { units: Unit[]; byType: Record<string, number>; roles?: Record<string, number> };
		airMissions: Mission[];
		regionList: Region[];
		airbases: Airbase[];
		myStateId: number | null;
		canCommand: boolean;
		/** Airgroups (wings) that can be stationed in a sector or support a division. */
		airGroups?: Group[];
		/** Divisions a wing can fly support for. */
		divisions?: Group[];
	}

	let {
		airSupport,
		airMissions,
		regionList,
		airbases,
		myStateId,
		canCommand,
		airGroups = [],
		divisions = []
	}: Props = $props();

	let airUnitId = $state<number | undefined>(untrack(() => airSupport.units[0]?.id));
	let airMissionKind = $state<(typeof AIR_MISSION_IDS)[number]>("strategic_bombing");
	let airTargetRegion = $state<string | undefined>(undefined);
	let rebaseTo = $state<string | undefined>(undefined);
	let hexQ = $state(0);
	let hexR = $state(0);

	// Wing deployment: one target at a time, sector or division.
	let deployMode = $state<"sector" | "division">("sector");
	let deployWing = $state<string | undefined>(undefined);
	let deploySector = $state<string | undefined>(undefined);
	let deployDivision = $state<string | undefined>(undefined);
	// The pickers follow the data: after a reload, drop selections that no
	// longer exist and fall back to the first available option.
	$effect(() => {
		if (airSupport.units.some((u) => u.id === airUnitId)) return;
		airUnitId = airSupport.units[0]?.id;
	});
	$effect(() => {
		if (airGroups.some((g) => String(g.id) === deployWing)) return;
		deployWing = airGroups[0] ? String(airGroups[0].id) : undefined;
	});
	const sectorItems = airspaceSectorIds().map((id) => ({
		id,
		name: id,
		hint: `${airspaceSectorHexes(id).length} hexes`
	}));
	const divisionItems = $derived(divisions.map((d) => ({ id: d.id, name: d.name })));
	const divisionName = (id: number | null | undefined) => divisions.find((d) => d.id === id)?.name ?? `#${id}`;
	const wingAssignment = (wing: Group) =>
		wing.airSectorId ? `sector ${wing.airSectorId}` : wing.supportsGroupId ? divisionName(wing.supportsGroupId) : null;

	const unit = $derived(airSupport.units.find((u) => u.id === airUnitId));
	const spec = $derived(unit ? AIRCRAFT[unit.unitType as keyof typeof AIRCRAFT] : undefined);
	const base = $derived(unit ? airbases.find((b) => b.regionId === unit.regionId) : undefined);
	const mission = $derived(AIR_MISSIONS[airMissionKind]);

	/** Regions the chosen mission may target, each tagged with its distance from the base. */
	const targetItems = $derived(
		regionList
			.filter((r) => mission.target !== "friendly_region" || r.stateId === myStateId)
			.map((r) => {
				const d = base ? hexDistance(base.hex, r.hex) : null;
				const inRange = d !== null && spec ? d <= spec.rangeHexes : false;
				return {
					id: r.id,
					name: getRegionName(r.id),
					hint: d === null ? null : `${d} hexes${inRange ? "" : " · out of range"}`,
					d: d ?? Infinity
				};
			})
			.sort((a, b) => a.d - b.d)
	);
	const targetHex = $derived.by((): Hex | null => {
		if (mission.target === "hex") return { q: hexQ, r: hexR };
		return regionList.find((r) => r.id === Number(airTargetRegion))?.hex ?? null;
	});
	const verdict = $derived(unit && targetHex ? airReach(unit.unitType, base?.hex ?? null, targetHex) : null);

	const airbaseItems = $derived(
		airbases
			.filter((b) => b.regionId !== unit?.regionId)
			.map((b) => ({
				id: b.regionId,
				name: getRegionName(b.regionId),
				hint: base ? `${hexDistance(base.hex, b.hex)} hexes` : null
			}))
	);

	const enhanceForm: SubmitFunction =
		() =>
		async ({ result, update }) => {
			await update();
			toastResult(result);
		};

	// Clock for the sortie log's ETA.
	let now = $state(Date.now());
	$effect(() => {
		const t = setInterval(() => (now = Date.now()), 30_000);
		return () => clearInterval(t);
	});
	const eta = (m: Mission) => {
		if (!m.completesAt) return m.status === "completed" ? "landed" : "—";
		const ms = new Date(m.completesAt).getTime() - now;
		if (ms <= 0) return m.status === "cancelled" ? "aborted" : "landed";
		const h = Math.floor(ms / 3_600_000);
		const min = Math.ceil((ms % 3_600_000) / 60_000);
		return h ? `ETA ${h}h ${min}m` : `ETA ${min}m`;
	};
	const statusLamp = (status: string) =>
		status === "in_progress"
			? "bg-primary motion-safe:animate-pulse"
			: status === "cancelled"
				? "bg-hostile"
				: "bg-positive";
</script>

{#if airbases.length === 0}
	<p class="mt-1 text-xs text-warning">
		Your state has no airbase. Squadrons are stationed at and fly only from airbases; parliament has to enact one as a
		construction law.
	</p>
{/if}
{#if airSupport.units.length === 0}
	<p class="mt-1 text-xs text-fg-muted">No aircraft trained yet. Enlist a squadron in the Aviation tab.</p>
{:else}
	<div class="mt-1 flex flex-wrap gap-1">
		{#each Object.entries(airSupport.byType) as [type, count]}
			<Badge tone="blue">{AIRCRAFT[type as keyof typeof AIRCRAFT]?.short ?? type} ×{count}</Badge>
		{/each}
	</div>
	{#if canCommand}
		<form
			method="POST"
			action="?/launchAirMission"
			use:enhance={enhanceForm}
			data-tutorial="air-ops"
			class="mt-3 space-y-2"
			onfocusin={() => window.dispatchEvent(new CustomEvent("psyops:tutorial", { detail: "air-panel-open" }))}
		>
			<!-- Squadron -->
			<label class="block">
				<span class="mb-1 block text-[10px] font-semibold tracking-[0.14em] text-fg-faint uppercase">Squadron</span>
				<select name="unitId" bind:value={airUnitId} class="field-control w-full rounded-sm px-2 py-1 text-xs">
					{#each airSupport.units as unit}
						{const craft = $derived(AIRCRAFT[unit.unitType as keyof typeof AIRCRAFT])}
						{const canFly = $derived(craft?.roles.includes(AIR_MISSIONS[airMissionKind].role) ?? false)}
						<option value={unit.id} disabled={!canFly}>
							{craft?.label ?? unit.unitType} · {getRegionName(unit.regionId)} · {unit.fuel} fuel · {unit.experience}
							exp{canFly ? "" : " · cannot fly this mission"}
						</option>
					{/each}
				</select>
			</label>

			<!-- Sortie-type board -->
			<fieldset
				class="min-w-0"
				data-tutorial="air-kind"
				onchange={() => window.dispatchEvent(new CustomEvent("psyops:tutorial", { detail: "air-kind-changed" }))}
			>
				<legend class="mb-1 text-[10px] font-semibold tracking-[0.14em] text-fg-faint uppercase">Sortie type</legend>
				<div class="grid grid-cols-2 gap-1 sm:grid-cols-3">
					{#each AIR_MISSION_IDS as kind (kind)}
						<label
							class="flex cursor-pointer flex-col gap-0.5 rounded-sm border px-2 py-1.5 transition-colors {airMissionKind ===
							kind
								? 'border-primary/60 bg-primary/12 text-primary-fg'
								: 'border-line/20 bg-surface-1/40 text-fg-muted hover:border-line/40 hover:text-fg'}"
						>
							<input
								type="radio"
								name="kind"
								value={kind}
								checked={airMissionKind === kind}
								onchange={() => (airMissionKind = kind)}
								class="sr-only"
							/>
							<span class="truncate text-[11px] font-medium leading-tight">{AIR_MISSIONS[kind].label}</span>
							<span class="data text-[9px] text-fg-faint">
								{AIR_MISSIONS[kind].durationHours}h · {AIR_MISSIONS[kind].fuelCost} fuel
							</span>
						</label>
					{/each}
				</div>
			</fieldset>

			<!-- Target with range readout -->
			<div class="panel-muted space-y-1.5 rounded-sm p-2.5">
				<div class="flex items-baseline justify-between gap-2 text-[10px] tracking-[0.14em] text-fg-faint uppercase">
					<span>Target</span>
					<span class="data tracking-normal normal-case text-fg-muted">
						{verdict?.distance != null ? `${verdict.distance} / ${spec?.rangeHexes ?? "?"} hex` : "no fix"}
					</span>
				</div>
				{#if mission.target !== "hex"}
					<SearchSelect
						name="targetRegionId"
						items={targetItems}
						bind:value={airTargetRegion}
						showId
						placeholder="Target region…"
						searchPlaceholder="Search regions…"
						empty="No regions found."
					/>
				{:else}
					<div class="flex flex-wrap items-center gap-2 text-xs">
						<label class="flex items-center gap-1 text-fg-muted">
							Q
							<input
								type="number"
								name="q"
								bind:value={hexQ}
								class="field-control w-16 rounded-sm px-1.5 py-1 text-xs"
							/>
						</label>
						<label class="flex items-center gap-1 text-fg-muted">
							R
							<input
								type="number"
								name="r"
								bind:value={hexR}
								class="field-control w-16 rounded-sm px-1.5 py-1 text-xs"
							/>
						</label>
					</div>
				{/if}
				<progress
					class="progress-fill progress-glide block h-1 w-full overflow-hidden rounded-full bg-surface-0 ring-1 ring-line/10 {verdict &&
					!verdict.ok
						? 'progress-fill-hostile'
						: 'progress-fill-calm'}"
					value={Math.min(verdict?.distance ?? 0, spec?.rangeHexes ?? 1)}
					max={spec?.rangeHexes ?? 1}
					aria-label="Target range"
				></progress>
				{#if unit && spec}
					<p class="text-[10px] text-fg-muted" data-testid="air-range">
						{#if base}
							Based at {getRegionName(base.regionId)} · reaches {spec.rangeHexes} hexes{#if verdict?.distance != null}
								· target {verdict.distance} hexes away{/if}
						{:else}
							Not stationed at an airbase · reaches {spec.rangeHexes} hexes once based
						{/if}
					</p>
				{/if}
				{#if verdict && !verdict.ok}
					<p class="text-[11px] text-error" role="status">{verdict.reason}</p>
				{/if}
			</div>

			<div class="flex flex-wrap items-center justify-between gap-2">
				<p class="min-w-0 flex-1 text-[11px] text-fg-muted">
					{mission.blurb} · {mission.fuelCost} fuel · ~{mission.durationHours}h
				</p>
				<HoldButton size="sm" disabled={!verdict?.ok}>Launch mission</HoldButton>
			</div>
		</form>
		{#if unit}
			<form
				method="POST"
				action="?/rebaseSquadron"
				use:enhance={enhanceForm}
				class="mt-3 space-y-2 border-t border-line/15 pt-2"
			>
				<input type="hidden" name="unitId" value={unit.id} />
				<p class="text-[11px] text-fg-muted">
					Rebase this squadron{#if spec && base}: ferries up to {spec.rangeHexes * 2} hexes per hop{/if}.
				</p>
				<div class="flex items-center gap-2">
					<div class="min-w-0 flex-1">
						<SearchSelect
							name="regionId"
							items={airbaseItems}
							bind:value={rebaseTo}
							showId
							placeholder="Airbase…"
							searchPlaceholder="Search airbases…"
							empty="No other airbase."
						/>
					</div>
					<Button type="submit" size="sm" variant="secondary" disabled={!rebaseTo}>Rebase</Button>
				</div>
			</form>
		{/if}
	{/if}
{/if}
{#if airMissions.length}
	<div class="mt-3 border-t border-line/15 pt-2">
		<p class="text-[10px] font-semibold tracking-[0.14em] text-fg-faint uppercase">Sortie log</p>
		<ul class="mt-1 space-y-0.5 text-[11px]">
			{#each airMissions as mission}
				<li
					class="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-line/10 py-1 last:border-0"
				>
					<span class="size-1.5 rounded-full {statusLamp(mission.status)}" aria-hidden="true"></span>
					<span class="min-w-0">
						<span class="block truncate text-fg-soft">
							{AIR_MISSIONS[mission.kind as keyof typeof AIR_MISSIONS]?.label ?? mission.kind}
						</span>
						<span class="block text-[9px] tracking-wide text-fg-faint uppercase"
							>{mission.status.replace(/_/g, " ")}</span
						>
					</span>
					<span class="data shrink-0 text-[10px] text-fg-muted">{eta(mission)}</span>
				</li>
			{/each}
		</ul>
	</div>
{/if}

{#if canCommand}
	<div class="mt-3 space-y-2 border-t border-line/15 pt-2">
		<h3 class="text-xs font-semibold text-heading">Wing deployment</h3>
		<p class="text-[11px] text-fg-muted">
			A wing flies in one place at a time: one airspace sector <em>or</em> one division.
		</p>
		{#if airGroups.length}
			<ul class="space-y-1">
				{#each airGroups as wing (wing.id)}
					{const where = $derived(wingAssignment(wing))}
					<li class="flex items-center justify-between gap-2 text-[11px]">
						<span class="min-w-0 flex-1 truncate text-fg-soft">{wing.name}</span>
						{#if wing.airSectorId}
							<Badge tone="blue" size="xs">{wing.airSectorId}</Badge>
							<form method="POST" action="?/assignAirSector" use:enhance={enhanceForm}>
								<input type="hidden" name="wingId" value={wing.id} />
								<input type="hidden" name="sectorId" value="" />
								<button
									type="submit"
									class="text-fg-muted hover:text-error"
									title="Release {wing.name} from its sector"
								>
									Release
								</button>
							</form>
						{:else if wing.supportsGroupId}
							<Badge tone="green" size="xs">{divisionName(wing.supportsGroupId)}</Badge>
							<form method="POST" action="?/assignAirSupport" use:enhance={enhanceForm}>
								<input type="hidden" name="wingId" value={wing.id} />
								<input type="hidden" name="divisionId" value="" />
								<button
									type="submit"
									class="text-fg-muted hover:text-error"
									title="Release {wing.name} from its division"
								>
									Release
								</button>
							</form>
						{:else}
							<span class="text-fg-faint">unassigned</span>
						{/if}
						{#if where}<span class="sr-only">assigned to {where}</span>{/if}
					</li>
				{/each}
			</ul>

			<div class="flex rounded-sm border border-line/20 p-0.5 text-[11px]" role="group" aria-label="Deployment target">
				<button
					type="button"
					class="flex-1 rounded-sm px-1.5 py-0.5 {deployMode === 'sector'
						? 'bg-primary/18 text-primary-fg'
						: 'text-fg-muted hover:text-fg'}"
					aria-pressed={deployMode === "sector"}
					onclick={() => (deployMode = "sector")}
				>
					Air sector
				</button>
				<button
					type="button"
					class="flex-1 rounded-sm px-1.5 py-0.5 {deployMode === 'division'
						? 'bg-primary/18 text-primary-fg'
						: 'text-fg-muted hover:text-fg'}"
					aria-pressed={deployMode === "division"}
					onclick={() => (deployMode = "division")}
				>
					Division
				</button>
			</div>

			{#if deployMode === "sector"}
				<form method="POST" action="?/assignAirSector" use:enhance={enhanceForm} class="space-y-1.5">
					<select name="wingId" bind:value={deployWing} class="field-control w-full rounded-sm px-2 py-1 text-xs">
						{#each airGroups as wing (wing.id)}
							<option value={wing.id}>{wing.name}</option>
						{/each}
					</select>
					<SearchSelect
						name="sectorId"
						items={sectorItems}
						bind:value={deploySector}
						placeholder="Airspace sector…"
						searchPlaceholder="Search LR-A1 … LR-H16…"
						empty="No sector matches."
					/>
					<Button type="submit" size="sm" variant="secondary" disabled={!deployWing || !deploySector}>
						Station in sector
					</Button>
				</form>
			{:else if divisionItems.length}
				<form method="POST" action="?/assignAirSupport" use:enhance={enhanceForm} class="space-y-1.5">
					<select name="wingId" bind:value={deployWing} class="field-control w-full rounded-sm px-2 py-1 text-xs">
						{#each airGroups as wing (wing.id)}
							<option value={wing.id}>{wing.name}</option>
						{/each}
					</select>
					<SearchSelect
						name="divisionId"
						items={divisionItems}
						bind:value={deployDivision}
						placeholder="Division…"
						searchPlaceholder="Search divisions…"
						empty="No division matches."
					/>
					<Button type="submit" size="sm" variant="secondary" disabled={!deployWing || !deployDivision}>
						Assign to division
					</Button>
				</form>
			{:else}
				<p class="text-[11px] text-fg-muted">No division formed yet.</p>
			{/if}
		{:else}
			<p class="text-[11px] text-fg-muted">No airgroup formed yet. Group squadrons below to create a wing.</p>
		{/if}
	</div>
{/if}
