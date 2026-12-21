<!-- Small price line for a quote row: tinted by direction, with its last point marked. -->
<script lang="ts">
	let {
		prices,
		class: className = "",
		tone = null
	}: { prices: number[]; class?: string; tone?: "up" | "down" | "flat" | null } = $props();

	const W = 100;
	const H = 32;

	const flat = $derived(prices.length < 2 || prices.every((p) => p === prices[0]));
	const direction = $derived(flat ? "flat" : (tone ?? (prices[prices.length - 1] >= prices[0] ? "up" : "down")));
	const stroke = $derived(
		direction === "up" ? "var(--color-success)" : direction === "down" ? "var(--color-error)" : "var(--color-fg-muted)"
	);
	const path = $derived.by(() => {
		if (!prices.length) return "";
		const pts = prices.length === 1 ? [prices[0], prices[0]] : prices;
		const lo = Math.min(...pts);
		const hi = Math.max(...pts);
		const span = hi - lo || 1;
		return pts
			.map((v, i) => {
				const x = (i / (pts.length - 1)) * W;
				const y = hi === lo ? H / 2 : 3 + (1 - (v - lo) / span) * (H - 6);
				return `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`;
			})
			.join("");
	});
	const lastPoint = $derived.by(() => {
		if (!prices.length) return null;
		const pts = prices.length === 1 ? [prices[0], prices[0]] : prices;
		const lo = Math.min(...pts);
		const hi = Math.max(...pts);
		const span = hi - lo || 1;
		const v = pts[pts.length - 1];
		return { x: W, y: hi === lo ? H / 2 : 3 + (1 - (v - lo) / span) * (H - 6) };
	});
</script>

<svg viewBox="0 0 {W} {H}" preserveAspectRatio="none" class={className} aria-hidden="true">
	{#if path}
		{#if !flat}<path d="{path}L{W},{H}L0,{H}Z" fill={stroke} fill-opacity="0.08" />{/if}
		<path d={path} fill="none" {stroke} stroke-width="1.25" vector-effect="non-scaling-stroke" />
		{#if lastPoint}
			<circle cx={lastPoint.x} cy={lastPoint.y} r="2" fill={stroke} vector-effect="non-scaling-stroke" />
		{/if}
	{:else}
		<line
			x1="0"
			x2={W}
			y1={H / 2}
			y2={H / 2}
			stroke="var(--color-fg-muted)"
			stroke-opacity="0.35"
			stroke-dasharray="3 4"
			vector-effect="non-scaling-stroke"
		/>
	{/if}
</svg>
