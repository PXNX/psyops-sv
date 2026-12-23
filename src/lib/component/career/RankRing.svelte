<!-- A rank patch inside a ring that fills towards the next level. -->
<script lang="ts">
	import type { CareerStanding } from "#lib/config/index.js";
	import RankInsignia from "./RankInsignia.svelte";

	const { standing, class: className = "size-9" }: { standing: CareerStanding; class?: string } = $props();
	const share = $derived(standing.into / standing.span);
</script>

<span class="relative inline-grid shrink-0 place-items-center {className}">
	<progress
		class="ring"
		value={standing.into}
		max={standing.span}
		style:--share={share}
		aria-label="Experience towards level {standing.level + 1}"
	></progress>
	<RankInsignia insignia={standing.rank.insignia} class="size-[72%] text-primary-fg" />
</span>

<style>
	@property --share {
		syntax: "<number>";
		inherits: true;
		initial-value: 0;
	}
	.ring {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		appearance: none;
		border: 0;
		border-radius: 50%;
		background: conic-gradient(
			var(--color-primary) calc(var(--share) * 1turn),
			color-mix(in oklab, var(--color-line) 22%, transparent) 0
		);
		mask: radial-gradient(closest-side, transparent calc(100% - 3px), black calc(100% - 2.5px));
	}
	.ring::-webkit-progress-bar,
	.ring::-webkit-progress-value {
		background: transparent;
	}
	.ring::-moz-progress-bar {
		background: transparent;
	}
	@media (prefers-reduced-motion: no-preference) {
		.ring {
			transition: --share 0.8s cubic-bezier(0.22, 1, 0.36, 1);
		}
	}
	@media (forced-colors: active) {
		.ring {
			forced-color-adjust: none;
			background: conic-gradient(Highlight calc(var(--share) * 1turn), GrayText 0);
		}
	}
</style>
