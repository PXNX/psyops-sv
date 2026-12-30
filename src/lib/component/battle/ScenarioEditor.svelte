<!-- src/lib/component/battle/ScenarioEditor.svelte -->
<!-- Scenario editor sidebar: objectives, the units placed in this scenario
     and the unit database grouped by nation, added to either side. -->
<script lang="ts">
	import { Button } from "#lib/component/ui/index.js";
	import FluentAdd20Filled from "~icons/fluent/add-20-filled";
	import FluentDelete20Regular from "~icons/fluent/delete-20-regular";
	import FluentDismiss20Regular from "~icons/fluent/dismiss-20-regular";
	import {
		CATALOG,
		NATIONS,
		catalogFor,
		unitTypeMeta,
		type BattleMapModel,
		type CatalogUnit,
		type ScenarioUnit,
		type Side
	} from "#lib/tactical/index.js";

	interface Props {
		model: BattleMapModel;
		scenarioUnits: ScenarioUnit[];
		attackerName: string;
		defenderName: string;
		onadd: (unit: CatalogUnit, side: Side) => void;
		onaddall: (nation: string, side: Side) => void;
		onremove: (key: string) => void;
		onclose: () => void;
	}

	let { model, scenarioUnits, attackerName, defenderName, onadd, onaddall, onremove, onclose }: Props = $props();

	let nation = $state<string>("Germany");
	let addSide = $state<Side>("defender");
	const roster = $derived(catalogFor(nation));
	const blue = $derived(scenarioUnits.filter((u) => u.side === "defender"));
	const red = $derived(scenarioUnits.filter((u) => u.side === "attacker"));
	const totalFormations = $derived(model.units.length);
</script>

