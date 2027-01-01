<!-- src/routes/(authenticated)/(fullscreen)/welcome/+page.svelte -->
<!-- An opening scene, not a tutorial. The player has just inherited a fortune
     and a reputation from a relative the world is still talking about. -->
<script lang="ts">
	import { prefersReducedMotion } from "svelte/motion";
	import { fade, fly } from "svelte/transition";
	import FluentBuildingGovernment20Filled from "~icons/fluent/building-government-20-filled";
	import FluentNewspaper20Filled from "~icons/fluent/news-20-filled";
	import FluentFactory20Filled from "~icons/fluent/building-factory-20-filled";
	import FluentMoney20Filled from "~icons/fluent/money-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentArrowRight20Filled from "~icons/fluent/arrow-right-20-filled";
	import { Button } from "#lib/component/ui/index.js";

	let { data } = $props();
	const motion = $derived(prefersReducedMotion.current ? 0 : 1);

	const levers = [
		{
			icon: FluentBuildingGovernment20Filled,
			title: "Politics",
			line: "Put your people into office and write the rules yourself.",
			wrapClass: "bg-politics-bg/15 border border-politics/30",
			iconClass: "text-politics"
		},
		{
			icon: FluentShield20Filled,
			title: "Force",
			line: "Keep battalions, fleets and commanders who can make a point.",
			wrapClass: "bg-error/12 border border-error/30",
			iconClass: "text-error"
		},
		{
			icon: FluentFactory20Filled,
			title: "Money",
			line: "Companies, factories and markets — the reservoir everything else draws from.",
			wrapClass: "bg-positive-bg/18 border border-positive/30",
			iconClass: "text-positive"
		},
		{
			icon: FluentNewspaper20Filled,
			title: "Influence",
			line: "Papers, intelligence and reputation decide what people believe before they decide what to do.",
			wrapClass: "bg-primary/12 border border-primary/35",
			iconClass: "text-primary-fg"
		}
	];
</script>

<svelte:head>
	<title>{"An Inheritance · PsyOps"}</title>
</svelte:head>

<div class="w-full max-w-4xl space-y-8" in:fade={{ duration: 300 * motion }}>
	<div class="space-y-5 text-center" in:fly={{ y: -20 * motion, duration: 600 * motion, delay: 80 * motion }}>
		<div class="flex justify-center">
			<div class="panel flex size-24 animate-float items-center justify-center rounded-sm">
				<img src="/logo.svg" alt="PsyOps" class="size-14" />
			</div>
		</div>
		<p class="font-mono text-[11px] tracking-[0.28em] text-fg-muted uppercase">The reading of the will</p>
		<h1 class="font-serif text-4xl leading-tight text-heading text-balance sm:text-5xl">
			You inherited more than money.
		</h1>
		<div class="mx-auto max-w-2xl space-y-3 text-left font-serif text-[1.0625rem] leading-relaxed text-fg-body">
			<p>
				Your uncle is dead, and the lawyers have finished reading the will. There is a large account in your name, a
				vault of contracts nobody has seen, and a network of people who used to take his calls and now wait for yours.
			</p>
			<p>
				He built his position the old way: a seat in the right room, an order signed at the right hour, a factory on the
				right river, and a headline planted at the right moment. The four levers are yours now. The question is no
				longer whether you can afford to act — it is which lever to pull first.
			</p>
		</div>
	</div>

	<section aria-labelledby="levers-heading" in:fly={{ y: 20 * motion, duration: 500 * motion, delay: 240 * motion }}>
		<h2 id="levers-heading" class="section-title mb-3">The four levers of power</h2>
		<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
			{#each levers as lever, i}
				<div class="panel animate-soft-in min-w-0 space-y-2 rounded-sm p-5" style="--rise-delay: {i * 70}ms">
					<div class="flex size-11 items-center justify-center rounded-sm {lever.wrapClass}">
						<lever.icon class="size-5 {lever.iconClass}" />
					</div>
					<h3 class="section-title">{lever.title}</h3>
					<p class="text-sm leading-relaxed text-fg-soft break-words">{lever.line}</p>
				</div>
			{/each}
		</div>
	</section>

	<div
		class="panel-muted flex items-start gap-3 rounded-sm p-4 text-sm text-fg-soft"
		in:fly={{ y: 20 * motion, duration: 500 * motion, delay: 420 * motion }}
	>
		<FluentMoney20Filled class="mt-0.5 size-5 shrink-0 text-positive" />
		<p class="min-w-0 break-words">
			<strong class="text-fg">In the account:</strong>
			{data.startingBalance?.toLocaleString() ?? "a great deal"} credits, a residence of your choosing, and the family name
			— for better or worse.
		</p>
	</div>

	<div class="space-y-3 text-center" in:fly={{ y: 20 * motion, duration: 500 * motion, delay: 560 * motion }}>
		<Button href="/welcome/create" size="lg" iconRight={FluentArrowRight20Filled} class="w-full sm:w-auto">
			Take the inheritance
		</Button>
		<p class="text-sm text-fg-muted">
			Choose where you live and what your name means. The rest can be learned in the field.
		</p>
	</div>
</div>
