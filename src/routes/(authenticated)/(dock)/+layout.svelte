<!-- The command console shell: top bar, icon rail and status bar on wide
     screens; a flat bottom bar on phones. Layout is pure Tailwind utilities on
     top of daisyUI components (btn, menu, dropdown, progress), so there is no
     component-level CSS to keep in sync. -->
<script lang="ts">
	import FluentChartMultiple from "~icons/fluent/chart-multiple-24-regular";
	import FluentMap from "~icons/fluent/map-24-regular";
	import FluentNews from "~icons/fluent/news-24-regular";
	import FluentBuildingFactory from "~icons/fluent/building-factory-24-regular";
	import FluentShield from "~icons/fluent/shield-24-regular";
	import FluentContactCard from "~icons/fluent/contact-card-24-regular";
	import FluentMail from "~icons/fluent/mail-24-regular";
	import FluentCalendar from "~icons/fluent/calendar-ltr-24-regular";
	import FluentSearch from "~icons/fluent/search-20-regular";
	import OnboardingSheet from "#lib/component/OnboardingSheet.svelte";
	import AideDeCamp from "#lib/component/AideDeCamp.svelte";
	import CareerChip from "#lib/component/career/CareerChip.svelte";
	import CommandPalette from "#lib/component/CommandPalette.svelte";
	import InstallPrompt from "#lib/component/InstallPrompt.svelte";
	import LinkLamp from "#lib/component/live/LinkLamp.svelte";
	import PresenceStack from "#lib/component/live/PresenceStack.svelte";
	import WorldTicker from "#lib/component/live/WorldTicker.svelte";
	import { liveTopic, pageTopic } from "#lib/config/game/live.config.js";
	import { live, onLive, refreshPageGently, refreshSoon } from "#lib/live.svelte.js";
	import { settings } from "#lib/settings.svelte.js";
	import { toast } from "#lib/ui/toast.svelte.js";
	import { APP_SECTIONS } from "#lib/config/sections.js";
	import { navigating, page } from "$app/state";
	import { afterNavigate } from "$app/navigation";
	import { gameDate } from "#lib/utils/game-time.js";
	import { dtg } from "#lib/utils/dtg.js";
	import { onMount } from "svelte";

	const { children, data } = $props();

	// The dock is a handful of entry points, not an index of the app:
	// everything else is reached from the pages that own it, the Overview
	// carries a directory, and Cmd/Ctrl+K searches every section.
	const DOCK_ICONS: Record<string, typeof FluentMap> = {
		"/": FluentChartMultiple,
		"/map": FluentMap,
		"/posts": FluentNews,
		"/production": FluentBuildingFactory,
		"/training": FluentShield
	};
	type NavItem = { href: string; icon: typeof FluentMap; label: string };
	// No account (shouldn't happen behind the authenticated layout) falls
	// back to settings rather than a broken profile link.
	const profileHref = $derived(data.account ? "/user/" + data.account.id : "/settings");
	const navItems: NavItem[] = $derived([
		...APP_SECTIONS.filter((s) => s.dock).map((s) => ({
			href: s.href,
			label: s.label,
			icon: DOCK_ICONS[s.href] ?? FluentMap
		})),
		{ href: profileHref, icon: FluentContactCard, label: "Profile" }
	]);

	let paletteOpen = $state(false);
	const paletteItems = $derived([
		...APP_SECTIONS.map((s) => ({ href: s.href, label: s.label })),
		{ href: profileHref, label: "Profile" }
	]);

	const isActive = (href: string) => {
		if (href === "/") return page.url.pathname === "/";
		return page.url.pathname === href || page.url.pathname.startsWith(href + "/");
	};

	// "PSYOPS / STATE" - the first path segment names the section.
	const section = $derived(page.url.pathname.split("/")[1]?.replace(/-/g, " ") || "overview");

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
			if (event.kind === "typing" || event.kind === "cheer" || event.kind === "ping") return;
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

