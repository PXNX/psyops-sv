<!-- Closing block of a legal instrument: version, effective date and the
     seal, printed like the signature page of an official document. -->
<script lang="ts">
	interface Props {
		instrument: string;
		version: string;
		effective: string;
	}

	let { instrument, version, effective }: Props = $props();
</script>

<footer
	class="mt-12 flex flex-wrap items-end justify-between gap-6 border-t-[3px] border-double border-line/25 pt-5"
	aria-label="Document record"
>
	<dl class="grid gap-1.5 font-mono text-[11px] tracking-[0.16em] text-fg-muted uppercase">
		<div class="flex gap-3">
			<dt class="w-24 shrink-0 text-fg-faint">Instrument</dt>
			<dd class="text-fg">{instrument}</dd>
		</div>
		<div class="flex gap-3">
			<dt class="w-24 shrink-0 text-fg-faint">Version</dt>
			<dd class="text-fg">{version}</dd>
		</div>
		<div class="flex gap-3">
			<dt class="w-24 shrink-0 text-fg-faint">Effective</dt>
			<dd class="text-fg">{effective}</dd>
		</div>
	</dl>
	<div class="flex items-center gap-4">
		<p class="font-mono text-[9px] leading-relaxed tracking-[0.22em] text-fg-faint uppercase">
			Signed<br />&amp; sealed
		</p>
		<span class="seal" aria-hidden="true">
			<span class="text-[8px] font-bold uppercase tracking-[0.14em]">PsyOps</span>
			<span class="text-sm leading-none">★</span>
			<span class="text-[7px] uppercase tracking-[0.14em]">Sealed</span>
		</span>
	</div>
</footer>

<style>
	.seal {
		display: grid;
		place-items: center;
		gap: 0.1rem;
		width: 5rem;
		height: 5rem;
		border: 3px double currentColor;
		border-radius: 9999px;
		transform: rotate(-6deg);
		color: var(--color-hostile-fg);
		text-align: center;
		box-shadow: inset 0 0 0 1px color-mix(in oklab, currentColor 30%, transparent);
	}
</style>
