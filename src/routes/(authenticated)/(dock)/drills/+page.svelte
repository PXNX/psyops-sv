<!-- The training hall: pick a drill, play it here, climb today's list. -->
<script lang="ts">
	import { goto } from "$app/navigation";
	import { page } from "$app/state";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import { DRILL_ICONS, DrillFrame } from "#lib/component/drill/index.js";
	import { type DrillId, drillById, DRILLS } from "#lib/config/index.js";

	const { data } = $props();
	const chosen = $derived(drillById(page.url.searchParams.get("play"))?.id ?? DRILLS[0]!.id);
	let stage = $state<HTMLElement>();

	async function pick(id: DrillId) {
		await goto(`?play=${id}`, { replace: true, reset: false });
		// On a phone the drill sits below the fold of the list.
		stage?.scrollIntoView({ block: "nearest" });
	}
</script>

<PageContainer maxWidth="5xl">
	<PageHeader kicker="Training hall" title="Drills" subtitle="Two minutes of practice, one list for everyone" />

	<div
		class="-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-4 sm:px-0 lg:grid-cols-7"
		role="group"
		aria-label="Choose a drill"
	>
		{#each DRILLS as drill (drill.id)}
			{const Icon = $derived(DRILL_ICONS[drill.id])}
			{const standing = $derived(data.standings?.[drill.id])}
			{const on = $derived(chosen === drill.id)}
			<button
				type="button"
				aria-pressed={on}
				onclick={() => pick(drill.id)}
				class="press-spring flex min-h-24 w-32 shrink-0 snap-start flex-col sm:w-auto items-start gap-1 rounded-sm border p-3 text-left {on
					? 'border-primary bg-primary/12'
					: 'border-line/15 bg-surface-4 hover:border-primary/50'}"
			>
				<span class="flex w-full items-center justify-between">
					<Icon class="size-5 {on ? 'text-primary-fg' : 'text-fg-muted'}" aria-hidden="true" />
					<span class="data text-sm font-bold text-fg" title="Your best today">{standing?.best ?? ""}</span>
				</span>
				<span class="mt-auto text-sm leading-tight font-semibold text-fg">{drill.name}</span>
				<span
					class="flex gap-1"
					title="Runs that still earn XP"
					aria-label="Runs left that earn XP: {standing?.rewardedLeft ?? 0}"
				>
					{#each { length: 3 } as _, i (i)}
						<span class="h-1 w-3 rounded-full {i < (standing?.rewardedLeft ?? 0) ? 'bg-primary' : 'bg-line/25'}"></span>
					{/each}
				</span>
			</button>
		{/each}
	</div>

	<div bind:this={stage}>
		{#key chosen}
			<DrillFrame id={chosen} standing={data.standings?.[chosen] ?? null} selfId={data.account?.id ?? null} />
		{/key}
	</div>
</PageContainer>
