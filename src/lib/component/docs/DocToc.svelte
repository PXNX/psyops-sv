<script lang="ts">
	import { onMount } from "svelte";

	let headings = $state<{ id: string; text: string; level: number }[]>([]);
	let activeId = $state("");

	onMount(() => {
		const article = document.querySelector("article[data-doc-content]");
		if (!article) return;
		const els = Array.from(article.querySelectorAll("h2, h3")) as HTMLElement[];
		headings = els
			.filter((el) => (el.textContent ?? "").trim().length > 0)
			.map((el) => {
				if (!el.id) {
					el.id = (el.textContent ?? "")
						.toLowerCase()
						.replace(/[^a-z0-9äöüß]+/g, "-")
						.replace(/^-|-$/g, "")
						.slice(0, 64) || "section";
				}
				return { id: el.id, text: (el.textContent ?? "").trim(), level: el.tagName === "H3" ? 3 : 2 };
			});

		const obs = new IntersectionObserver(
			(entries) => {
				for (const e of entries) if (e.isIntersecting) activeId = (e.target as HTMLElement).id;
			},
			{ rootMargin: "-10% 0px -70% 0px", threshold: 0 }
		);
		els.forEach((el) => obs.observe(el));
		return () => obs.disconnect();
	});
</script>

{#if headings.length > 1}
	<nav class="text-sm" aria-label="On this page">
		<div class="section-title mb-2 text-[10px] uppercase tracking-[0.16em]">On this page</div>
		<ul class="space-y-0.5 border-l border-line/20">
			{#each headings as h (h.id)}
				<li>
					<a
						href={`#${h.id}`}
						class="block border-l-2 -ml-px py-1.5 pr-2 transition-colors {h.level === 3 ? 'pl-5 text-xs' : 'pl-3'} {activeId === h.id ? 'border-primary text-primary-fg bg-primary/5' : 'border-transparent text-fg-muted hover:text-fg hover:border-line/40'}"
					>{h.text}</a>
				</li>
			{/each}
		</ul>
	</nav>
{/if}
