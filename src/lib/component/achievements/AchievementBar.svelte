<script lang="ts">
	// The meter shared by the dashboard milestones and the achievements page:
	// a native progress bar (for assistive tech) plus the n / target readout.

	interface Props {
		progress: number;
		target: number;
		unlocked?: boolean;
		class?: string;
	}

	let { progress, target, unlocked = false, class: className = "" }: Props = $props();

	const shown = $derived(Math.min(progress, target));
	const percent = $derived(target > 0 ? Math.min(100, Math.round((shown / target) * 100)) : 0);
	const shownText = $derived(shown.toLocaleString());
	const targetText = $derived(target.toLocaleString());
</script>

<div class="flex items-center gap-2 {className}">
	<progress
		class="progress-fill progress-sheen h-1.5 flex-1 overflow-hidden rounded-full bg-surface-0 ring-1 ring-line/10 {unlocked
			? 'progress-fill-calm'
			: 'text-primary'}"
		value={percent}
		max={100}
		aria-label="{shown} of {target} complete"
	></progress>
	<span class="data shrink-0 text-[10px] tabular-nums text-fg-muted">{shownText} / {targetText}</span>
</div>
