<!-- Runs one drill from the briefing to the score. -->
<script lang="ts">
	import FluentPlay from "~icons/fluent/play-16-filled";
	import FluentReplay from "~icons/fluent/arrow-clockwise-20-filled";
	import FluentTrophy from "~icons/fluent/trophy-20-filled";
	import { Tween, prefersReducedMotion } from "svelte/motion";
	import { cubicOut } from "svelte/easing";
	import { fade } from "svelte/transition";
	import {
		type DrillId,
		drillById,
		type DrillResult,
		type DrillStanding,
		drillVerdict,
		drillXp,
		liveTopic
	} from "#lib/config/index.js";
	import { onLive, refreshSoon } from "#lib/live.svelte.js";
	import { toast } from "#lib/ui/toast.svelte.js";
	import UserLink from "#lib/component/UserLink.svelte";
	import { feedback } from "#lib/utils/feedback.js";
	import { DRILL_ICONS } from "./icons.js";
	import Cipher from "./Cipher.svelte";
	import Convoy from "./Convoy.svelte";
	import Press from "./Press.svelte";
	import Range from "./Range.svelte";
	import Recon from "./Recon.svelte";
	import Signal from "./Signal.svelte";
	import Wire from "./Wire.svelte";

	interface Props {
		id: DrillId;
		standing: DrillStanding | null;
		selfId: string | null;
	}
	const { id, standing, selfId }: Props = $props();
	const drill = $derived(drillById(id)!);
	const Icon = $derived(DRILL_ICONS[id]);

	type Stage =
		| { at: "brief" }
		| { at: "count"; left: number }
		| { at: "play"; runId: string; seed: number }
		| { at: "done"; result: DrillResult };
	let stage = $state.raw<Stage>({ at: "brief" });
	let loading = $state(false);
	const meter = new Tween(0, { duration: 1_000, easing: cubicOut });

	async function ask<T>(body: Record<string, unknown>): Promise<T | null> {
		try {
			const res = await fetch("/api/drills", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify(body)
			});
			const answer = await res.json().catch(() => null);
			if (res.ok) return answer as T;
			toast.error(answer?.error ?? "The range is closed for a moment. Try again.");
		} catch {
			toast.error("No connection. Try again in a moment.");
		}
		return null;
	}

	const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
	let gone = false;
	$effect(() => () => void (gone = true));

	async function start() {
		loading = true;
		for (let left = 3; left > 0 && !gone; left--) {
			stage = { at: "count", left };
			feedback("tap");
			await wait(550);
		}
		// Dealt only now, so the count doesn't run on the clock.
		const run = gone ? null : await ask<{ runId: string; seed: number | null }>({ do: "start", drill: id });
		loading = false;
		stage = run ? { at: "play", runId: run.runId, seed: run.seed ?? 0 } : { at: "brief" };
	}

	function show(result: DrillResult) {
		stage = { at: "done", result };
		void meter.set(0, { duration: 0 });
		void meter.set(result.score, prefersReducedMotion.current ? { duration: 0 } : undefined);
		feedback(result.record ? "win" : result.score >= 60 ? "success" : "error");
		refreshSoon("app:drills");
	}
	async function finish(moves: string[]) {
		if (stage.at !== "play") return;
		const result = await ask<DrillResult>({ do: "finish", runId: stage.runId, moves });
		if (result) show(result);
		else stage = { at: "brief" };
	}
	async function guess(attempt: string) {
		if (stage.at !== "play") return null;
		const answer = await ask<{ exact: number; near: number; result: DrillResult | null }>({
			do: "guess",
			runId: stage.runId,
			guess: attempt
		});
		if (answer?.result) {
			const { result } = answer;
			setTimeout(() => show(result), 900);
		}
		return answer;
	}

	onLive(
		() => liveTopic.drill(id),
		(event) => event.actorId !== selfId && refreshSoon("app:drills")
	);
</script>

