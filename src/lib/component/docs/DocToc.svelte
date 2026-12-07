<!-- Table of contents for a guide. Rebuilds after every navigation (the docs
     layout survives page changes), tracks the section in view, and doubles as
     a collapsible sheet on small screens. -->
<script lang="ts">
	import { afterNavigate } from "$app/navigation";
	import { onDestroy } from "svelte";
	import FluentChevronDown20Filled from "~icons/fluent/chevron-down-20-filled";

	interface Props {
		variant?: "rail" | "inline";
		label?: string;
	}

	let { variant = "rail", label = "On this page" }: Props = $props();

	interface Heading {
		id: string;
		text: string;
		level: number;
	}

	let headings = $state<Heading[]>([]);
	let activeId = $state("");
	let observer: IntersectionObserver | null = null;
	let details: HTMLDetailsElement | undefined = $state();

	function slugify(text: string): string {
		return (
			text
				.toLowerCase()
				.replace(/[^a-z0-9äöüß]+/g, "-")
				.replace(/^-|-$/g, "")
				.slice(0, 64) || "section"
		);
	}

	afterNavigate(() => {
		observer?.disconnect();
		observer = null;
		activeId = "";
		headings = [];

		const article = document.querySelector("article[data-doc-content]");
		if (!article) return;

		const els = Array.from(article.querySelectorAll("h2, h3")) as HTMLElement[];
		const used = new Set<string>();
		headings = els
			.filter((el) => (el.textContent ?? "").trim().length > 0)
			.map((el) => {
				if (!el.id) {
					const base = slugify(el.textContent ?? "");
					let id = base;
					let n = 2;
					while (used.has(id)) id = `${base}-${n++}`;
					el.id = id;
				}
				used.add(el.id);
				return { id: el.id, text: (el.textContent ?? "").trim(), level: el.tagName === "H3" ? 3 : 2 };
			});

		if (els.length === 0) return;
		observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) {
					if (entry.isIntersecting) activeId = (entry.target as HTMLElement).id;
				}
			},
			{ rootMargin: "-10% 0px -70% 0px", threshold: 0 }
		);
		for (const el of els) observer.observe(el);
	});

	onDestroy(() => observer?.disconnect());
</script>

{#snippet links()}
	<ul class="space-y-0.5 border-l border-line/20">
		{#each headings as heading (heading.id)}
			<li>
				<a
					href="#{heading.id}"
					aria-current={activeId === heading.id ? "location" : undefined}
					onclick={() => variant === "inline" && details?.removeAttribute("open")}
					class="-ml-px block border-l-2 py-1.5 pr-2 transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none {heading.level ===
					3
						? 'pl-5 text-xs'
						: 'pl-3'} {activeId === heading.id
						? 'border-primary bg-primary/5 text-primary-fg'
						: 'border-transparent text-fg-muted hover:border-line/40 hover:text-fg'}"
				>
					{heading.text}
				</a>
			</li>
		{/each}
	</ul>
{/snippet}

{#if headings.length > 1}
	{#if variant === "rail"}
		<nav class="text-sm" aria-label={label}>
			<div class="section-title mb-2 text-[10px] uppercase tracking-[0.16em]">{label}</div>
			{@render links()}
		</nav>
	{:else}
		<details bind:this={details} class="panel group rounded-sm px-3 py-2 xl:hidden">
			<summary
				class="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-medium text-fg-muted [&::-webkit-details-marker]:hidden"
			>
				<span>{label} · {headings.length}</span>
				<FluentChevronDown20Filled class="size-3.5 shrink-0 transition-transform group-open:rotate-180" />
			</summary>
			<div class="mt-2 pb-1 text-sm">{@render links()}</div>
		</details>
	{/if}
{/if}
