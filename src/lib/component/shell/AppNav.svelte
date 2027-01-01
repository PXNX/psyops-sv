<!-- Grouped application navigation, shared by the desktop sidebar and the
     phone navigation sheet. Responsive classes turn the sidebar into an icon
     rail between md and xl, then into the full labelled panel at xl. -->
<script lang="ts">
	import type { AppNavGroup, AppNavItem } from "#lib/config/sections.js";
	import { navIcon } from "./nav-icons.js";

	interface Props {
		groups: AppNavGroup[];
		pathname: string;
		variant?: "rail" | "sheet";
		profileHref?: string;
		onNavigate?: () => void;
	}

	let { groups, pathname, variant = "rail", profileHref, onNavigate }: Props = $props();

	type DisplayGroup = AppNavGroup & { staff?: boolean };

	const displayGroups: DisplayGroup[] = $derived.by(() => {
		const result: DisplayGroup[] = [];
		for (const group of groups) {
			if (group.id !== "account" || !profileHref) {
				result.push(group);
				continue;
			}
			const profile: AppNavItem = {
				href: profileHref,
				label: "Profile",
				description: "Personnel file, career and decorations",
				icon: "profile",
				keywords: ["account", "me", "career"],
				aliases: ["/user"]
			};
			result.push({ ...group, items: [profile, ...group.items] });
		}
		return result;
	});

	function isActive(item: AppNavItem): boolean {
		const prefixes = [item.href, ...(item.aliases ?? [])];
		return prefixes.some((href) => {
			if (href === "/") return pathname === "/";
			return pathname === href || pathname.startsWith(href + "/");
		});
	}
</script>

{#if variant === "rail"}
	<nav class="flex h-full min-h-0 flex-col" aria-label="Section navigation">
		<div class="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-1.5 py-2 [scrollbar-width:thin] xl:px-3">
			{#each displayGroups as group, index (group.id)}
				{#if index > 0}
					<div class="mx-2 my-2 h-px bg-line/12 xl:mx-1" aria-hidden="true"></div>
				{/if}
				<div class="mb-1">
					<p
						class="hidden px-2.5 pb-1 pt-2 font-mono text-[9px] font-semibold tracking-[0.18em] text-fg-faint uppercase xl:block"
					>
						{group.label}
					</p>
					<ul class="space-y-0.5">
						{#each group.items as item (item.href)}
							{const Icon = $derived(navIcon(item.icon))}
							{const active = $derived(isActive(item))}
							<li>
								<a
									href={item.href}
									title={item.label}
									aria-current={active ? "page" : undefined}
									onclick={() => onNavigate?.()}
									class="press-spring group relative flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-sm px-1 text-fg-muted transition-colors hover:bg-surface-7 hover:text-fg xl:min-h-9 xl:flex-row xl:justify-start xl:gap-2.5 xl:px-2.5 {active
										? 'bg-primary/12 text-primary-fg xl:bg-primary/12'
										: ''}"
								>
									{#if active}
										<span
											class="absolute inset-x-3 top-0 h-0.5 rounded-full bg-primary xl:inset-x-auto xl:inset-y-2 xl:left-0 xl:h-auto xl:w-0.5 xl:rounded-none"
											aria-hidden="true"
										></span>
									{/if}
									<Icon class="size-5 shrink-0 {active ? 'text-primary-fg' : 'text-fg-muted group-hover:text-fg'}" />
									<span class="max-w-full truncate text-[10px] leading-tight font-medium xl:text-[13px]"
										>{item.label}</span
									>
								</a>
							</li>
						{/each}
					</ul>
				</div>
			{/each}
		</div>
	</nav>
{:else}
	<nav class="space-y-4" aria-label="All sections">
		{#each displayGroups as group (group.id)}
			<section>
				<div class="mb-1.5 flex items-baseline justify-between gap-3 px-3">
					<h2 class="section-title">{group.label}</h2>
					<span class="hidden text-[11px] text-fg-faint sm:inline">{group.blurb}</span>
				</div>
				<ul class="grid gap-1 sm:grid-cols-2">
					{#each group.items as item (item.href)}
						{const Icon = $derived(navIcon(item.icon))}
						{const active = $derived(isActive(item))}
						<li>
							<a
								href={item.href}
								aria-current={active ? "page" : undefined}
								onclick={() => onNavigate?.()}
								class="press-spring flex min-h-11 items-center gap-3 rounded-sm border px-3 py-2 transition-colors {active
									? 'border-primary/40 bg-primary/12 text-primary-fg'
									: 'border-transparent text-fg-soft hover:border-line/15 hover:bg-surface-4 hover:text-fg'}"
							>
								<span
									class="grid size-8 shrink-0 place-items-center rounded-sm border {active
										? 'border-primary/30 bg-primary/15 text-primary-fg'
										: 'border-line/12 bg-surface-4 text-fg-muted'}"
								>
									<Icon class="size-4.5" />
								</span>
								<span class="min-w-0 flex-1">
									<span class="block truncate text-sm font-medium">{item.label}</span>
									<span class="block truncate text-[11px] text-fg-muted">{item.description}</span>
								</span>
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/each}
	</nav>
{/if}
