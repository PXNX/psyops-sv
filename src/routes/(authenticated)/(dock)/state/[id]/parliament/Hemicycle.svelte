<!-- Parliament seat chart: seats on concentric half-rings, assigned left to
     right by angle so every group forms one wedge. The chamber furniture - bench
     arcs, a central aisle and podium, a dashed majority arc and the
     government/opposition half markers - sits behind and around the seats. -->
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
	/** Radians of aisle kept open at the centre of every bench. */
	const AISLE = 0.11;

	const total = $derived(groups.reduce((sum, g) => sum + g.seats, 0));
	const majority = $derived(Math.floor(total / 2) + 1);

	const layout = $derived.by(() => {
		const n = total;
		if (n === 0) return { seats: [] as { x: number; y: number; key: string }[], r: 0, radii: [] as number[] };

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
				const t = k === 1 ? 0.5 : j / (k - 1);
				// Leave the aisle open: seats sit either side of the centre line.
				const angle = k === 1 ? Math.PI / 2 : Math.PI - t * (Math.PI - AISLE) - (t > 0.5 ? AISLE : 0);
				positions.push({ x: CX + r * Math.cos(angle), y: CY - r * Math.sin(angle), angle, r });
			}
		});
		positions.sort((a, b) => b.angle - a.angle || a.r - b.r);

		const keys = groups.flatMap((g) => Array<string>(g.seats).fill(g.key));
		const seatR = Math.min(spacing * 0.4, 7);
		return { seats: positions.map((p, i) => ({ x: p.x, y: p.y, key: keys[i] })), r: seatR, radii };
	});

	const colorOf = $derived(Object.fromEntries(groups.map((g) => [g.key, g.color])));
	const pad = $derived(Math.max(layout.r, 3.5) + 1);
	const selectedSeats = $derived(selected ? (groups.find((g) => g.key === selected)?.seats ?? 0) : null);

	// Benches behind the seats: one arc per row.
	const benches = $derived(
		layout.radii.map((r) => ({
			r,
			d: `M ${CX - r} ${CY} A ${r} ${r} 0 0 1 ${CX + r} ${CY}`
		}))
	);

	// Dashed arc over the seats that marks where a majority begins (measured
	// from the left end of the chamber).
	const majorityArc = $derived.by(() => {
		if (!total) return null;
		const R = OUTER + 3;
		const end = Math.PI - Math.PI * (majority / total);
		return {
			d: `M ${CX - R} ${CY} A ${R} ${R} 0 0 1 ${CX + R * Math.cos(end)} ${CY - R * Math.sin(end)}`
		};
	});
</script>

<svg
	viewBox="{-pad} {CY - OUTER - pad} {200 + 2 * pad} {OUTER + pad + 14}"
	class="mx-auto block w-full max-w-2xl"
	role="img"
	aria-label="{total} seats: {groups.map((g) => `${g.label} ${g.seats}`).join(', ')}"
>
	<!-- Chamber furniture: bench arcs, central aisle, podium -->
	{#each benches as bench (bench.r)}
		<path
			d={bench.d}
			fill="none"
			stroke="var(--color-line)"
			stroke-opacity="0.16"
			stroke-width={Math.max(1.5, layout.r * 1.4)}
		/>
	{/each}

	{#if total > 0}
		<!-- Aisle down the middle of the benches -->
		<line
			x1={CX - 2.4}
			x2={CX - 2.4}
			y1={CY - OUTER + 5}
			y2={CY - OUTER * INNER_RATIO - 3}
			stroke="var(--color-line)"
			stroke-opacity="0.28"
			stroke-width="0.4"
			stroke-dasharray="1 1.4"
		/>
		<line
			x1={CX + 2.4}
			x2={CX + 2.4}
			y1={CY - OUTER + 5}
			y2={CY - OUTER * INNER_RATIO - 3}
			stroke="var(--color-line)"
			stroke-opacity="0.28"
			stroke-width="0.4"
			stroke-dasharray="1 1.4"
		/>

		<!-- The Speaker's podium -->
		<g stroke="var(--color-line)" stroke-opacity="0.5" stroke-width="0.35">
			<rect x={CX - 9} y={CY - 3.6} width="18" height="3.6" rx="0.5" fill="var(--color-line)" fill-opacity="0.18" />
			<line x1={CX} x2={CX} y1={CY - 3.6} y2={CY - 5.6} />
		</g>
	{/if}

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

	{#if majorityArc}
		<path
			d={majorityArc.d}
			fill="none"
			stroke="var(--color-stamp)"
			stroke-opacity="0.7"
			stroke-width="0.5"
			stroke-dasharray="1.6 1.4"
		>
			<title>Where a majority begins</title>
		</path>
	{/if}

	<!-- Floor readout -->
	<text x={CX} y={CY - 16} text-anchor="middle" class="fill-heading font-mono font-bold" font-size="17">
		{selectedSeats ?? total}
	</text>
	<text x={CX} y={CY - 9} text-anchor="middle" class="fill-fg-muted" font-size="6.5">
		{#if selectedSeats !== null}
			{Math.round((selectedSeats / total) * 100)}% of {total}
		{:else}
			majority {majority}
		{/if}
	</text>

	<!-- Half markers: the largest group opens on the left, so the left benches
	     are the governing side. -->
	{#if total > 0}
		<text x={CX - 54} y={CY + 8} text-anchor="middle" class="fill-fg-muted" font-size="5.2" letter-spacing="0.9">
			GOVERNMENT
		</text>
		<text x={CX + 54} y={CY + 8} text-anchor="middle" class="fill-fg-muted" font-size="5.2" letter-spacing="0.9">
			OPPOSITION
		</text>
		<line
			x1={CX - 30}
			x2={CX + 30}
			y1={CY + 4.5}
			y2={CY + 4.5}
			stroke="var(--color-line)"
			stroke-opacity="0.2"
			stroke-width="0.35"
		/>
	{/if}
</svg>
