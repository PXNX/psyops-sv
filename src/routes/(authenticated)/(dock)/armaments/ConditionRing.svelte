<!-- One condition gauge, used identically in the book, the offer list and the
     stock picker. No explanation here — the number speaks for itself. -->
<script lang="ts">
	import { OddsRing } from "#lib/component/ui/index.js";
	import { conditionTone } from "./view.js";

	let {
		condition,
		size = 28,
		textClass = "text-[9px]"
	}: { condition: number; size?: number; textClass?: string } = $props();
</script>

<OddsRing
	value={condition / 100}
	{size}
	color={conditionTone(condition)}
	label="Condition"
	{textClass}
/>
