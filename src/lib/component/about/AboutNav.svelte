<!-- Cross-links between the About pages, one strip under every header. -->
<script lang="ts">
	import { page } from "$app/state";
	import FluentDocument20Filled from "~icons/fluent/document-20-filled";
	import FluentDocumentText20Filled from "~icons/fluent/document-text-20-filled";
	import FluentPersonShield24Regular from "~icons/fluent/person-shield-24-regular";
	import FluentCertificate20Filled from "~icons/fluent/certificate-20-filled";
	import FluentChat20Filled from "~icons/fluent/chat-20-filled";
	import FluentHistory20Filled from "~icons/fluent/history-20-filled";

	const items = [
		{ href: "/about", label: "Overview", icon: FluentDocument20Filled },
		{ href: "/about/terms", label: "Terms", icon: FluentDocumentText20Filled },
		{ href: "/about/privacy", label: "Privacy", icon: FluentPersonShield24Regular },
		{ href: "/about/licenses", label: "Licenses", icon: FluentCertificate20Filled },
		{ href: "/about/support", label: "Support", icon: FluentChat20Filled },
		{ href: "/changelog", label: "Changelog", icon: FluentHistory20Filled }
	];

	const path = $derived(page.url.pathname);
	const active = (href: string) => (href === "/about" ? path === "/about" : path === href);
</script>

<nav aria-label="About pages" class="-mx-1 overflow-x-auto px-1">
	<ul class="flex w-max min-w-full items-center gap-1.5 py-0.5">
		{#each items as item (item.href)}
			{@const isActive = active(item.href)}
			<li>
				<a
					href={item.href}
					aria-current={isActive ? "page" : undefined}
					class="tap-target inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none {isActive
						? 'border-primary/35 bg-primary/12 text-primary-fg'
						: 'border-line/15 bg-surface-2/60 text-fg-muted hover:border-line/30 hover:text-fg'}"
				>
					<item.icon class="size-3.5 shrink-0" />
					{item.label}
				</a>
			</li>
		{/each}
	</ul>
</nav>
