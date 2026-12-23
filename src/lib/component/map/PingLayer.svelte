<!-- Pings on the tactical map: a dropped marker whose rings call attention for
     a few seconds, then a quiet mark that fades until it expires. Goes inside
     the map's SVG; `k` is map units per screen pixel. -->
<script lang="ts">
	import { PING_LIFE_MS } from "#lib/config/index.js";
	import type { MapPing } from "./pings.svelte";

	interface Props {
		pings: MapPing[];
		k: number;
		now: Date;
	}
	const { pings, k, now }: Props = $props();

	const GLYPHS = {
		look: "M-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0",
		attack: "M-4-4 4 4M4-4-4 4",
		defend: "M-4-4H4V1Q4 4 0 5.5Q-4 4-4 1Z",
		danger: "M0-5 5 4H-5Z"
	} as const;
</script>

<g pointer-events="none">
	{#each pings as ping (ping.id)}
		{const age = $derived(Math.max(0, now.getTime() - ping.at) / PING_LIFE_MS)}
		<g transform="translate({ping.x} {ping.y}) scale({k})" class="ping ping-{ping.mark.tone}" opacity={1 - age * 0.6}>
			<circle class="ring" r="26" />
			<circle class="ring late" r="26" />
			<g class="pin">
				<circle r="11" class="disc" />
				<path d={GLYPHS[ping.mark.tone]} class="glyph" />
			</g>
			<text y="24" text-anchor="middle" class="who">{ping.name}</text>
		</g>
	{/each}
</g>

<style>
	.ping {
		--tone: var(--color-primary);
	}
	.ping-attack,
	.ping-danger {
		--tone: var(--color-error);
	}
	.ping-defend {
		--tone: var(--color-success);
	}
	.ping-danger {
		--tone: var(--color-warning);
	}
	.disc {
		fill: var(--color-base-100);
		stroke: var(--tone);
		stroke-width: 2px;
	}
	.glyph {
		fill: none;
		stroke: var(--tone);
		stroke-width: 2px;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.ring {
		fill: none;
		stroke: var(--tone);
		stroke-width: 2px;
		opacity: 0;
	}
	.who {
		font: 600 10px var(--font-mono, monospace);
		fill: var(--color-base-content);
		paint-order: stroke;
		stroke: var(--color-base-100);
		stroke-width: 3px;
	}
	@media (prefers-reduced-motion: no-preference) {
		/* Three rounds, then still: a mark must not nag for ten minutes. */
		.ring {
			animation: ping-ring 1.4s ease-out 3;
		}
		.ring.late {
			animation-delay: 0.45s;
		}
		.pin {
			animation: ping-drop 0.45s cubic-bezier(0.2, 1.4, 0.4, 1) both;
		}
	}
	@keyframes ping-ring {
		from {
			transform: scale(0.3);
			opacity: 0.9;
		}
		to {
			transform: scale(1.6);
			opacity: 0;
		}
	}
	@keyframes ping-drop {
		from {
			transform: translateY(-34px) scale(1.3);
			opacity: 0;
		}
	}
</style>
