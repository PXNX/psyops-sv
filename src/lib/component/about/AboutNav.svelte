<!-- Tab strip linking the About pages, shown at the top of each of them. -->
<script lang="ts">
	import { page } from "$app/state";

	const items = [
		{ href: "/settings", label: "Settings" },
		{ href: "/changelog", label: "Changelog" },
		{ href: "/settings/licenses", label: "Licenses" },
		{ href: "/settings/support", label: "Support" },
		{ href: "/settings/terms", label: "Terms" },
		{ href: "/settings/privacy", label: "Privacy" }
	];

	const path = $derived(page.url.pathname);
</script>

<nav aria-label="About pages" class="-mx-1 overflow-x-auto border-b border-line/15 px-1">
	<ul class="flex w-max min-w-full items-center gap-5">
		{#each items as item (item.href)}
			{const isActive = $derived(path === item.href)}
			<li>
				<a
					href={item.href}
					aria-current={isActive ? "page" : undefined}
					class="-mb-px block border-b-2 py-2.5 text-sm whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none {isActive
						? 'border-primary font-medium text-heading'
						: 'border-transparent text-fg-muted hover:text-fg'}"
				>
					{item.label}
				</a>
			</li>
		{/each}
	</ul>
</nav>
