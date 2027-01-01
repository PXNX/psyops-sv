<!-- Index tabs of the bound document set linking the About pages, shown at
     the top of each of them. -->
<script lang="ts">
	import { page } from "$app/state";

	const items = [
		{ href: "/", label: "Back to game" },
		{ href: "/settings", label: "Settings" },
		{ href: "/changelog", label: "Changelog" },
		{ href: "/licenses", label: "Licenses" },
		{ href: "/support", label: "Support" },
		{ href: "/terms", label: "Terms" },
		{ href: "/privacy", label: "Privacy" }
	];

	const path = $derived(page.url.pathname);
</script>

<nav aria-label="About pages" class="-mx-1 overflow-x-auto border-b border-line/15 px-1">
	<ul class="flex w-max min-w-full items-end gap-1">
		{#each items as item, i (item.href)}
			{const isActive = $derived(path === item.href)}
			<li>
				<a
					href={item.href}
					aria-current={isActive ? "page" : undefined}
					class="tap-target -mb-px block rounded-t-sm border border-b-0 px-3 py-2 font-mono text-[11px] tracking-[0.12em] whitespace-nowrap uppercase transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none {isActive
						? 'border-line/25 bg-surface-4 text-fg'
						: 'border-line/10 bg-surface-2 text-fg-muted hover:border-line/20 hover:text-fg'}"
				>
					<span class="mr-1 text-[9px] text-fg-faint">{String(i + 1).padStart(2, "0")}</span>{item.label}
				</a>
			</li>
		{/each}
	</ul>
</nav>
