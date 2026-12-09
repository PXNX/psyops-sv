<!-- Parliament seat chart: seats on concentric half-rings, assigned left to
     right by angle so every group forms one wedge. A tick at the top marks
     the middle of the chamber; the centre shows the seat and majority count. -->
<script lang="ts">
	interface Group {
		key: string;
		seats: number;
		color: string;
		label: string;
	}

	interface Props {
		/** Groups in chamber order, left to right. */
		groups: Group[];
		/** Highlighted group; others fade. */
		selected?: string | null;
	}

	let { groups, selected = null }: Props = $props();

	const CX = 100;
	const CY = 100;
	const OUTER = 96;
	const INNER_RATIO = 0.42;

	const total = $derived(groups.reduce((sum, g) => sum + g.seats, 0));
	const majority = $derived(Math.floor(total / 2) + 1);

	const layout = $derived.by(() => {
		const n = total;
		if (n === 0) return { seats: [] as { x: number; y: number; key: string }[], r: 0 };

		// Fewest rows whose capacity fits every seat at an even spacing.
		let rows = 1;
		let radii: number[] = [];
		let spacing = 0;
		for (; rows <= 12; rows++) {
			const inner = rows === 1 ? OUTER * 0.7 : OUTER * INNER_RATIO;
			spacing = rows === 1 ? (Math.PI * inner) / Math.max(n - 1, 1) : (OUTER - inner) / (rows - 1);
			radii = Array.from({ length: rows }, (_, i) => inner + i * (rows === 1 ? 0 : spacing));
			const capacity = radii.reduce((sum, r) => sum + Math.floor((Math.PI * r) / spacing) + 1, 0);
			if (rows === 1 ? n <= 12 : capacity >= n) break;
		}

		// Share seats between rows in proportion to their length (largest remainder).
		const radiusSum = radii.reduce((s, r) => s + r, 0);
		const exact = radii.map((r) => (n * r) / radiusSum);
		const perRow = exact.map(Math.floor);
		let left = n - perRow.reduce((s, c) => s + c, 0);
		exact
			.map((v, i) => ({ i, frac: v - Math.floor(v) }))
			.sort((a, b) => b.frac - a.frac)
			.forEach(({ i }) => {
				if (left > 0) {
					perRow[i]++;
					left--;
				}
			});

		const positions: { x: number; y: number; angle: number; r: number }[] = [];
		radii.forEach((r, i) => {
			const k = perRow[i];
			for (let j = 0; j < k; j++) {
				const angle = k === 1 ? Math.PI / 2 : Math.PI - (j * Math.PI) / (k - 1);
				positions.push({ x: CX + r * Math.cos(angle), y: CY - r * Math.sin(angle), angle, r });
			}
		});
		positions.sort((a, b) => b.angle - a.angle || a.r - b.r);

		const keys = groups.flatMap((g) => Array<string>(g.seats).fill(g.key));
		const seatR = Math.min(spacing * 0.4, 7);
		return { seats: positions.map((p, i) => ({ x: p.x, y: p.y, key: keys[i] })), r: seatR };
	});

	const colorOf = $derived(Object.fromEntries(groups.map((g) => [g.key, g.color])));
	const pad = $derived(Math.max(layout.r, 3.5) + 1);
	const selectedSeats = $derived(selected ? (groups.find((g) => g.key === selected)?.seats ?? 0) : null);
</script>

<svg
	viewBox="{-pad} {CY - OUTER - pad} {200 + 2 * pad} {OUTER + 2 * pad}"
	class="mx-auto block w-full max-w-md"
	role="img"
	aria-label="{total} seats: {groups.map((g) => `${g.label} ${g.seats}`).join(', ')}"
>
	{#each layout.seats as seat, i (i)}
		<circle
			cx={seat.x}
			cy={seat.y}
			r={layout.r}
			fill={colorOf[seat.key]}
			class="transition-opacity duration-200"
			opacity={selected && selected !== seat.key ? 0.15 : 1}
		/>
	{/each}
	<line
		x1={CX}
		x2={CX}
		y1={CY - OUTER - 3.5}
		y2={CY - OUTER * INNER_RATIO + 3}
		class="stroke-fg-muted"
		stroke-width="0.6"
		stroke-dasharray="1.5 1.5"
		opacity="0.6"
	/>
	<text x={CX} y={CY - 10} text-anchor="middle" class="fill-heading font-mono font-bold" font-size="17">
		{selectedSeats ?? total}
	</text>
	<text x={CX} y={CY + 1} text-anchor="middle" class="fill-fg-muted" font-size="6.5">
		{#if selectedSeats !== null}
			{Math.round((selectedSeats / total) * 100)}% of {total}
		{:else}
			majority {majority}
		{/if}
	</text>
</svg>
