<!-- src/routes/(authenticated)/(dock)/ops/OpsLedger.svelte -->
<!-- The operations ledger as a station log: fixed mono columns (record, DTG,
     operation, verdict) with a stamped verdict per entry, and a visibility
     note when the other side noticed something. Shows the latest entries and
     expands on demand. -->
<script lang="ts">
	import { COVERT_OPS } from "#lib/config/index.js";
	import { dtg } from "#lib/utils/military.js";
	import { OP_ICON } from "./opIcons.js";
	import VerdictStamp from "./VerdictStamp.svelte";
	import type { PageData } from "./$types";

	type Row = PageData["ledger"][number];
	const { rows }: { rows: Row[] } = $props();

	const LIMIT = 8;
	let expanded = $state(false);
	const shown = $derived(expanded ? rows : rows.slice(0, LIMIT));

	const recNo = (o: Row) => `${o.ours ? "OUR" : "ENY"}-${String(o.id).padStart(4, "0")}`;
	const verdict = (o: Row) =>
		o.ours
			? o.succeeded
				? { label: "Success", tone: "positive" as const }
				: { label: "Failed", tone: "neutral" as const }
			: o.succeeded
				? { label: "Struck", tone: "hostile" as const }
				: { label: "Thwarted", tone: "positive" as const };
	const visibility = (o: Row) =>
		o.ours
			? o.self
				? null
				: o.attributed
					? { label: "Traced", tone: "text-hostile-fg" }
					: o.detected
						? { label: "Noticed", tone: "text-warning" }
						: { label: "Unseen", tone: "text-fg-faint" }
			: o.attributed
				? { label: "Attributed", tone: "text-hostile-fg" }
				: null;

	const COLS = "grid grid-cols-[4.5rem_minmax(0,1fr)_auto] gap-x-3 sm:grid-cols-[5rem_4.5rem_minmax(0,1fr)_auto]";
</script>

{#if rows.length}
	<div class="overflow-x-auto">
		<ol class="min-w-0">
			<li
				class="{COLS} border-b border-line/15 px-1 pb-1 font-mono text-[8px] tracking-[0.16em] text-fg-faint uppercase"
				aria-hidden="true"
			>
				<span>Record</span>
				<span class="hidden sm:block">DTG</span>
				<span>Operation</span>
				<span class="text-right">Verdict</span>
			</li>
			{#each shown as o, i (`${o.ours}-${o.id}`)}
				{const Icon = $derived(OP_ICON[o.kind])}
				{const v = $derived(verdict(o))}
				{const vis = $derived(visibility(o))}
				<li class="{COLS} items-center border-b border-line/10 py-1.5 last:border-0">
					<span class="data flex items-center gap-1 text-[10px] {o.ours ? 'text-fg-soft' : 'text-hostile-fg'}">
						<Icon class="size-3 shrink-0" />
						{recNo(o)}
					</span>
					<span class="data hidden text-[10px] text-fg-faint sm:block">{dtg(o.launchedAt)}</span>
					<span class="min-w-0">
						<span class="flex min-w-0 flex-wrap items-baseline gap-x-2">
							<span class="truncate text-xs text-fg">{COVERT_OPS[o.kind].label}</span>
							<span class="truncate text-[10px] {o.ours ? 'text-fg-muted' : 'text-hostile-fg'}">
								{o.self ? "home front" : o.ours ? `→ ${o.other}` : `← ${o.other ?? "unknown origin"}`}
							</span>
						</span>
						<span class="mt-0.5 flex flex-wrap items-center gap-x-2 font-mono text-[9px] text-fg-faint">
							<span class="sm:hidden">{dtg(o.launchedAt)}</span>
							<span title="Success / attribution odds">{o.successChance}% / {o.attributionChance}%</span>
							{#if o.region}<span class="truncate">· {o.region}</span>{/if}
							{#if o.amount}<span class="text-fg-soft">· ${o.amount.toLocaleString()}</span>{/if}
							{#if o.message}<span class="truncate italic" title={o.message}>· “{o.message}”</span>{/if}
						</span>
					</span>
					<span class="flex flex-col items-end gap-0.5">
						<VerdictStamp label={v.label} tone={v.tone} tilt={i % 2 ? 3 : -3} />
						{#if vis}
							<span class="font-mono text-[8px] tracking-[0.12em] uppercase {vis.tone}">{vis.label}</span>
						{/if}
					</span>
				</li>
			{/each}
		</ol>
	</div>
	{#if rows.length > LIMIT}
		<button
			type="button"
			class="tap-target mt-3 inline-flex min-h-10 items-center text-xs text-fg-muted hover:text-primary-fg"
			onclick={() => (expanded = !expanded)}
		>
			{expanded ? "Show latest only" : `Show all ${rows.length} entries`}
		</button>
	{/if}
{:else}
	<p class="py-3 text-sm text-fg-muted">No operations on record yet.</p>
{/if}
