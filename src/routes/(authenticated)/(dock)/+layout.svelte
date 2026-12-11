<!-- The command console shell: top bar, icon rail and status bar on wide
     screens; a flat bottom bar on phones. -->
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
	import OnboardingSheet from "#lib/component/OnboardingSheet.svelte";
	import AideDeCamp from "#lib/component/AideDeCamp.svelte";
	import { navigating, page } from "$app/state";
	import { afterNavigate } from "$app/navigation";
	import { onMount } from "svelte";
	import { fade, fly } from "svelte/transition";
	import FluentGrid from "~icons/fluent/grid-24-regular";

	const { children, data } = $props();

	// `mobile`: in the phone bottom bar. `more`: in the phone More sheet -
	// only for sections a phone cannot reach from another page.
	type NavItem = { href: string; icon: typeof FluentMap; label: string; mobile?: boolean; more?: boolean };
	const navItems: NavItem[] = $derived([
		{ href: "/", icon: FluentChartMultiple, label: "Overview", mobile: true },
		{ href: "/map", icon: FluentMap, label: "Map", mobile: true },
		{ href: "/intel", icon: FluentEye, label: "Intel" },
		{ href: "/ops", icon: FluentIncognito, label: "Ops" },
		{ href: "/supply", icon: FluentBox, label: "Supply", more: true },
		{ href: "/posts", icon: FluentNews, label: "Posts", mobile: true },
		{ href: "/chat", icon: FluentChat, label: "Comms" },
		{ href: "/market", icon: FluentDataTrending, label: "Market" },
		{ href: "/bonds", icon: FluentMoney, label: "Bonds", more: true },
		{ href: "/armaments", icon: FluentShield, label: "Armaments", more: true },
		{ href: "/civic", icon: FluentHeart, label: "Patronage" },
		{ href: "/training", icon: FluentTarget, label: "Forces", mobile: true },
		{ href: "/domains", icon: FluentGlobeShield, label: "Domains" },
		{ href: "/production", icon: FluentBuildingFactory, label: "Production", mobile: true },
		{ href: "/seasons", icon: FluentTrophy, label: "Seasons", more: true },
		{ href: "/user/" + data.account.id, icon: FluentContactCard, label: "Profile", mobile: true }
	]);

	// The main column is our scroll container, so SvelteKit's built-in scroll
	// restoration cannot see it: afterNavigate below resets it on every
	// navigation, or the next page renders mid-scroll.
	const isActive = (href: string) => {
		if (href === "/") return page.url.pathname === "/";
		return page.url.pathname === href || page.url.pathname.startsWith(href + "/");
	};

	// "PSYOPS / STATE" — the first path segment names the section.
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

	// Phones show the core destinations in the bottom bar; the few sections
	// without another link on a phone live in the "More" sheet. Everything
	// else is reached from the pages themselves (see docs/agents/route-map.md).
	let moreOpen = $state(false);
	const moreItems = $derived(navItems.filter((item) => item.more));

	function pageKeyFor(pathname: string): string {
		const seg = pathname.split("/")[1] || "";
		const map: Record<string, string> = {
			"": "overview",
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
		moreOpen = false;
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
	<div class="nav-progress" aria-hidden="true"></div>
{/if}

<div class="shell">
	<header class="topbar">
		<a href="/" class="flex items-center gap-2 min-w-0">
			<span class="size-2 rounded-full bg-primary shadow-[0_0_8px_var(--color-primary)]" aria-hidden="true"></span>
			<span class="text-sm font-semibold tracking-[0.3em] text-fg">PSYOPS</span>
			<span class="text-fg-faint">/</span>
			<span class="text-xs uppercase tracking-[0.2em] text-fg-muted truncate">{section}</span>
		</a>
		<div class="ml-auto flex items-center gap-1">
			<AideDeCamp />
			<a
				href="/inbox"
				class="topbar-btn relative"
				title={data.unreadInbox > 0 ? `Inbox (${data.unreadInbox} unread)` : "Inbox"}
				aria-label={data.unreadInbox > 0 ? `Inbox, ${data.unreadInbox} unread` : "Inbox"}
			>
				<FluentMail class="size-5" />
				{#if data.unreadInbox > 0}
					<span
						class="absolute -top-0.5 -right-0.5 grid min-w-[18px] h-[18px] place-items-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-none text-white shadow-[0_0_0_2px_var(--color-surface-2)]"
						aria-hidden="true"
					>
						{data.unreadInbox > 99 ? "99+" : data.unreadInbox}
					</span>
				{/if}
			</a>
			<button
				type="button"
				class="topbar-btn more-btn"
				aria-label="More sections"
				aria-expanded={moreOpen}
				onclick={() => (moreOpen = !moreOpen)}
			>
				<FluentGrid class="size-5" />
			</button>
		</div>
	</header>

	{#if moreOpen}
		<button
			type="button"
			class="more-scrim"
			aria-label="Close menu"
			onclick={() => (moreOpen = false)}
			transition:fade={{ duration: 150 }}
		></button>
		<nav class="more-sheet" aria-label="More sections" transition:fly={{ y: -12, duration: 200 }}>
			{#each moreItems as item (item.href)}
				<a
					href={item.href}
					class="more-item"
					class:active={isActive(item.href)}
					aria-current={isActive(item.href) ? "page" : undefined}
				>
					<item.icon class="size-5" />
					<span>{item.label}</span>
				</a>
			{/each}
		</nav>
	{/if}

	<!-- Dock targets are the most common destinations: fetch their JS up front
		     so a tap only has to wait for data, never for code. -->
	<nav class="rail" data-sveltekit-preload-code="eager" aria-label="Main">
		{#each navItems as item (item.href)}
			<a
				href={item.href}
				class="rail-item"
				class:active={isActive(item.href)}
				class:desktop-only={!item.mobile}
				title={item.label}
				aria-current={isActive(item.href) ? "page" : undefined}
			>
				<item.icon class="size-5" />
				<span class="rail-label">{item.label}</span>
			</a>
		{/each}
	</nav>

	<main bind:this={mainEl} class="main">
		{@render children()}
	</main>

	<footer class="statusbar">
		<span class="flex items-center gap-1.5">
			<span class="size-1.5 rounded-full bg-positive animate-pulse" aria-hidden="true"></span>
			LINK OK
		</span>
		{#if data.residence?.stateName}
			<span class="truncate">AO · {data.residence.stateName}</span>
		{/if}
		<span class="ml-auto data">{date}</span>
		<span class="data text-fg">{utc} UTC</span>
	</footer>
</div>

{#if data.needsOnboarding && data.onboardingStep != null}
	<OnboardingSheet onboardingStep={data.onboardingStep} profile={data.profile} residence={data.residence} />
{/if}

<style>
	@reference "../../../app.css";

	.shell {
		display: grid;
		height: 100dvh;
		grid-template-columns: 1fr;
		grid-template-rows: auto 1fr auto;
		grid-template-areas:
			"top"
			"main"
			"rail";
	}

	.topbar {
		grid-area: top;
		@apply flex items-center gap-3 px-3 border-b border-line/15 bg-surface-2 z-40;
		padding-top: env(safe-area-inset-top);
		min-height: calc(2.75rem + env(safe-area-inset-top));
		min-width: 0;
	}
	.topbar-btn {
		@apply grid place-items-center size-8 rounded-sm text-fg-muted hover:text-fg hover:bg-surface-7 transition-colors;
	}
	.statusbar {
		display: none;
	}

	.more-scrim {
		@apply fixed inset-0 z-40 bg-black/40;
	}
	.more-sheet {
		@apply fixed left-2 right-2 z-50 grid grid-cols-3 gap-1 p-2 rounded-sm border border-line/15 bg-surface-2 shadow-2xl;
		top: calc(3rem + env(safe-area-inset-top));
	}
	.more-item {
		@apply press-spring flex flex-col items-center justify-center gap-1 h-16 rounded-sm text-fg-muted text-[11px] font-medium hover:bg-surface-7 hover:text-fg transition-colors;
	}
	.more-item.active {
		@apply bg-primary/12 text-primary-fg;
	}

	.main {
		grid-area: main;
		@apply flex flex-col min-h-0 overflow-y-auto overflow-x-hidden;
		min-width: 0;
	}

	/* Phones: a flat bar along the bottom edge. */
	.rail {
		grid-area: rail;
		view-transition-name: dock-nav;
		@apply flex items-stretch justify-around border-t border-line/15 bg-surface-2 z-40;
		padding-bottom: env(safe-area-inset-bottom);
		min-width: 0;
	}
	.rail-item {
		@apply press-spring relative flex flex-1 flex-col items-center justify-center gap-0.5 h-14 text-fg-muted transition-colors;
		--press-scale: 0.92;
		min-width: 0;
	}
	.rail-item:hover {
		@apply text-fg;
	}
	.rail-item.active {
		@apply text-primary-fg;
	}
	.rail-item.active::before {
		content: "";
		@apply absolute top-0 left-1/4 right-1/4 h-0.5 bg-primary;
	}
	.rail-label {
		@apply text-[10px] font-medium tracking-wide;
		max-width: 100%;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.desktop-only {
		display: none;
	}

	/* Wide screens: console layout. */
	@media (min-width: 768px) {
		.shell {
			grid-template-columns: 4.5rem 1fr;
			grid-template-rows: 2.75rem 1fr 1.75rem;
			grid-template-areas:
				"top top"
				"rail main"
				"status status";
		}
		.topbar {
			@apply px-4;
		}
		.more-btn,
		.more-sheet,
		.more-scrim {
			display: none;
		}

		.rail {
			@apply flex-col justify-start gap-0.5 py-2 border-t-0 border-r min-h-0 overflow-y-auto;
			scrollbar-width: none;
		}
		.rail-item {
			@apply flex-none h-12 mx-1.5 rounded-sm;
		}
		.rail-item:hover {
			@apply bg-surface-7;
		}
		.rail-item.active {
			@apply bg-primary/12;
		}
		.rail-item.active::before {
			@apply top-2 bottom-2 left-0 right-auto w-0.5 h-auto;
		}
		.desktop-only {
			display: flex;
		}

		.statusbar {
			grid-area: status;
			@apply flex items-center gap-4 px-4 border-t border-line/15 bg-surface-2 text-[11px] uppercase tracking-wider text-fg-muted;
		}
	}

	.nav-progress {
		@apply fixed top-0 left-0 right-0 z-50 h-0.5 overflow-hidden bg-primary/10;
	}

	.nav-progress::after {
		content: "";
		display: block;
		height: 100%;
		width: 40%;
		background: var(--color-primary);
		animation: nav-progress-slide 0.9s ease-in-out infinite;
	}

	@keyframes nav-progress-slide {
		0% {
			transform: translateX(-100%);
		}
		100% {
			transform: translateX(350%);
		}
	}
</style>
