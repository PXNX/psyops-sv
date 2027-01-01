<!-- Sealed orders for the next round: everyone fighting hands one in, each side
     fights what most of its people chose, and both envelopes are opened when
     the round is fought. -->
<script lang="ts">
	import FluentLock from "~icons/fluent/lock-closed-20-filled";
	import FluentShield from "~icons/fluent/shield-20-filled";
	import FluentFlash from "~icons/fluent/flash-20-filled";
	import FluentArrowTurn from "~icons/fluent/arrow-turn-right-20-filled";
	import { enhance } from "$app/forms";
	import { scale } from "svelte/transition";
	import { backOut } from "svelte/easing";
	import { prefersReducedMotion } from "svelte/motion";
	import CheerBar from "#lib/component/live/CheerBar.svelte";
	import CallIt from "#lib/component/live/CallIt.svelte";
	import {
		BATTLE_ORDER_IDS,
		BATTLE_ORDERS,
		type BattleOrder,
		type ForecastView,
		liveTopic,
		type OrdersView
	} from "#lib/config/index.js";
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import { feedback } from "#lib/utils/feedback.js";

	interface Props {
		battleId: number;
		orders: OrdersView | null;
		call: ForecastView | null;
		side: "attacker" | "defender" | null;
		reason: string | null;
		names: { attacker: string; defender: string };
		selfId: string | null;
		ended: boolean;
	}
	const { battleId, orders, call, side, reason, names, selfId, ended }: Props = $props();

	const ICONS = { assault: FluentFlash, flank: FluentArrowTurn, hold: FluentShield } satisfies Record<
		BattleOrder,
		typeof FluentLock
	>;
	let sending = $state<BattleOrder | null>(null);
	const still = $derived(prefersReducedMotion.current);

	const last = $derived.by(() => {
		const rounds = Object.keys(orders?.opened ?? {}).map(Number);
		if (!orders || rounds.length === 0) return null;
		const number = Math.max(...rounds);
		return { number, ...orders.opened[number]! };
	});
	const verdict = $derived.by(() => {
		if (!last) return "";
		const { attacker, defender } = last;
		if (attacker && defender && attacker !== defender) {
			const won = last.attackerPercent > last.defenderPercent ? attacker : defender;
			const lost = won === attacker ? defender : attacker;
			return `${BATTLE_ORDERS[won].label} beats ${BATTLE_ORDERS[lost].label.toLowerCase()}`;
		}
		if (attacker && defender) return "Both sides did the same";
		return attacker ? `${names.defender} gave no orders` : `${names.attacker} gave no orders`;
	});
	const effect = (percent: number) =>
		percent === 100 ? "±0%" : `${percent > 100 ? "+" : "−"}${Math.abs(percent - 100)}%`;
	const mostAllies = $derived(orders?.allies ? Math.max(...BATTLE_ORDER_IDS.map((id) => orders.allies![id])) : 0);
</script>

{#snippet envelope(which: "attacker" | "defender")}
	{const order = $derived(last?.[which] ?? null)}
	{const percent = $derived(which === "attacker" ? (last?.attackerPercent ?? 100) : (last?.defenderPercent ?? 100))}
	{const Icon = $derived(order ? ICONS[order] : FluentLock)}
	<div
		class="flex min-w-0 flex-1 flex-col items-center gap-1 rounded-sm border p-3 text-center {which === 'attacker'
			? 'border-hostile/35 bg-hostile/8'
			: 'border-friendly/35 bg-friendly-bg/15'}"
		in:scale|global={{
			start: still ? 1 : 0.6,
			duration: still ? 0 : 420,
			delay: which === "attacker" ? 0 : 160,
			easing: backOut
		}}
	>
		<Icon class="size-7 {which === 'attacker' ? 'text-hostile-fg' : 'text-friendly-fg'}" aria-hidden="true" />
		<p class="text-sm font-bold text-fg">{order ? BATTLE_ORDERS[order].label : "No orders"}</p>
		<p class="w-full truncate text-[11px] text-fg-muted">{names[which]}</p>
		<p
			class="data text-xs font-bold {percent > 100
				? 'text-positive-fg'
				: percent < 100
					? 'text-hostile-fg'
					: 'text-fg-muted'}"
		>
			{effect(percent)} damage
		</p>
	</div>
{/snippet}

