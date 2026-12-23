<!-- A player's rank, duel record and salutes, with a hand to raise. -->
<script lang="ts">
	import FluentChess from "~icons/fluent/chess-20-filled";
	import FluentFire from "~icons/fluent/fire-20-filled";
	import { Button } from "#lib/component/ui/index.js";
	import { liveTopic, type ServiceRecord, standingFor } from "#lib/config/index.js";
	import { onLive, refreshSoon } from "#lib/live.svelte.js";
	import { toast } from "#lib/ui/toast.svelte.js";
	import { countUp } from "#lib/utils/count-up.js";
	import { feedback } from "#lib/utils/feedback.js";
	import RankRing from "./RankRing.svelte";

	interface Props {
		record: ServiceRecord;
		userId: string;
		name: string;
		own: boolean;
	}
	const { record, userId, name, own }: Props = $props();

	const standing = $derived(standingFor(record.xp));
	/** The salute given just now; it belongs to the profile it was given on. */
	let sent = $state.raw<{ to: string; total: number } | null>(null);
	const given = $derived(sent?.to === userId ? sent.total : null);
	let busy = $state(false);
	const saluted = $derived(record.saluted || given !== null);
	const salutes = $derived(Math.max(record.salutes, given ?? 0));
	onLive(
		() => own && liveTopic.user(userId),
		(event) => event.kind === "notice" && refreshSoon("app:service")
	);

	async function salute() {
		if (busy || saluted) return;
		busy = true;
		try {
			const res = await fetch("/api/career", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ do: "salute", to: userId })
			});
			const answer = await res.json();
			if (!res.ok) throw new Error(answer.error);
			sent = { to: userId, total: answer.salutes };
			feedback("success");
		} catch (err) {
			toast.error(err instanceof Error && err.message ? err.message : "The salute did not get through");
		} finally {
			busy = false;
		}
	}
</script>

<section
	class="panel mt-5 flex flex-wrap items-center gap-x-6 gap-y-4 rounded-sm px-4 py-3"
	aria-label="Service record"
>
	<div class="flex min-w-0 items-center gap-3">
		<RankRing {standing} class="size-14" />
		<div class="min-w-0">
			<p class="font-serif text-lg leading-tight font-bold text-fg">{standing.rank.label}</p>
			<p class="text-xs text-fg-muted">
				Level {standing.level} · <span class="data">{record.xp.toLocaleString("en-US")}</span> XP
			</p>
		</div>
	</div>
	<dl class="flex gap-6 text-sm">
		<div>
			<dt class="text-xs text-fg-muted">Duels</dt>
			<dd class="data text-fg">
				<strong>{record.duel.rating}</strong>
				<span class="text-xs text-fg-muted">{record.duel.wins}–{record.duel.losses}</span>
			</dd>
		</div>
		<div>
			<dt class="text-xs text-fg-muted">Best streak</dt>
			<dd class="data flex items-center gap-1 text-fg">
				<FluentFire class="size-4 text-warning" aria-hidden="true" />{record.bestStreak}
			</dd>
		</div>
		<div>
			<dt class="text-xs text-fg-muted">Salutes</dt>
			<dd class="data text-fg">
				{#key salutes}<strong class={given === null ? "" : "animate-tick"} use:countUp={salutes}>{salutes}</strong
					>{/key}
			</dd>
		</div>
	</dl>
	{#if !own}
		<div class="flex w-full gap-2 sm:ml-auto sm:w-auto">
			<Button variant="secondary" size="sm" icon={FluentChess} href="/duels?rival={encodeURIComponent(userId)}" grow>
				Challenge
			</Button>
			<button
				type="button"
				onclick={salute}
				disabled={saluted || busy}
				aria-label={saluted ? `You saluted ${name} today` : `Salute ${name}`}
				class={[
					"press-spring inline-flex min-h-8 flex-1 items-center justify-center gap-1.5 rounded-sm border px-3 text-sm font-semibold transition-colors",
					saluted
						? "border-positive/35 bg-positive/10 text-positive-fg"
						: "border-line/25 bg-surface-4 text-fg hover:border-primary/50"
				]}
			>
				<span class={["hand", { up: given !== null }]} aria-hidden="true">🫡</span>
				{saluted ? "Saluted" : "Salute"}
			</button>
		</div>
	{/if}
</section>

<style>
	@media (prefers-reduced-motion: no-preference) {
		.up {
			display: inline-block;
			animation: raise 700ms cubic-bezier(0.34, 1.5, 0.5, 1);
		}
	}
	@keyframes raise {
		40% {
			transform: translateY(-10px) rotate(-14deg) scale(1.6);
		}
	}
</style>
