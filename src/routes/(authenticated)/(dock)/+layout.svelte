<!-- The command console shell: top bar, icon rail and status bar on wide
     screens; a flat bottom bar on phones. Layout is pure Tailwind utilities on
     top of daisyUI components (btn, menu, dropdown, progress), so there is no
     component-level CSS to keep in sync. -->
<script lang="ts">
	import FluentChartMultiple from "~icons/fluent/chart-multiple-24-regular";
	import FluentMap from "~icons/fluent/map-24-regular";
	import FluentEye from "~icons/fluent/eye-tracking-24-regular";
	import FluentIncognito from "~icons/fluent/incognito-24-regular";
	import FluentNews from "~icons/fluent/news-24-regular";
	import FluentChat from "~icons/fluent/chat-multiple-24-regular";
	import FluentDataTrending from "~icons/fluent/data-trending-24-regular";
	import FluentMoney from "~icons/fluent/money-20-filled";
	import FluentShield from "~icons/fluent/shield-20-filled";
	import FluentHeart from "~icons/fluent/heart-20-regular";
	import FluentTarget from "~icons/fluent/target-24-regular";
	import FluentGlobeShield from "~icons/fluent/globe-shield-20-filled";
	import FluentBuildingFactory from "~icons/fluent/building-factory-24-regular";
	import FluentContactCard from "~icons/fluent/contact-card-24-regular";
	import FluentTrophy from "~icons/fluent/trophy-20-regular";
	import FluentBox from "~icons/fluent/box-24-regular";
	import FluentMail from "~icons/fluent/mail-24-regular";
	import FluentGrid from "~icons/fluent/grid-24-regular";
	import FluentBook from "~icons/fluent/book-24-regular";
	import FluentCalendar from "~icons/fluent/calendar-ltr-24-regular";
	import OnboardingSheet from "#lib/component/OnboardingSheet.svelte";
	import AideDeCamp from "#lib/component/AideDeCamp.svelte";
	import { navigating, page } from "$app/state";
	import { afterNavigate } from "$app/navigation";
	import { gameDate } from "#lib/utils/game-time.js";
	import { onMount } from "svelte";

	const { children, data } = $props();

	// `mobile`: in the phone bottom bar. `more`: in the phone More menu -
	// only for sections a phone cannot reach from another page.
	// `group`: the rail cluster heading on wide screens.
	type NavItem = {
		href: string;
		icon: typeof FluentMap;
		label: string;
		group: string;
		mobile?: boolean;
		more?: boolean;
	};
	const navItems: NavItem[] = $derived([
		{ href: "/", icon: FluentChartMultiple, label: "Overview", group: "Command", mobile: true },
		{ href: "/chronicle", icon: FluentBook, label: "Chronicle", group: "Command", mobile: true },
		{ href: "/map", icon: FluentMap, label: "Map", group: "Command", mobile: true },
		{ href: "/intel", icon: FluentEye, label: "Intel", group: "Command" },
		{ href: "/ops", icon: FluentIncognito, label: "Ops", group: "Command" },
		{ href: "/posts", icon: FluentNews, label: "Posts", group: "World", mobile: true },
		{ href: "/chat", icon: FluentChat, label: "Comms", group: "World" },
		{ href: "/market", icon: FluentDataTrending, label: "Market", group: "World" },
		{ href: "/civic", icon: FluentHeart, label: "Patronage", group: "World" },
		{ href: "/supply", icon: FluentBox, label: "Supply", group: "Forces", more: true },
		{ href: "/armaments", icon: FluentShield, label: "Armaments", group: "Forces", more: true },
		{ href: "/training", icon: FluentTarget, label: "Forces", group: "Forces", mobile: true },
		{ href: "/domains", icon: FluentGlobeShield, label: "Domains", group: "Forces" },
		{ href: "/production", icon: FluentBuildingFactory, label: "Production", group: "Forces", mobile: true },
		{ href: "/bonds", icon: FluentMoney, label: "Bonds", group: "Forces", more: true },
		{ href: "/seasons", icon: FluentTrophy, label: "Seasons", group: "Forces", more: true },
		{ href: "/user/" + data.account.id, icon: FluentContactCard, label: "Profile", group: "You", mobile: true }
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
	const utc = $derived(now.toISOString().slice(11, 19));
	const date = $derived(now.toISOString().slice(0, 10));

	let mainEl: HTMLElement | undefined;
	let moreEl: HTMLDetailsElement | undefined;

	const moreItems = $derived(navItems.filter((item) => item.more));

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
		moreEl?.removeAttribute("open");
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

<div class="flex h-dvh flex-col">
	<header
		class="z-40 flex min-h-[calc(2.75rem+env(safe-area-inset-top))] min-w-0 items-center gap-3 border-b border-line/15 bg-surface-2 px-3 [padding-top:env(safe-area-inset-top)] md:px-4"
	>
		<a href="/" class="flex min-w-0 items-center gap-2">
			<span class="size-2 rounded-full bg-primary shadow-[0_0_8px_var(--color-primary)]" aria-hidden="true"></span>
			<span class="text-sm font-semibold tracking-[0.3em] text-fg">PSYOPS</span>
			<span class="text-fg-faint">/</span>
			<span class="truncate text-xs uppercase tracking-[0.2em] text-fg-muted">{section}</span>
		</a>
		<div class="ml-auto flex items-center gap-1">
			<!-- Game date, always: the world calendar runs one year per real week. -->
			<span
				class="data flex items-center gap-1 text-[11px] whitespace-nowrap text-fg-muted sm:text-xs"
				title="Game date - one real week is one game year"
			>
				<FluentCalendar class="hidden size-4 sm:block" aria-hidden="true" />
				{gameDate(now)}
			</span>
			<!-- The phone bar has no status footer, so the clock rides up here. -->
			<span class="data ml-1 text-xs text-fg-muted md:hidden">{utc}</span>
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
			<details class="dropdown dropdown-end md:hidden" bind:this={moreEl}>
				<summary class="btn btn-ghost btn-square btn-sm list-none" aria-label="More sections">
					<FluentGrid class="size-5" />
				</summary>
				<ul class="dropdown-content menu z-50 mt-2 w-52 rounded-sm border border-line/15 bg-surface-2 p-1 shadow-2xl">
					{#each moreItems as item (item.href)}
						<li>
							<a
								href={item.href}
								class="gap-2 text-sm"
								class:menu-active={isActive(item.href)}
								aria-current={isActive(item.href) ? "page" : undefined}
							>
								<item.icon class="size-5" />
								<span>{item.label}</span>
							</a>
						</li>
					{/each}
				</ul>
			</details>
		</div>
	</header>

	<div class="flex min-h-0 flex-1 flex-col-reverse md:flex-row">
		<!-- Dock targets are the most common destinations: preload the code of
		     the ones currently on screen so a tap only waits for data. "viewport"
		     (not "eager") skips the links hidden in the phone More menu. -->
		<nav
			class="z-40 flex min-w-0 items-stretch justify-around border-t border-line/15 bg-surface-2 pb-[env(safe-area-inset-bottom)] md:min-h-0 md:w-[4.5rem] md:flex-col md:justify-start md:gap-0.5 md:overflow-y-auto md:border-t-0 md:border-r md:py-2 md:pb-2 [scrollbar-width:none]"
			data-sveltekit-preload-code="viewport"
			aria-label="Main"
		>
			{#each navItems as item, i (item.href)}
				{@const active = isActive(item.href)}
				{@const display = item.mobile ? "flex" : "hidden md:flex"}
				{#if item.group !== navItems[i - 1]?.group}
					<!-- Rail cluster heading; the phone bar stays a flat row. -->
					<div
						class="hidden w-full px-1 pb-0.5 text-center text-[9px] font-bold tracking-[0.14em] text-fg-faint/80 uppercase select-none md:block {i ===
						0
							? 'pt-0'
							: 'pt-2'}"
						aria-hidden="true"
					>
						{item.group}
					</div>
				{/if}
				<a
					href={item.href}
					class="press-spring relative h-14 flex-1 flex-col items-center justify-center gap-0.5 text-fg-muted transition-colors hover:text-fg md:mx-1.5 md:h-12 md:flex-none md:rounded-sm md:hover:bg-surface-7 {display} {active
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
					<span class="max-w-full truncate text-[10px] font-medium tracking-wide">{item.label}</span>
				</a>
			{/each}
		</nav>

		<main bind:this={mainEl} class="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto">
			{@render children()}
		</main>
	</div>

	<footer
		class="hidden items-center gap-4 border-t border-line/15 bg-surface-2 px-4 text-[11px] tracking-wider text-fg-muted uppercase md:flex"
	>
		<span class="flex items-center gap-1.5">
			<span class="size-1.5 animate-pulse rounded-full bg-positive" aria-hidden="true"></span>
			LINK OK
		</span>
		{#if data.residence?.stateName}
			<span class="truncate">AO · {data.residence.stateName}</span>
		{/if}
		<span class="data ml-auto">{date}</span>
		<span class="data text-fg">{utc} UTC</span>
	</footer>
</div>

{#if data.needsOnboarding && data.onboardingStep != null}
	<OnboardingSheet onboardingStep={data.onboardingStep} profile={data.profile} residence={data.residence} />
{/if}