<section class="panel relative space-y-4 rounded-sm p-5" id="war-room">
	<div class="flex flex-wrap items-center gap-2">
		<h2 class="section-title">Sealed orders</h2>
		<CheerBar topic={liveTopic.at(`/battle/${battleId}`)} {selfId} class="ml-auto" />
	</div>

	{#if last}
		<div class="space-y-2">
			<p class="flex flex-wrap items-baseline justify-between gap-2 text-xs">
				<span class="text-fg-muted">Round {last.number}, orders opened</span>
				<span class="font-semibold text-fg">{verdict}</span>
			</p>
			{#key last.number}
				<div class="flex items-stretch gap-2">
					{@render envelope("attacker")}
					<span class="self-center font-serif text-lg text-fg-muted" aria-hidden="true">vs</span>
					{@render envelope("defender")}
				</div>
			{/key}
		</div>
	{/if}

	{#if orders && !ended}
		<div class="space-y-3">
			<div class="flex flex-wrap items-center justify-between gap-2 text-xs text-fg-muted">
				<span class="font-semibold text-fg">Orders for round {orders.round}</span>
				<span class="flex items-center gap-3">
					{#each ["attacker", "defender"] as const as which (which)}
						<span class="flex items-center gap-1" title="{names[which]}: {orders.sealed[which]} sealed orders">
							<FluentLock
								class="size-3.5 {which === 'attacker' ? 'text-hostile-fg' : 'text-friendly-fg'}"
								aria-hidden="true"
							/>
							<span class="data">{orders.sealed[which]}</span>
							<span class="sr-only">sealed orders from {names[which]}</span>
						</span>
					{/each}
				</span>
			</div>

			{#if side}
				<form
					method="POST"
					action="?/order"
					class="grid gap-2 sm:grid-cols-3"
					use:enhance={({ formData }) => {
						sending = formData.get("order") as BattleOrder;
						return async ({ result, update }) => {
							await update({ reset: false });
							sending = null;
							toastResult(result);
							if (result.type === "success") feedback("success");
						};
					}}
				>
					{#each BATTLE_ORDER_IDS as id (id)}
						{const Icon = $derived(ICONS[id])}
						{const mine = $derived(orders.mine === id)}
						{const backing = $derived(orders.allies?.[id] ?? 0)}
						<button
							type="submit"
							name="order"
							value={id}
							aria-pressed={mine}
							disabled={sending !== null}
							class="press-spring flex items-center gap-3 rounded-sm border p-3 text-left sm:flex-col sm:items-start {mine
								? 'border-primary bg-primary/12'
								: 'border-line/20 bg-surface-4/60 hover:border-primary/50'}"
						>
							<Icon class="size-7 shrink-0 {mine ? 'text-primary-fg' : 'text-fg-soft'}" aria-hidden="true" />
							<span class="min-w-0 flex-1">
								<span class="flex items-center gap-2 font-bold text-fg">
									{BATTLE_ORDERS[id].label}
									{#if mine}<span class="text-[11px] font-semibold text-primary-fg">Your order</span>{/if}
								</span>
								<span class="block text-xs text-fg-muted">{BATTLE_ORDERS[id].hint}</span>
								<span
									class="mt-1 block text-[11px] {backing > 0 && backing === mostAllies ? 'text-fg' : 'text-fg-muted'}"
								>
									{backing} on your side
								</span>
							</span>
						</button>
					{/each}
				</form>
			{:else if reason}
				<p class="text-xs text-fg-muted">{reason} You can still watch, cheer and call the winner.</p>
			{/if}
		</div>
	{/if}

	{#if call}
		<CallIt
			view={call}
			question="Who takes it?"
			options={[
				{ id: "attacker", label: names.attacker, color: "var(--color-hostile)" },
				{ id: "defender", label: names.defender, color: "var(--color-friendly)" }
			]}
		/>
	{/if}
</section>
