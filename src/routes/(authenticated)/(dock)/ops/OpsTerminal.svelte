<!-- /src/routes/(authenticated)/(dock)/ops/OpsTerminal.svelte -->
<!-- The moment an operation resolves: a compact verdict panel with the real
     outcome, success/attribution odds, detection and attribution state. -->
<script lang="ts">
	import { COVERT_OPS, type CovertOpKind } from "#lib/config/index.js";
	import { countdown } from "#lib/utils/military.js";
	import { effectLabel } from "#lib/utils/covert.js";
	import { Badge, IconButton } from "#lib/component/ui/index.js";
	import FluentDismiss20Regular from "~icons/fluent/dismiss-20-regular";

	interface Outcome {
		id: number;
		kind: CovertOpKind;
		target: string;
		self: boolean;
		succeeded: boolean;
		detected: boolean;
		attributed: boolean;
		atWar: boolean;
		successChance: number;
		attributionChance: number;
		magnitude: number;
		effectEndsAt: string | null;
		stolen: { taken: number; kept: number } | null;
	}

	const {
		outcome,
		onclose,
		ondone
	}: { outcome: Outcome; onclose: () => void; /** Called once the verdict is shown. */ ondone?: () => void } = $props();

	const spec = $derived(COVERT_OPS[outcome.kind]);
	const cyber = $derived(spec.domain === "cyber");
	const money = (n: number) => `$${n.toLocaleString()}`;

	const verdict = $derived.by(() => {
		const o = outcome;
		if (!o.succeeded)
			return { tone: "bad" as const, title: cyber ? "ABORTED" : "NO TRACTION", text: `${spec.label} failed.` };
		if (o.kind === "financial_theft" && o.stolen) {
			return {
				tone: "ok" as const,
				title: "BREACH",
				text: `${money(o.stolen.taken)} siphoned from ${o.target}; ${money(o.stolen.kept)} reached our treasury.`
			};
		}
		const left = o.effectEndsAt ? countdown(o.effectEndsAt) : null;
		const effect = spec.effect ? effectLabel(spec.effect, Math.abs(o.magnitude)) : spec.label;
		return {
			tone: "ok" as const,
			title: cyber ? "BREACH" : "CAMPAIGN LIVE",
			text: `${effect}${o.self ? "" : ` on ${o.target}`}${left ? ` for ${left}` : ""}.`
		};
	});

	const extra = $derived(
		outcome.attributed && !outcome.atWar && !outcome.self
			? `${outcome.target} caught us in peacetime: they hold a casus belli for a week.`
			: null
	);

	const toneClass = { ok: "text-positive-fg", bad: "text-hostile-fg" } as const;

	let reported = -1;
	$effect(() => {
		if (reported === outcome.id) return;
		reported = outcome.id;
		ondone?.();
	});
</script>

<div class="panel overflow-hidden rounded-sm" role="status" aria-live="polite">
	<div class="flex items-center justify-between gap-2 border-b border-line/15 bg-surface-5/50 px-3 py-2">
		<span class="font-mono text-[10px] tracking-[0.18em] text-fg-muted uppercase">
			{cyber ? "Cyber operation" : "Psychological operation"} · OP {String(outcome.id).padStart(5, "0")}
		</span>
		<IconButton
			type="button"
			icon={FluentDismiss20Regular}
			label="Close result"
			variant="ghost"
			size="xs"
			shape="square"
			class="-my-1 -mr-1"
			onclick={onclose}
		/>
	</div>
	<div class="space-y-3 p-4">
		<div>
			<p class="font-mono text-xs font-bold tracking-[0.16em] {toneClass[verdict.tone]}">[ {verdict.title} ]</p>
			<p class="mt-1 break-words text-sm text-fg-body">{verdict.text}</p>
			{#if extra}<p class="mt-1 text-xs text-warning">{extra}</p>{/if}
		</div>

		<dl class="grid grid-cols-2 gap-2 text-xs {outcome.self ? '' : 'sm:grid-cols-4'}">
			<div class="panel-muted rounded-sm p-2">
				<dt class="section-title">Success odds</dt>
				<dd class="data mt-0.5 text-sm text-fg">{outcome.successChance}%</dd>
			</div>
			<div class="panel-muted rounded-sm p-2">
				<dt class="section-title">Attribution odds</dt>
				<dd class="data mt-0.5 text-sm text-fg">{outcome.attributionChance}%</dd>
			</div>
			{#if !outcome.self}
				<div class="panel-muted rounded-sm p-2">
					<dt class="section-title">Noticed</dt>
					<dd class="mt-0.5 text-sm">
						<Badge size="xs" tone={outcome.detected ? "amber" : "green"}>{outcome.detected ? "Yes" : "No"}</Badge>
					</dd>
				</div>
				<div class="panel-muted rounded-sm p-2">
					<dt class="section-title">Attributed</dt>
					<dd class="mt-0.5 text-sm">
						<Badge size="xs" tone={outcome.attributed ? "red" : "green"}>
							{outcome.attributed ? "Traced to us" : "Clean"}
						</Badge>
					</dd>
				</div>
			{/if}
		</dl>
	</div>
</div>
