<!-- The command console shell: grouped sidebar navigation on wide screens, an
     icon rail on tablets, and a compact bottom bar with a full navigation
     sheet on phones. The top bar carries the breadcrumb, search, clock and
     the player's live controls; the footer carries the status wire. -->
<script lang="ts">
	import FluentMail from "~icons/fluent/mail-24-regular";
	import FluentCalendar from "~icons/fluent/calendar-ltr-24-regular";
	import FluentSearch from "~icons/fluent/search-20-regular";
	import FluentMenu from "~icons/fluent/line-horizontal-3-24-regular";
	import FluentGrid from "~icons/fluent/grid-24-regular";
	import OnboardingSheet from "#lib/component/OnboardingSheet.svelte";
	import AideDeCamp from "#lib/component/AideDeCamp.svelte";
	import CareerChip from "#lib/component/career/CareerChip.svelte";
	import CommandPalette from "#lib/component/CommandPalette.svelte";
	import InstallPrompt from "#lib/component/InstallPrompt.svelte";
	import LinkLamp from "#lib/component/live/LinkLamp.svelte";
	import PresenceStack from "#lib/component/live/PresenceStack.svelte";
	import WorldTicker from "#lib/component/live/WorldTicker.svelte";
	import AppNav from "#lib/component/shell/AppNav.svelte";
	import NavSheet from "#lib/component/shell/NavSheet.svelte";
	import { navIcon } from "#lib/component/shell/nav-icons.js";
	import { buttonClass } from "#lib/component/ui/index.js";
	import { liveTopic, pageTopic } from "#lib/config/game/live.config.js";
	import { live, onLive, refreshPageGently, refreshSoon } from "#lib/live.svelte.js";
	import { settings } from "#lib/settings.svelte.js";
	import { toast } from "#lib/ui/toast.svelte.js";
	import {
		APP_NAV_GROUPS,
		APP_SECTIONS,
		APP_STAFF_NAV,
		DOCK_HREFS,
		findNavItem,
		sectionLabelFor,
		type AppNavGroup,
		type AppNavItem,
		type AppSection
	} from "#lib/config/sections.js";
	import { navigating, page } from "$app/state";
	import { afterNavigate } from "$app/navigation";
	import { gameDate } from "#lib/utils/game-time.js";
	import { dtg } from "#lib/utils/dtg.js";
	import { onMount } from "svelte";

	const { children, data } = $props();

	// No account (shouldn't happen behind the authenticated layout) falls
	// back to settings rather than a broken profile link.
	const profileHref = $derived(data.account ? "/user/" + data.account.id : "/settings");
	const profileItem: AppNavItem = $derived({
		href: profileHref,
		label: "Profile",
		description: "Personnel file, career and decorations",
		icon: "profile",
		keywords: ["account", "me", "career"],
		aliases: ["/user"]
	});

	const role = $derived(data.account?.role ?? "user");
	const staffItems = $derived(
		role === "admin"
			? APP_STAFF_NAV
			: role === "moderator"
				? APP_STAFF_NAV.filter((item) => item.href !== "/admin")
				: []
	);

	const navGroups: AppNavGroup[] = $derived.by(() => {
		const groups = APP_NAV_GROUPS.map((group) => ({ ...group, items: [...group.items] }));
		if (staffItems.length) {
			const index = groups.findIndex((group) => group.id === "account");
			groups.splice(Math.max(0, index), 0, {
				id: "staff",
				label: "Staff",
				blurb: "Moderation and administration",
				items: staffItems
			});
		}
		return groups;
	});

	const allNavItems = $derived([...APP_SECTIONS, profileItem, ...staffItems]);

	let paletteOpen = $state(false);
	let navSheetOpen = $state(false);
	const paletteItems = $derived.by(() => {
		const items: {
			href: string;
			label: string;
			description: string;
			group: string;
			icon: AppNavItem["icon"];
			keywords?: string[];
		}[] = [];
		for (const group of navGroups) {
			const groupItems = group.id === "account" ? [profileItem, ...group.items] : group.items;
			for (const item of groupItems) {
				items.push({
					href: item.href,
					label: item.label,
					description: item.description,
					group: group.label,
					icon: item.icon,
					keywords: item.keywords
				});
			}
		}
		return items;
	});

	const dockItems = $derived(
		DOCK_HREFS.map((href) => APP_SECTIONS.find((item) => item.href === href)).filter(
			(item): item is AppSection => !!item
		)
	);

	const isActive = (href: string) => {
		if (href === "/") return page.url.pathname === "/";
		return page.url.pathname === href || page.url.pathname.startsWith(href + "/");
	};
	const isNavItemActive = (item: AppSection) => [item.href, ...(item.aliases ?? [])].some((href) => isActive(href));
	const anyDockActive = $derived(dockItems.some(isNavItemActive));

	// "PSYOPS / FORCES" - the destination that owns the current path.
	const section = $derived(sectionLabelFor(page.url.pathname, allNavItems));
	const currentNavItem = $derived(findNavItem(page.url.pathname, allNavItems));

	// Live UTC clock for the bar, like any ops console.
	let now = $state(new Date());
	onMount(() => {
		const t = setInterval(() => (now = new Date()), 1000);
		return () => clearInterval(t);
	});
	let mainEl: HTMLElement | undefined;

	// One live link per tab, opened here and shared by every page.
	const selfId = $derived(data.account?.id ?? null);
	onMount(() => {
		settings.hydrateAmbient();
		return live.start(selfId ? liveTopic.user(selfId) : null);
	});

	// Whatever another player does on this page shows up here too.
	onLive(
		() => pageTopic(page.url.pathname),
		(event) => {
			if (["typing", "cheer", "ping", "muster", "reaction"].includes(event.kind)) return;
			if (event.actorId !== selfId || !document.hasFocus()) refreshPageGently();
		}
	);
	$effect(() => live.onResync(refreshPageGently));

	// Things that concern this player reach them on any page.
	onLive(
		() => selfId && liveTopic.user(selfId),
		(event) => {
			const { with: other, name, href, text } = event.data as Record<string, string | undefined>;
			if (event.kind === "chat.message" && event.actorId !== selfId) {
				if (page.url.pathname !== `/chat/user/${other}`) {
					toast.info(`${name ?? "Someone"} sent you a message`, { href: `/chat/user/${other}` });
				}
			} else if (event.kind === "notice" && text) {
				toast.info(text, { href, duration: 8_000 });
			}
			if (event.kind === "inbox" || event.kind === "notice") refreshSoon("app:shell");
		}
	);

	function pageKeyFor(pathname: string): string {
		const seg = pathname.split("/")[1] || "";
		const map: Record<string, string> = {
			"": "overview",
			chronicle: "chronicle",
			map: "map",
			intel: "intel",
			ops: "ops",
			supply: "supply",
			posts: "posts",
			chat: "comms",
			market: "market",
			bonds: "bonds",
			armaments: "armaments",
			civic: "civic",
			training: "training",
			domains: "domains",
			production: "production",
			seasons: "seasons",
			user: "profile"
		};
		return map[seg] ?? "other";
	}

	// Activity telemetry: seconds visible per section, flushed every 15 s, on
	// hide and on navigation.
	let onNavigated: ((pathname: string) => void) | undefined;

	afterNavigate(({ to }) => {
		paletteOpen = false;
		navSheetOpen = false;
		// Honour #anchors (e.g. /newspaper/1#staff); otherwise start at the top.
		const anchor = to?.url.hash ? document.getElementById(decodeURIComponent(to.url.hash.slice(1))) : null;
		if (anchor) anchor.scrollIntoView({ block: "start" });
		else mainEl?.scrollTo({ top: 0 });
		onNavigated?.(to?.url.pathname ?? location.pathname);
	});

	onMount(() => {
		let last = Date.now();
		let pending = 0;
		let current = pageKeyFor(location.pathname);
		let pendingHits = 1; // the page we landed on
		const flush = async (force = false) => {
			const nowMs = Date.now();
			if (document.visibilityState === "visible") pending += Math.max(0, Math.round((nowMs - last) / 1000));
			last = nowMs;
			const hits = pendingHits;
			if (!force && pending < 15 && hits <= 0) return;
			const seconds = Math.min(120, pending);
			if (seconds <= 0 && hits <= 0) return;
			pending -= seconds;
			pendingHits = 0;
			try {
				await fetch("/api/telemetry/activity", {
					method: "POST",
					headers: { "content-type": "application/json" },
					keepalive: true,
					body: JSON.stringify({ pageKey: current, seconds, hits })
				});
			} catch {
				pending += seconds; // retry later
				pendingHits += hits;
			}
		};
		const onVis = () => {
			if (document.visibilityState !== "visible") void flush(true);
			else last = Date.now();
		};
		const onUnload = () => void flush(true);
		const interval = setInterval(() => void flush(false), 15000);
		document.addEventListener("visibilitychange", onVis);
		window.addEventListener("pagehide", onUnload);
		onNavigated = (pathname) => {
			void flush(true);
			current = pageKeyFor(pathname);
			pendingHits += 1;
			last = Date.now();
		};
		return () => {
			onNavigated = undefined;
			clearInterval(interval);
			document.removeEventListener("visibilitychange", onVis);
			window.removeEventListener("pagehide", onUnload);
			void flush(true);
		};
	});