<section class="panel overflow-hidden rounded-sm" aria-label={drill.name}>
	<header class="flex items-center gap-3 border-b border-line/15 bg-surface-2/60 px-4 py-3">
		<Icon class="size-6 text-primary-fg" aria-hidden="true" />
		<div class="min-w-0">
			<h2 class="font-serif text-lg leading-tight text-heading">{drill.name}</h2>
			<p class="text-xs text-fg-muted">{drill.desk}</p>
		</div>
		{#if standing}
			<p class="ml-auto shrink-0 text-right text-xs text-fg-muted">
				Your best today
				<span class="data block text-base font-bold text-fg">{standing.best ?? "–"}</span>
			</p>
		{/if}
	</header>

	<div class="grid lg:grid-cols-[1fr_15rem]">
		<div class="grid min-h-[26rem] content-center p-4 sm:p-6">
			{#if stage.at === "brief"}
				<div
					class="mx-auto max-w-sm space-y-5 text-center"
					in:fade={{ duration: prefersReducedMotion.current ? 0 : 150 }}
				>
					<Icon class="mx-auto size-16 text-primary-fg/80" aria-hidden="true" />
					<p class="text-balance text-fg-soft">{drill.brief}</p>
					<button
						type="button"
						class="press-spring mx-auto flex h-12 items-center gap-2 rounded-sm bg-primary px-8 font-bold text-primary-content disabled:opacity-50"
						disabled={loading}
						onclick={start}
					>
						<FluentPlay class="size-5" aria-hidden="true" /> Start
					</button>
					{#if standing}
						<p class="text-xs text-fg-muted">
							{standing.rewardedLeft > 0
								? `Up to ${drillXp(100)} XP, ${standing.rewardedLeft} more ${standing.rewardedLeft === 1 ? "time" : "times"} today`
								: "Today's XP is earned. This one is for the list."}
						</p>
					{/if}
				</div>
			{:else if stage.at === "count"}
				{#key stage.left}<p class="count data text-center text-8xl font-black text-primary-fg" role="status">
						{stage.left}
					</p>{/key}
			{:else if stage.at === "play"}
				{#key stage.runId}
					{#if id === "cipher"}<Cipher onguess={guess} />
					{:else if id === "range"}<Range seed={stage.seed} onfinish={finish} />
					{:else if id === "press"}<Press seed={stage.seed} onfinish={finish} />
					{:else if id === "signal"}<Signal seed={stage.seed} onfinish={finish} />
					{:else if id === "convoy"}<Convoy seed={stage.seed} onfinish={finish} />
					{:else if id === "recon"}<Recon seed={stage.seed} onfinish={finish} />
					{:else}<Wire seed={stage.seed} onfinish={finish} />{/if}
				{/key}
			{:else}
				{const result = $derived(stage.result)}
				<div class="mx-auto w-full max-w-sm space-y-4 text-center" role="status">
					<p class="data text-7xl font-black text-fg">{Math.round(meter.current)}</p>
					<p
						class="animate-stamp mx-auto w-fit border-2 border-double px-3 py-1 font-serif text-lg font-black tracking-[0.18em] uppercase {result.score >=
						60
							? 'border-positive/70 text-positive-fg'
							: 'border-hostile/70 text-hostile-fg'}"
						style="--stamp-tilt: -4deg"
					>
						{drillVerdict(result.score)}
					</p>
					{#if result.answer}
						<p class="text-xs text-fg-muted">The key was <span class="data text-fg">{result.answer}</span></p>
					{/if}
					<p class="text-sm text-fg-soft">
						{#if result.record}
							<FluentTrophy class="inline size-5 text-primary-fg" aria-hidden="true" /> Best of the day so far
						{:else if result.rank > 0}
							Place {result.rank} on today's list with {result.best}
						{/if}
						{#if result.xp}<span class="ml-1 font-semibold text-primary-fg">+{result.xp} XP</span>{/if}
					</p>
					<button
						type="button"
						class="press-spring mx-auto flex h-12 items-center gap-2 rounded-sm bg-primary px-6 font-bold text-primary-content"
						onclick={start}
					>
						<FluentReplay class="size-5" aria-hidden="true" /> Again
					</button>
				</div>
			{/if}
		</div>

		<aside class="border-t border-line/15 bg-surface-2/40 p-4 lg:border-t-0 lg:border-l">
			<h3 class="section-title">Today's best</h3>
			{#if !standing?.top.length}
				<p class="mt-3 text-sm text-fg-muted">Nobody yet. The first name here is easy to get.</p>
			{:else}
				<ol class="mt-3 space-y-2">
					{#each standing.top as row, i (row.accountId)}
						<li class="flex items-center gap-2 text-sm {row.accountId === selfId ? 'font-bold' : ''}">
							<span class="data w-4 text-xs {i === 0 ? 'text-primary-fg' : 'text-fg-muted'}">{i + 1}</span>
							<span class="min-w-0 flex-1 truncate"><UserLink id={row.accountId} name={row.name} size="xs" /></span>
							<span class="data text-fg">{row.score}</span>
						</li>
					{/each}
				</ol>
			{/if}
		</aside>
	</div>
</section>

<style>
	@media (prefers-reduced-motion: no-preference) {
		.count {
			animation: count 0.55s ease-out both;
		}
	}
	@keyframes count {
		from {
			opacity: 0;
			transform: scale(1.6);
		}
		40% {
			opacity: 1;
			transform: none;
		}
	}
</style>
