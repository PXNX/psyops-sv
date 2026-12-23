<!-- A rubber-stamped verdict for a ledger record, tilted like a stamp on a
     form. Static rotation, so it needs no motion handling. -->
<script lang="ts">
	interface Props {
		label: string;
		tone?: "positive" | "hostile" | "neutral";
		tilt?: number;
	}
	let { label, tone = "neutral", tilt = -3 }: Props = $props();

	const toneClass = {
		positive: "border-positive/60 text-positive-fg",
		hostile: "border-hostile/60 text-hostile-fg",
		neutral: "border-line/40 text-fg-muted"
	}[tone];
</script>

<span
	class="inline-block border-2 px-1.5 py-px font-mono text-[8px] font-bold tracking-[0.18em] uppercase {toneClass}"
	style="transform: rotate({tilt}deg)"
	aria-label="Verdict: {label}"
>
	{label}
</span>