</script>

<!-- Let keyboard and screen-reader users jump past the shell navigation. -->
<a
	href="#main-content"
	class="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[6000] focus:rounded-sm focus:border focus:border-primary/40 focus:bg-surface-2 focus:px-3 focus:py-2 focus:text-sm focus:text-fg"
>
	Skip to main content
</a>

{#if navigating.to}
	<!-- Non-blocking progress hint: the outgoing page stays visible and
	     interactive while the next one loads. -->
	<progress class="progress progress-primary fixed inset-x-0 top-0 z-50 h-0.5 w-full" aria-hidden="true"></progress>
{/if}

<div class="flex h-dvh flex-col overflow-clip bg-surface-1">
	<header
		class="z-40 flex min-h-[calc(2.75rem+env(safe-area-inset-top))] min-w-0 items-center gap-2 border-b border-line/15 bg-surface-2 px-2 [padding-top:env(safe-area-inset-top)] sm:gap-3 sm:px-3 md:px-4"
	>
		<button
			type="button"
			class={buttonClass({ variant: "ghost", size: "sm", shape: "square", class: "tap-target md:hidden" })}
			aria-label="Open navigation menu"
			aria-haspopup="dialog"
			aria-expanded={navSheetOpen}
			onclick={() => (navSheetOpen = true)}
		>
			<FluentMenu class="size-5" aria-hidden="true" />
		</button>
		<a href="/" class="tap-target flex min-w-0 items-center gap-2">
			<span class="size-2 rounded-full bg-primary" aria-hidden="true"></span>
			<span class="text-sm font-semibold tracking-[0.3em] text-fg">PSYOPS</span>
			<span class="hidden text-fg-faint sm:inline" aria-hidden="true">/</span>
			<span class="hidden truncate text-xs uppercase tracking-[0.2em] text-fg-muted sm:inline">{section}</span>
		</a>
		<div class="ml-auto flex min-w-0 items-center gap-1">
			<!-- Wide screens get a visible entry point for the palette; phones
			     reach it through the navigation sheet. -->
			<button
				type="button"
				class={buttonClass({
					variant: "ghost",
					size: "sm",
					class: "mr-1 hidden items-center gap-2 md:inline-flex"
				})}
				onclick={() => (paletteOpen = true)}
				aria-label="Search sections (Command K)"
			>
				<FluentSearch class="size-4" aria-hidden="true" />
				<span class="text-xs text-fg-muted">Search</span>
				<kbd class="kbd kbd-xs">⌘K</kbd>
			</button>
			<!-- The console's date-time, always in the top bar: NATO DTG (UTC).
			     The game calendar (one real week = one year) rides in the tooltip. -->
			<span
				class="data hidden items-center gap-1 text-[11px] whitespace-nowrap text-fg-muted sm:flex sm:text-xs"
				title="{gameDate(now)} - the game calendar runs one year per real week"
			>
				<FluentCalendar class="hidden size-4 lg:block" aria-hidden="true" />
				{dtg(now)}
			</span>
			<InstallPrompt />
			{#if data.career && selfId}
				<CareerChip career={data.career} {selfId} name={data.profile?.name ?? "The commander"} />
			{/if}
			<AideDeCamp />
			<a
				href="/inbox"
				class={buttonClass({ variant: "ghost", size: "sm", shape: "square", class: "relative" })}
				title={data.unreadInbox > 0 ? `Inbox (${data.unreadInbox} unread)` : "Inbox"}
				aria-label={data.unreadInbox > 0 ? `Inbox, ${data.unreadInbox} unread` : "Inbox"}
			>
				<FluentMail class="size-5" />
				{#if data.unreadInbox > 0}
					<span
						class="absolute -top-0.5 -right-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-red-500 px-1 text-[10px] leading-none font-bold text-white shadow-[0_0_0_2px_var(--color-surface-2)]"
						aria-hidden="true"
					>
						{data.unreadInbox > 99 ? "99+" : data.unreadInbox}
					</span>
				{/if}
			</a>
		</div>
	</header>

	<WorldTicker mode="flash" {selfId} />

	<div class="flex min-h-0 flex-1">
		<!-- The desktop sidebar starts as a compact icon rail at md and opens
		     into the labelled, grouped directory at xl. -->
		<aside
			class="hidden shrink-0 border-r border-line/15 bg-surface-2 md:flex md:w-[4.5rem] md:flex-col xl:w-52"
			aria-label="Sidebar"
		>
			<AppNav groups={navGroups} pathname={page.url.pathname} {profileHref} variant="rail" />
		</aside>

		<div class="flex min-h-0 min-w-0 flex-1 flex-col">
			<main
				id="main-content"
				tabindex="-1"
				bind:this={mainEl}
				class="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto overscroll-contain pb-[calc(3.5rem+env(safe-area-inset-bottom))] outline-none md:pb-0"
				data-section={currentNavItem?.label ?? section}
			>
				{@render children()}
			</main>

			<footer
				class="hidden shrink-0 items-center gap-4 border-t border-line/15 bg-surface-2 px-4 text-[11px] tracking-wider text-fg-muted uppercase md:flex"
			>
				<LinkLamp />
				<PresenceStack
					topic={liveTopic.online}
					label="online"
					{selfId}
					evenAlone
					above
					class="tracking-normal normal-case"
				/>
				{#if data.residence?.stateName}
					<span class="shrink-0">AO · {data.residence.stateName}</span>
				{/if}
				<WorldTicker recent={data.headlines} />
				<!-- The simulation clock: one real week is one game year. -->
				<span class="ml-auto hidden shrink-0 normal-case tracking-normal text-fg-faint lg:inline">{gameDate(now)}</span>
			</footer>
		</div>
	</div>

	<!-- Phones: five primary destinations plus the full navigation sheet. -->
	<nav
		class="fixed inset-x-0 bottom-0 z-40 flex items-stretch justify-around border-t border-line/15 bg-surface-2 pb-[env(safe-area-inset-bottom)] md:hidden"
		data-sveltekit-preload-code="viewport"
		aria-label="Main"
	>
		{#each dockItems as item (item.href)}
			{const Icon = $derived(navIcon(item.icon))}
			{const active = $derived(isNavItemActive(item))}
			<a
				href={item.href}
				class="press-spring relative flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-fg-muted transition-colors hover:text-fg {active
					? 'text-primary-fg'
					: ''}"
				title={item.label}
				aria-current={active ? "page" : undefined}
			>
				{#if active}
					<span class="absolute inset-x-1/4 top-0 h-0.5 bg-primary" aria-hidden="true"></span>
				{/if}
				<Icon class="size-5" />
				<span class="max-w-full truncate text-[10px] font-medium tracking-tight">{item.label}</span>
			</a>
		{/each}
		<button
			type="button"
			class="press-spring relative flex h-14 flex-1 flex-col items-center justify-center gap-0.5 transition-colors {!anyDockActive
				? 'text-primary-fg'
				: 'text-fg-muted hover:text-fg'}"
			aria-label="Open all sections"
			aria-haspopup="dialog"
			aria-expanded={navSheetOpen}
			onclick={() => (navSheetOpen = true)}
		>
			{#if !anyDockActive}
				<span class="absolute inset-x-1/4 top-0 h-0.5 bg-primary" aria-hidden="true"></span>
			{/if}
			<FluentGrid class="size-5" />
			<span class="max-w-full truncate text-[10px] font-medium tracking-tight">More</span>
		</button>
	</nav>
</div>

<NavSheet
	bind:open={navSheetOpen}
	groups={navGroups}
	pathname={page.url.pathname}
	{profileHref}
	onSearch={() => (paletteOpen = true)}
/>

{#if data.needsOnboarding && data.onboardingStep != null}
	<OnboardingSheet onboardingStep={data.onboardingStep} profile={data.profile} residence={data.residence} />
{/if}

<CommandPalette bind:open={paletteOpen} items={paletteItems} />
