<!-- src/routes/(authenticated)/(dock)/training/FormationDesigner.svelte -->
<!-- Formation designer: pick a division/airgroup, read its aggregate stats,
     add or detach units, set its commander, duplicate it, and save/apply
     templates (named compositions) from the reserve. -->
<script lang="ts">
	import { enhance } from "$app/forms";
	import {
		AIRCRAFT_IDS,
		DOMAINS,
		DOMAIN_UNITS,
		FORMATION,
		commanderModifiers,
		compositionOf,
		compositionTotal,
		missingFromTemplate,
		type MilitaryUnitTemplate
	} from "#lib/config/index.js";
	import CommanderRankBadge from "#lib/component/CommanderRankBadge.svelte";
	import { Badge, Button, IconButton, SearchSelect } from "#lib/component/ui/index.js";
	import { confirmSubmit } from "#lib/ui/confirm-submit.js";
	import FluentAdd20Filled from "~icons/fluent/add-20-filled";
	import FluentArrowSync20Regular from "~icons/fluent/arrow-sync-20-regular";
	import FluentCopy20Regular from "~icons/fluent/copy-20-regular";
	import FluentDelete20Regular from "~icons/fluent/delete-20-regular";
	import FluentDismiss12Filled from "~icons/fluent/dismiss-12-filled";
	import FluentSave20Regular from "~icons/fluent/save-20-regular";
	import ForceSymbol from "./ForceSymbol.svelte";
	import { act, formationStatsFor, unitLabel } from "./forces";

	type Group = {
		id: number;
		name: string;
		kind: string;
		commanderId: number | null;
		supportsGroupId?: number | null;
		airSectorId?: string | null;
	};
	type Unit = {
		id: number;
		name: string;
		unitType: string;
		groupId: number | null;
		health: number;
		organization: number;
		supplyLevel: number;
		fuel: number;
		isTraining: boolean;
	};
	type Officer = {
		id: number;
		name: string;
		alive: boolean;
		experience: number;
		health: number;
		traitIds: string[];
	};
	type Template = { id: number; name: string; kind: string; composition: Record<string, number> };

	interface Props {
		kind: "division" | "airgroup";
		groups: Group[];
		/** Every formation of the state, both kinds (air support links). */
		allGroups: Group[];
		units: Unit[];
		templates: Record<string, MilitaryUnitTemplate>;
		officers: Officer[];
		savedTemplates: Template[];
		/** Whether the viewer may command the state's forces. */
		canCommand?: boolean;
	}
	let { kind, groups, allGroups, units, templates, officers, savedTemplates, canCommand = true }: Props = $props();

	let busy = $state(false);
	let selectedValue = $state("");
	let addValue = $state("");
	let templateName = $state("");
	let root = $state<HTMLElement>();

	const noun = $derived(kind === "division" ? "division" : "airgroup");
	const group = $derived(groups.find((g) => String(g.id) === selectedValue) ?? groups[0] ?? null);
	$effect(() => {
		if (group && String(group.id) !== selectedValue) selectedValue = String(group.id);
	});

	const groupItems = $derived(groups.map((g) => ({ id: g.id, name: g.name })));
	const members = $derived(group ? units.filter((u) => u.groupId === group.id) : []);
	const composition = $derived(compositionOf(members));
	const stats = $derived(group ? formationStatsFor(group, allGroups, units, officers, templates) : null);
	const commander = $derived(
		group?.commanderId != null ? (officers.find((o) => o.id === group.commanderId) ?? null) : null
	);
	const commanderMods = $derived(
		commander ? commanderModifiers(commander.traitIds, commander.experience, commander.health, commander.alive) : null
	);
	const alive = $derived(officers.filter((o) => o.alive));

	const allowed = $derived(kind === "airgroup" ? AIRCRAFT_IDS : DOMAIN_UNITS.land);
	const reserve = $derived(
		units.filter(
			(u) => u.groupId == null && !u.isTraining && u.health > 0 && (allowed as readonly string[]).includes(u.unitType)
		)
	);
	const reserveItems = $derived(reserve.map((u) => ({ id: u.id, name: u.name, hint: unitLabel(u.unitType) })));
	const templatesForKind = $derived(savedTemplates.filter((t) => t.kind === kind));

	const tiles = $derived(
		stats
			? [
					{
						label: "Attack",
						value: stats.totalAttack,
						hint: commanderMods ? `×${commanderMods.attack.toFixed(2)} commander` : "no commander"
					},
					{
						label: "Defence",
						value: stats.totalDefence,
						hint: commanderMods ? `×${commanderMods.defense.toFixed(2)} commander` : "no commander"
					},
					{ label: "Width", value: stats.combatWidth, hint: "combat width" },
					{ label: "Org", value: `${stats.averageOrganization}%`, hint: `avg · max ${stats.maxOrganization}%` },
					{ label: "Strength", value: `${stats.averageStrength}%`, hint: "average" },
					{ label: "Supply", value: stats.supplyUse, hint: "per day" },
					{ label: "Fuel", value: `${stats.averageFuel}%`, hint: "average" },
					{
						label: "Air support",
						value: `×${stats.airSupport.toFixed(2)}`,
						hint: kind === "division" ? "from attached wings" : "divisions only"
					}
				]
			: []
	);

	function summary(template: Record<string, number>): string {
		const parts = Object.entries(template)
			.sort((a, b) => b[1] - a[1])
			.map(([unitType, count]) => `${count}× ${unitLabel(unitType)}`);
		return parts.length ? parts.join(" · ") : "empty";
	}