<aside class="flex h-full min-h-0 flex-col divide-y divide-line/10 overflow-y-auto bg-surface-1 text-xs">
	<header class="flex items-center justify-between gap-2 p-3">
		<div>
			<h3 class="text-[10px] font-bold uppercase tracking-[0.16em] text-hostile-fg">Scenario editor</h3>
			<p class="text-[11px] text-fg-muted">Add formations to either side and test a plan.</p>
		</div>
		<button
			type="button"
			class="grid size-7 shrink-0 place-items-center rounded-sm border border-line/20 text-fg-muted transition hover:border-line/40 hover:text-fg"
			aria-label="Close scenario editor"
			onclick={onclose}
		>
			<FluentDismiss20Regular class="size-4" />
		</button>
	</header>

	<section class="space-y-2 p-3">
		<h4 class="text-[10px] font-bold uppercase tracking-[0.16em] text-hostile-fg">Objectives</h4>
		{#if totalFormations === 0}
			<p class="rounded-sm border border-line/10 bg-surface-0/55 px-2.5 py-2 text-[11px] text-fg-muted">
				No units in this scenario. Add some from the database below; with no units there are no objectives, so only
				casualties score.
			</p>
		{:else}
			<ul class="space-y-1">
				{#each model.objectives
					.filter((o) => o.kind === "city" || o.kind === "town" || o.kind === "airfield" || o.kind === "village")
					.slice(0, 5) as o (o.id)}
					<li class="flex items-center gap-2 rounded-sm border border-line/10 bg-surface-0/45 px-2 py-1">
						<span
							class="size-2 shrink-0 rounded-full {o.owner === 'attacker'
								? 'bg-red-400'
								: o.owner === 'defender'
									? 'bg-sky-400'
									: o.owner === 'contested'
										? 'bg-amber-400'
										: 'bg-slate-500'}"
						></span>
						<span class="min-w-0 flex-1 truncate text-fg-body">{o.name}</span>
						<span class="font-mono text-[9px] uppercase text-fg-muted">{o.owner}</span>
						<span class="w-8 text-right font-mono text-[10px] text-fg-soft">+{o.points}</span>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section class="space-y-2 p-3">
		<div class="flex items-center justify-between">
			<h4 class="text-[10px] font-bold uppercase tracking-[0.16em] text-hostile-fg">Units in this scenario</h4>
			<span class="font-mono text-[9px] text-fg-muted">{totalFormations} total</span>
		</div>
		{#each [{ side: "defender" as const, label: `Blue · ${defenderName}`, list: blue, tone: "text-sky-300", border: "border-sky-500/25" }, { side: "attacker" as const, label: `Red · ${attackerName}`, list: red, tone: "text-red-300", border: "border-red-500/25" }] as group (group.side)}
			<div class="rounded-sm border {group.border} bg-surface-0/40 p-2">
				<p class="flex items-center justify-between text-[10px] font-semibold {group.tone}">
					{group.label}
					<span class="font-mono text-fg-muted">{group.list.length}</span>
				</p>
				{#if group.list.length === 0}
					<p class="mt-1 text-[10px] text-fg-muted">None yet. Add some from the database below.</p>
				{:else}
					<ul class="mt-1 space-y-0.5">
						{#each group.list as u (u.key)}
							<li class="flex items-center gap-1.5 rounded-sm px-1 py-0.5 hover:bg-surface-2/60">
								<span class="min-w-0 flex-1 truncate text-[10px] text-fg-body">{u.name}</span>
								<span class="font-mono text-[9px] text-fg-muted">{unitTypeMeta(u.unitType).short}</span>
								<button
									type="button"
									class="grid size-5 place-items-center rounded-sm text-fg-faint transition hover:text-error-fg"
									aria-label="Remove {u.name}"
									onclick={() => onremove(u.key)}
								>
									<FluentDelete20Regular class="size-3.5" />
								</button>
							</li>
						{/each}
					</ul>
				{/if}
			</div>
		{/each}
	</section>

	<section class="flex min-h-0 flex-1 flex-col gap-2 p-3">
		<h4 class="text-[10px] font-bold uppercase tracking-[0.16em] text-hostile-fg">Unit database</h4>
		<div class="grid grid-cols-2 gap-2">
			<label class="space-y-1">
				<span class="block text-[9px] font-semibold uppercase tracking-wide text-fg-muted">Nation</span>
				<select
					bind:value={nation}
					class="w-full rounded-sm border border-line/20 bg-surface-0 px-2 py-1.5 text-[11px] text-fg outline-none focus:border-primary/60"
				>
					{#each NATIONS as n (n)}
						<option value={n}>{n}</option>
					{/each}
				</select>
			</label>
			<label class="space-y-1">
				<span class="block text-[9px] font-semibold uppercase tracking-wide text-fg-muted">Add to</span>
				<select
					bind:value={addSide}
					class="w-full rounded-sm border border-line/20 bg-surface-0 px-2 py-1.5 text-[11px] text-fg outline-none focus:border-primary/60"
				>
					<option value="defender">Blue · {defenderName}</option>
					<option value="attacker">Red · {attackerName}</option>
				</select>
			</label>
		</div>

		<ul class="min-h-24 flex-1 space-y-1 overflow-y-auto rounded-sm border border-line/10 bg-surface-0/45 p-1.5">
			{#each roster as unit (unit.id)}
				{@const meta = unitTypeMeta(unit.unitType)}
				<li class="flex items-center gap-2 rounded-sm border border-line/10 bg-surface-1/70 px-2 py-1.5">
					<div class="min-w-0 flex-1">
						<p class="truncate text-[11px] font-semibold text-fg">{unit.name}</p>
						<p class="font-mono text-[9px] text-fg-muted">{meta.label} · {unit.echelon} · {unit.points} pts</p>
					</div>
					<Button
						type="button"
						size="xs"
						variant="secondary"
						icon={FluentAdd20Filled}
						onclick={() => onadd(unit, addSide)}
					>
						Add
					</Button>
				</li>
			{/each}
		</ul>
		<div class="flex items-center justify-between gap-2">
			<span class="font-mono text-[9px] text-fg-muted">{CATALOG.length} formations · {NATIONS.length} nations</span>
			<Button
				type="button"
				size="xs"
				variant="soft-blue"
				icon={FluentAdd20Filled}
				onclick={() => onaddall(nation, addSide)}
			>
				Add all {nation}
			</Button>
		</div>
		<p class="text-[9px] text-fg-faint">
			Scenario units live only in this console; use Save JSON to keep them. Points are for scenario balance.
		</p>
	</section>
</aside>
