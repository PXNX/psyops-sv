<!-- src/routes/(authenticated)/(dock)/visas/PassportPage.svelte -->
<!-- A passport page: cream security paper with guilloche bands, a running
     header, the content (fields, stamps) and a machine-readable strip at the
     foot. All paper, ink and stamp colours come from the shared tokens. -->
<script lang="ts">
	import type { Snippet } from "svelte";

	interface Props {
		heading?: string;
		page?: string | number | null;
		class?: string;
		/** Machine-readable lines printed in the strip at the foot. */
		mrz?: string[];
		children: Snippet;
	}

	let { heading = "Visas", page = null, class: className = "", mrz, children }: Props = $props();

	// Without explicit lines, a plain filler strip keeps the page looking like
	// a passport without pretending to encode anything.
	const mrzLines = $derived(
		mrz ?? [
			`P<PSYOP${(heading ?? "VISAS").toUpperCase().replace(/[^A-Z0-9]/g, "<")}`.padEnd(44, "<").slice(0, 44),
			`${String(page ?? "000000")
				.toUpperCase()
				.replace(/[^A-Z0-9]/g, "<")}`
				.padEnd(44, "<")
				.slice(0, 44)
		]
	);
</script>

<div class="passport-page relative overflow-hidden rounded-sm {className}">
	<div class="passport-edge pointer-events-none absolute inset-[5px] rounded-sm"></div>
	<div
		class="passport-head relative flex items-center justify-between px-4 pt-3 font-mono text-[9px] font-bold uppercase tracking-[0.3em]"
	>
		<span>{heading}</span>
		{#if page != null}
			<span class="tracking-normal">{page}</span>
		{/if}
	</div>
	<div class="relative p-4 pt-2">
		{@render children()}
	</div>
	<div class="passport-mrz relative px-4 pt-1.5 pb-3 font-mono uppercase">
		{#each mrzLines as line}
			<p>{line}</p>
		{/each}
	</div>
</div>

<style>
	.passport-page {
		color: var(--color-ink);
		background:
			radial-gradient(circle at 80% 20%, color-mix(in oklab, var(--color-ink-link) 10%, transparent), transparent 55%),
			repeating-radial-gradient(
				circle at 15% 110%,
				transparent 0 7px,
				color-mix(in oklab, var(--color-ink) 5%, transparent) 7px 8px
			),
			linear-gradient(
				145deg,
				var(--color-paper) 0%,
				color-mix(in oklab, var(--color-paper) 78%, var(--color-paper-shade)) 55%,
				var(--color-paper-shade) 100%
			);
		/* Base under the gradient stack, so the sheet stays paper if it fails. */
		background-color: var(--color-paper);
		box-shadow:
			0 2px 14px rgb(0 0 0 / 0.4),
			inset 0 0 50px color-mix(in oklab, var(--color-ink) 6%, transparent);
	}
	.passport-edge {
		border: 1px solid color-mix(in oklab, var(--color-ink) 20%, transparent);
	}
	.passport-head {
		color: color-mix(in oklab, var(--color-ink) 60%, transparent);
	}
	.passport-mrz {
		border-top: 1px dashed color-mix(in oklab, var(--color-ink) 30%, transparent);
		font-size: 9px;
		line-height: 1.3;
		letter-spacing: 0.14em;
		white-space: nowrap;
		overflow: hidden;
		color: color-mix(in oklab, var(--color-ink) 72%, transparent);
	}
</style>