{#if navigating.to}
	<!-- Non-blocking progress hint: the outgoing page stays visible and
	     interactive while the next one loads. -->
	<progress class="progress progress-primary fixed inset-x-0 top-0 z-50 h-0.5 w-full" aria-hidden="true"></progress>
{/if}

<div class="flex h-dvh flex-col overflow-hidden">
	<header
		class="z-40 flex min-h-[calc(2.75rem+env(safe-area-inset-top))] min-w-0 items-center gap-3 border-b border-line/15 bg-surface-2 px-3 [padding-top:env(safe-area-inset-top)] md:px-4"
	>
		<a href="/" class="tap-target flex min-w-0 items-center gap-2">
			<span class="size-2 rounded-full bg-primary shadow-[0_0_8px_var(--color-primary)]" aria-hidden="true"></span>
			<span class="text-sm font-semibold tracking-[0.3em] text-fg">PSYOPS</span>
			<span class="hidden text-fg-faint sm:inline">/</span>
			<span class="hidden truncate text-xs uppercase tracking-[0.2em] text-fg-muted sm:inline">{section}</span>
		</a>
		<div class="ml-auto flex items-center gap-1">
			<!-- Wide screens get a visible entry point for the palette. -->
			<button
				type="button"
				class="btn btn-ghost btn-sm mr-1 hidden items-center gap-2 md:inline-flex"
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
				class="data flex items-center gap-1 text-[11px] whitespace-nowrap text-fg-muted sm:text-xs"
				title="{gameDate(now)} - the game calendar runs one year per real week"
			>
				<FluentCalendar class="hidden size-4 sm:block" aria-hidden="true" />
				{dtg(now)}
			</span>
			<InstallPrompt />
			{#if data.career && selfId}
				<CareerChip career={data.career} {selfId} name={data.profile?.name ?? "The commander"} />
			{/if}
			<AideDeCamp />
			<a
				href="/inbox"
				class="btn btn-ghost btn-square btn-sm relative"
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

	<div class="flex min-h-0 flex-1 flex-col-reverse md:flex-row">
		<!-- Dock targets are the most common destinations: preload the code of
		     the ones currently on screen so a tap only waits for data. "viewport"
		     (not "eager") skips the links hidden in the phone More menu. -->
		<nav
			class="fixed inset-x-0 bottom-0 z-40 flex items-stretch justify-around border-t border-line/15 bg-surface-2 pb-[env(safe-area-inset-bottom)] md:static md:inset-auto md:min-h-0 md:w-[4.5rem] md:flex-col md:justify-start md:gap-0.5 md:overflow-y-auto md:border-t-0 md:border-r md:py-2 md:pb-2 [scrollbar-width:none]"
			data-sveltekit-preload-code="viewport"
			aria-label="Main"
		>
			{#each navItems as item (item.href)}
				{const active = $derived(isActive(item.href))}
				<a
					href={item.href}
					class="press-spring relative flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-fg-muted transition-colors hover:text-fg md:mx-1.5 md:h-12 md:flex-none md:rounded-sm md:hover:bg-surface-7 {active
						? 'text-primary-fg md:bg-primary/12'
						: ''}"
					title={item.label}
					aria-current={active ? "page" : undefined}
				>
					{#if active}
						<span
							class="absolute inset-x-1/4 top-0 h-0.5 bg-primary md:inset-x-auto md:inset-y-2 md:left-0 md:h-auto md:w-0.5"
							aria-hidden="true"
						></span>
					{/if}
					<item.icon class="size-5" />
					<span class="max-w-full truncate text-[10px] font-medium tracking-tight">{item.label}</span>
				</a>
			{/each}
		</nav>

		<main
			bind:this={mainEl}
			class="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto overscroll-contain pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0"
		>
			{@render children()}
		</main>
	</div>

	<footer
		class="hidden items-center gap-4 border-t border-line/15 bg-surface-2 px-4 text-[11px] tracking-wider text-fg-muted uppercase md:flex"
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

{#if data.needsOnboarding && data.onboardingStep != null}
	<OnboardingSheet onboardingStep={data.onboardingStep} profile={data.profile} residence={data.residence} />
{/if}

<CommandPalette bind:open={paletteOpen} items={paletteItems} />
