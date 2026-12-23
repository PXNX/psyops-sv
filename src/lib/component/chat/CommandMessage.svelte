<!-- What came of a chat command: dice on the table, a coin, or a deed. The
     server rolls, so this only shows the result. `fresh` ones tumble first. -->
<script lang="ts">
	import type { CommandMessage } from "#lib/config/game/social.config.js";

	let { command, fresh = false }: { command: CommandMessage; fresh?: boolean } = $props();

	/** Which of the nine pip positions are filled for each face of a d6. */
	const PIPS: Record<number, number[]> = {
		1: [4],
		2: [0, 8],
		3: [0, 4, 8],
		4: [0, 2, 6, 8],
		5: [0, 2, 4, 6, 8],
		6: [0, 2, 3, 5, 6, 8]
	};
</script>

{#if command.kind === "roll"}
	<span class="inline-flex flex-wrap items-center gap-2 align-middle">
		<span class="text-fg-muted">rolls {command.dice}</span>
		<span class="inline-flex flex-wrap gap-1.5" aria-label={command.rolls.join(", ")}>
			{#each command.rolls as roll, i (i)}
				<span class={["die", { fresh, number: command.sides !== 6 }]} style:--nth={i} aria-hidden="true">
					{#if command.sides === 6}
						{#each { length: 9 }, spot (spot)}
							<i class={{ pip: PIPS[roll]?.includes(spot) }}></i>
						{/each}
					{:else}
						{roll}
					{/if}
				</span>
			{/each}
		</span>
		{#if command.rolls.length > 1}<b class="data text-fg">= {command.total}</b>{/if}
	</span>
{:else if command.kind === "flip"}
	<span class="inline-flex items-center gap-2 align-middle">
		<span class="text-fg-muted">flips a coin</span>
		<span class={["coin", { fresh }]} aria-hidden="true">{command.side === "heads" ? "★" : "—"}</span>
		<b class="text-fg">{command.side}</b>
	</span>
{:else}
	<em class="text-fg-soft">{command.text}</em>
{/if}

<style>
	@reference "../../../app.css";

	.die {
		@apply grid size-7 grid-cols-3 grid-rows-3 place-items-center rounded-[5px] bg-fg p-[4px] text-surface-1;
		box-shadow: 0 2px 0 color-mix(in oklab, var(--color-fg) 55%, black);
	}
	.die.number {
		@apply grid-cols-1 grid-rows-1 font-mono text-xs font-bold;
	}
	.pip {
		@apply size-[5px] rounded-full bg-surface-1;
	}
	.coin {
		@apply grid size-7 place-items-center rounded-full bg-primary text-sm leading-none text-[var(--color-primary-content)];
		box-shadow: inset 0 0 0 2px color-mix(in oklab, var(--color-primary) 60%, black);
	}
	@media (prefers-reduced-motion: no-preference) {
		.die.fresh {
			animation: tumble 700ms cubic-bezier(0.2, 0.9, 0.3, 1.2) both;
			animation-delay: calc(var(--nth) * 90ms);
		}
		.coin.fresh {
			animation: spin-coin 800ms cubic-bezier(0.2, 0.8, 0.3, 1) both;
		}
	}
	@keyframes tumble {
		from {
			opacity: 0;
			transform: translate(-26px, -18px) rotate(-400deg);
		}
	}
	@keyframes spin-coin {
		from {
			transform: translateY(-22px) rotateY(1440deg);
		}
	}
</style>