</script>

<div bind:this={root} class="space-y-4">
	{#if !groups.length}
		<p class="rounded-sm border border-dashed border-line/25 px-4 py-5 text-center text-sm text-fg-muted">
			No {noun}s yet. Form one from the roster first, then design it here.
		</p>
	{:else}
		<div class="flex flex-wrap items-end gap-2">
			<div class="min-w-48 flex-1">
				<label
					for="designer-formation"
					class="mb-1 block text-[10px] font-semibold tracking-[0.14em] text-fg-faint uppercase"
				>
					Formation
				</label>
				<SearchSelect
					items={groupItems}
					bind:value={selectedValue}
					placeholder="Pick a {noun}…"
					searchPlaceholder="Search {noun}s…"
					id="designer-formation"
				/>
			</div>
			{#if group}
				<Badge tone="neutral" size="xs">{members.length} units</Badge>
				{#if compositionTotal(composition) > 0}
					<Badge tone="blue" size="xs">{summary(composition)}</Badge>
				{/if}
			{/if}
		</div>

		{#if group && stats}
			<!-- Aggregate stats -->
			<div class="grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-line/15 bg-line/12 sm:grid-cols-4">
				{#each tiles as tile (tile.label)}
					<div class="bg-surface-4 px-3 py-2">
						<p class="text-[10px] font-semibold tracking-[0.12em] text-fg-faint uppercase">{tile.label}</p>
						<p class="data text-lg leading-tight font-semibold text-fg">{tile.value}</p>
						<p class="truncate text-[10px] text-fg-muted" title={tile.hint}>{tile.hint}</p>
					</div>
				{/each}
			</div>

			<div class="flex flex-wrap items-center gap-1.5">
				{#each stats.domains as domain (domain)}
					<Badge tone="neutral" size="xs">{DOMAINS[domain].label}</Badge>
				{/each}
				{#if !stats.domains.length}<span class="text-[11px] text-fg-faint">No units yet.</span>{/if}
				<span class="ml-auto text-[10px] text-fg-faint">up to {FORMATION.MAX_UNITS} units · template cap</span>
			</div>

			<div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_17rem]">
				<!-- Composition: members + add from reserve -->
				<div class="min-w-0 space-y-2">
					<h4 class="text-xs font-semibold tracking-[0.1em] text-fg-soft uppercase">Composition</h4>
					{#if members.length}
						<ul class="divide-y divide-line/12 rounded-sm border border-line/15">
							{#each members as unit (unit.id)}
								<li class="flex items-center gap-2 px-2.5 py-1.5">
									<ForceSymbol unitType={unit.unitType} size={18} title={unitLabel(unit.unitType)} />
									<span class="min-w-0 truncate text-[13px] text-fg-body">{unit.name}</span>
									<span class="hidden truncate text-[11px] text-fg-faint sm:inline">{unitLabel(unit.unitType)}</span>
									<span
										class="data ml-auto text-[11px] {unit.health < 50 ? 'text-warning' : 'text-fg-muted'}"
										title="Strength"
									>
										{unit.health}%
									</span>
									<form method="POST" action="?/setUnitGroup" use:enhance={act({ busy: (v) => (busy = v) })}>
										<input type="hidden" name="unitIds" value={unit.id} />
										<input type="hidden" name="groupId" value="" />
										<button
											type="submit"
											class="tap-target grid size-7 place-items-center rounded-sm text-fg-faint transition-colors hover:bg-error/10 hover:text-error disabled:pointer-events-none disabled:opacity-40"
											title="Detach {unit.name}"
											aria-label="Detach {unit.name}"
											disabled={busy}
										>
											<FluentDismiss12Filled class="size-3" />
										</button>
									</form>
								</li>
							{/each}
						</ul>
					{:else}
						<p class="rounded-sm border border-dashed border-line/20 px-3 py-3 text-xs text-fg-faint">
							Empty formation. Add units from the reserve below, or apply a template.
						</p>
					{/if}

					<form
						method="POST"
						action="?/setUnitGroup"
						use:enhance={act({ busy: (v) => (busy = v), after: () => (addValue = "") })}
						class="flex flex-wrap items-end gap-2"
					>
						<input type="hidden" name="groupId" value={group.id} />
						<div class="min-w-40 flex-1">
							<SearchSelect
								name="unitIds"
								items={reserveItems}
								bind:value={addValue}
								placeholder={reserve.length ? "Add from reserve…" : "Reserve is empty"}
								searchPlaceholder="Search units…"
								empty="No ready reserve units of this kind."
								disabled={!reserve.length || busy}
								id="designer-reserve"
							/>
						</div>
						<Button
							type="submit"
							size="xs"
							variant="soft-emerald"
							icon={FluentAdd20Filled}
							disabled={busy || !addValue}
						>
							Add
						</Button>
					</form>
				</div>

				<!-- Commander / duplicate / templates -->
				<aside class="space-y-4">
					<div class="space-y-1.5">
						<h4 class="text-xs font-semibold tracking-[0.1em] text-fg-soft uppercase">Commander</h4>
						<form method="POST" action="?/assignCommander" use:enhance={act({ busy: (v) => (busy = v) })}>
							<input type="hidden" name="kind" value={kind} />
							<input type="hidden" name="id" value={group.id} />
							<select
								name="commanderId"
								aria-label="Commander of {group.name}"
								class="field-control min-h-10 w-full rounded-sm px-2 py-1.5 text-xs sm:min-h-0"
								onchange={(e) => e.currentTarget.form?.requestSubmit()}
								disabled={busy}
							>
								<option value="">No commander</option>
								{#each alive as officer (officer.id)}
									<option value={officer.id} selected={officer.id === group.commanderId}>{officer.name}</option>
								{/each}
							</select>
						</form>
						{#if commander}
							<p class="flex flex-wrap items-center gap-1 text-[11px] text-fg-muted">
								{commander.name}
								<CommanderRankBadge experience={commander.experience} size="xs" />
								· ATK ×{commanderMods?.attack.toFixed(2)} · DEF ×{commanderMods?.defense.toFixed(2)}
							</p>
						{/if}
					</div>

					<form
						method="POST"
						action="?/duplicateUnitGroup"
						use:enhance={act({ busy: (v) => (busy = v), glow: () => root })}
					>
						<input type="hidden" name="groupId" value={group.id} />
						<Button type="submit" size="xs" variant="secondary" icon={FluentCopy20Regular} disabled={busy}>
							Duplicate formation
						</Button>
					</form>

					<div class="space-y-2 border-t border-line/15 pt-3">
						<h4 class="text-xs font-semibold tracking-[0.1em] text-fg-soft uppercase">Templates</h4>
						<form
							method="POST"
							action="?/saveFormationTemplate"
							use:enhance={act({ busy: (v) => (busy = v), after: () => (templateName = "") })}
							class="flex flex-wrap items-center gap-2"
						>
							<input type="hidden" name="kind" value={kind} />
							<input type="hidden" name="composition" value={JSON.stringify(composition)} />
							<input
								name="name"
								required
								maxlength="100"
								bind:value={templateName}
								placeholder="Template name"
								aria-label="Template name"
								class="field-control min-h-10 min-w-32 flex-1 rounded-sm px-2 py-1.5 text-xs sm:min-h-0"
							/>
							<Button
								type="submit"
								size="xs"
								variant="soft-blue"
								icon={FluentSave20Regular}
								disabled={busy || !members.length || !canCommand}
							>
								Save
							</Button>
						</form>

						{#if templatesForKind.length}
							<ul class="space-y-1.5">
								{#each templatesForKind as template (template.id)}
									{const missing = $derived(missingFromTemplate(template.composition, members))}
									{const missingCount = $derived(Object.values(missing).reduce((sum, n) => sum + n, 0))}
									<li class="rounded-sm border border-line/15 bg-surface-3/60 px-2.5 py-2">
										<div class="flex items-start gap-2">
											<div class="min-w-0 flex-1">
												<p class="truncate text-[13px] font-medium text-fg">{template.name}</p>
												<p class="truncate text-[11px] text-fg-muted">{summary(template.composition)}</p>
											</div>
											{#if missingCount}<Badge tone="amber" size="xs">−{missingCount}</Badge>
											{:else}<Badge tone="green" size="xs">ready</Badge>{/if}
										</div>
										<div class="mt-1.5 flex flex-wrap items-center gap-1">
											<form
												method="POST"
												action="?/applyFormationTemplate"
												use:enhance={act({ busy: (v) => (busy = v) })}
											>
												<input type="hidden" name="templateId" value={template.id} />
												<input type="hidden" name="groupId" value={group.id} />
												<input type="hidden" name="mode" value="fill" />
												<Button type="submit" size="xs" variant="soft-emerald" disabled={busy || !canCommand}>
													Fill gaps
												</Button>
											</form>
											<form
												method="POST"
												action="?/applyFormationTemplate"
												use:confirmSubmit={{
													title: `Apply ${template.name}?`,
													body: "Units outside the template (or beyond its counts) are detached from the formation. They stay in the reserve.",
													confirmLabel: "Apply",
													danger: true
												}}
												use:enhance={act({ busy: (v) => (busy = v) })}
											>
												<input type="hidden" name="templateId" value={template.id} />
												<input type="hidden" name="groupId" value={group.id} />
												<input type="hidden" name="mode" value="replace" />
												<Button
													type="submit"
													size="xs"
													variant="secondary"
													icon={FluentArrowSync20Regular}
													disabled={busy || !canCommand}
												>
													Apply
												</Button>
											</form>
											<form
												method="POST"
												action="?/deleteFormationTemplate"
												use:confirmSubmit={{
													title: `Delete ${template.name}?`,
													body: "The saved composition is removed. Formations are untouched.",
													confirmLabel: "Delete",
													danger: true
												}}
												use:enhance={act({ busy: (v) => (busy = v) })}
												class="ml-auto"
											>
												<input type="hidden" name="templateId" value={template.id} />
												<IconButton
													type="submit"
													icon={FluentDelete20Regular}
													label="Delete {template.name}"
													variant="ghost"
													size="xs"
													shape="square"
													class="text-fg-faint hover:bg-error/10 hover:text-error"
													disabled={busy || !canCommand}
												/>
											</form>
										</div>
									</li>
								{/each}
							</ul>
						{:else}
							<p class="text-[11px] text-fg-faint">
								No saved templates yet. Compose the formation, then save it above.
							</p>
						{/if}
						{#if !canCommand}
							<p class="text-[11px] text-warning">
								Only the state's president or defence minister can save or apply templates.
							</p>
						{/if}
					</div>
				</aside>
			</div>
		{/if}
	{/if}
</div>
