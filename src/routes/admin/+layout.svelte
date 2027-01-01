<script lang="ts">
	import type { Snippet } from "svelte";
	import { page } from "$app/state";
	import FluentGrid20Filled from "~icons/fluent/grid-20-filled";
	import FluentMegaphone20Filled from "~icons/fluent/megaphone-20-filled";
	import FluentGift20Filled from "~icons/fluent/gift-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import FluentDataUsage20Filled from "~icons/fluent/data-usage-20-filled";
	import FluentShieldLock20Filled from "~icons/fluent/shield-lock-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import { Badge, Button } from "#lib/component/ui/index.js";
	import type { LayoutData } from "./$types";

	let { children, data }: { children: Snippet; data: LayoutData } = $props();

	const groups = [
		{
			label: "Overview",
			items: [{ href: "/admin", label: "Overview", icon: FluentGrid20Filled }]
		},
		{
			label: "Moderation",
			items: [
				{ href: "/admin/users", label: "Users & roles", icon: FluentPeople20Filled },
				{ href: "/admin/flags", label: "Content flags", icon: FluentFlag20Filled },
				{ href: "/moderation", label: "Report queue", icon: FluentShield20Filled },
				{ href: "/moderators", label: "Moderator area", icon: FluentShield20Filled }
			]
		},
		{
			label: "Operations",
			items: [
				{ href: "/admin/telemetry", label: "Telemetry", icon: FluentDataUsage20Filled },
				{ href: "/admin/broadcast", label: "Broadcast", icon: FluentMegaphone20Filled },
				{ href: "/admin/giftcode", label: "Gift codes", icon: FluentGift20Filled }
			]
		}
	];

	const isActive = (href: string) =>
		href === "/admin"
			? page.url.pathname === "/admin"
			: page.url.pathname === href || page.url.pathname.startsWith(`${href}/`);

	const badgeFor = (href: string) =>
		href === "/admin/flags" ? data.pendingFlags : href === "/moderation" ? data.pendingReports : 0;
</script>

<div class="border-b border-line/15 bg-surface-2/60 lg:sticky lg:top-0 lg:z-30 lg:bg-surface-1/95 lg:backdrop-blur-sm">
	<div class="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:gap-6">
		<a href="/admin" class="tap-target flex min-h-10 min-w-0 items-center gap-2.5 self-start lg:self-auto">
			<span
				class="grid size-8 shrink-0 place-items-center rounded-sm border border-primary/30 bg-primary/12 text-primary-fg"
			>
				<FluentShieldLock20Filled class="size-4" />
			</span>
			<span class="min-w-0">
				<span class="block font-mono text-[10px] tracking-[0.2em] text-fg-faint uppercase">Staff</span>
				<span class="block font-serif text-base leading-tight text-heading">Admin console</span>
			</span>
		</a>

		<nav aria-label="Admin sections" class="flex min-w-0 flex-1 flex-wrap items-center gap-x-5 gap-y-2">
			{#each groups as group (group.label)}
				<div class="flex min-w-0 flex-wrap items-center gap-1">
					<span class="section-title mr-1 text-[10px] tracking-[0.18em]">{group.label}</span>
					{#each group.items as item (item.href)}
						{const active = $derived(isActive(item.href))}
						{const badge = $derived(badgeFor(item.href))}
						<a
							href={item.href}
							aria-current={active ? "page" : undefined}
							class="tap-target inline-flex min-h-10 items-center gap-1.5 rounded-sm border px-2.5 py-1.5 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none {active
								? 'border-primary/40 bg-primary/15 text-primary-fg'
								: 'border-transparent text-fg-muted hover:bg-surface-5 hover:text-fg'}"
						>
							<item.icon class="size-4 shrink-0" />
							<span>{item.label}</span>
							{#if badge > 0}
								<Badge tone="red" size="xs">{badge}</Badge>
							{/if}
						</a>
					{/each}
				</div>
			{/each}
		</nav>

		<Button href="/" variant="secondary" size="sm" class="self-start lg:self-auto">Back to game</Button>
	</div>
</div>

<main id="main-content" class="min-w-0">
	{@render children()}
</main>
