<!-- Table of contents for the long About pages (Terms, Privacy).
     `variant="rail"` is the sticky desktop column; `variant="inline"` is the
     collapsible sheet shown above the text on small screens. -->
<script lang="ts">
	import { onDestroy, onMount } from "svelte";
	import FluentChevronDown20Filled from "~icons/fluent/chevron-down-20-filled";

	interface Item {
		id: string;
		title: string;
	}

	interface Props {
		items: Item[];
		variant?: "rail" | "inline";
		label?: string;
	}

	let { items, variant = "rail", label = "On this page" }: Props = $props();

	let activeId = $state("");
	let observer: IntersectionObserver | null = null;

	onMount(() => {
		const els = items.map((item) => document.getElementById(item.id)).filter((el): el is HTMLElement => el !== null);
		if (els.length === 0) return;

		observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (entry.isIntersecting) activeId = (entry.target as HTMLElement).id;
				}
			},
			{ rootMargin: "-15% 0px -70% 0px", threshold: 0 }
		);
		for (const el of els) observer.observe(el);
	});

	onDestroy(() => observer?.disconnect());
</script>

{#snippet list()}
	<ul class="space-y-0.5 border-l border-line/15">
		{#each items as item (item.id)}
			<li>
				<a
					href="#{item.id}"
					aria-current={activeId === item.id ? "location" : undefined}
					class="-ml-px block border-l-2 py-1.5 pr-2 pl-3 text-xs leading-snug transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none {activeId ===
					item.id
						? 'border-primary bg-primary/5 text-primary-fg'
						: 'border-transparent text-fg-muted hover:border-line/40 hover:text-fg'}"
				>
					{item.title}
				</a>
			</li>
		{/each}
	</ul>
{/snippet}

{#if variant === "rail"}
	<nav aria-label={label} class="hidden lg:block">
		<div class="panel sticky top-4 rounded-sm p-3">
			<p class="section-title px-2 text-[10px] uppercase tracking-[0.16em]">{label}</p>
			<div class="mt-2">{@render list()}</div>
		</div>
	</nav>
{:else}
	<details class="panel group rounded-sm px-3 py-2 lg:hidden">
		<summary
			class="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-medium text-fg-muted [&::-webkit-details-marker]:hidden"
		>
			{label} · {items.length}
			<FluentChevronDown20Filled class="size-3.5 transition-transform group-open:rotate-180" />
		</summary>
		<div class="mt-2 pb-1">{@render list()}</div>
	</details>
{/if}
