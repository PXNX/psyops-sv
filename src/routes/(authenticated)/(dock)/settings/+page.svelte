<!-- src/routes/(authenticated)/(dock)/settings/+page.svelte -->
<script lang="ts">
	import { onMount, untrack, type Component } from "svelte";
	import { enhance } from "$app/forms";
	import FluentArrowExit20Filled from "~icons/fluent/arrow-exit-20-filled";
	import FluentSettings20Filled from "~icons/fluent/settings-20-filled";
	import FluentPaint20Filled from "~icons/fluent/paint-brush-20-filled";
	import FluentDataUsage20Filled from "~icons/fluent/data-usage-20-filled";
	import FluentGift20Filled from "~icons/fluent/gift-20-filled";
	import FluentStar20Filled from "~icons/fluent/star-20-filled";
	import FluentInfo20Filled from "~icons/fluent/info-20-filled";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import FluentAlert20Filled from "~icons/fluent/alert-20-filled";
	import FluentDelete20Filled from "~icons/fluent/delete-20-filled";
	import FluentEye20Filled from "~icons/fluent/eye-20-filled";
	import FluentEyeOff20Filled from "~icons/fluent/eye-off-20-filled";
	import FluentMail20Filled from "~icons/fluent/mail-20-filled";
	import FluentWeatherMoon20Filled from "~icons/fluent/weather-moon-20-filled";
	import FluentWeatherSunny20Filled from "~icons/fluent/weather-sunny-20-filled";
	import FluentCheckmarkCircle20Filled from "~icons/fluent/checkmark-circle-20-filled";
	import FluentGlobe20Filled from "~icons/fluent/globe-20-filled";
	import FluentClock20Filled from "~icons/fluent/clock-20-filled";
	import FluentCalendarLtr20Filled from "~icons/fluent/calendar-ltr-20-filled";
	import FluentChat20Filled from "~icons/fluent/chat-20-filled";
	import FluentNews20Filled from "~icons/fluent/news-20-filled";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentVote20Filled from "~icons/fluent/vote-20-filled";
	import FluentDocument20Filled from "~icons/fluent/document-20-filled";
	import FluentAirplane20Filled from "~icons/fluent/airplane-20-filled";
	import FluentBuildingFactory20Filled from "~icons/fluent/building-factory-20-filled";
	import FluentCart20Filled from "~icons/fluent/cart-20-filled";
	import { live } from "#lib/live.svelte.js";
	import { settings } from "#lib/settings.svelte.js";
	import { getLocale, setLocale, locales } from "#lib/paraglide/runtime.js";
	import TelegramLoginWidget from "#lib/components/TelegramLoginWidget.svelte";
	import PushNotificationManager from "#lib/components/PushNotificationManager.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import Button from "#lib/component/ui/Button.svelte";
	import Badge from "#lib/component/ui/Badge.svelte";
	import Modal from "#lib/component/Modal.svelte";
	import { toast } from "#lib/ui/toast.svelte.js";

	let { data, form } = $props();

	let showDeleteModal = $state(false);
	let deleteConfirmation = $state("");
	let isDeleting = $state(false);
	let emailRevealed = $state(false);
	let activeSection = $state("account");

	const displayName = $derived(data.profile.name?.trim() || data.profile.email.split("@")[0] || "Agent");
	const initials = $derived(
		displayName
			.split(/\s+/)
			.slice(0, 2)
			.map((part) => part[0]?.toUpperCase() ?? "")
			.join("") || "?"
	);
	const emailClass = $derived(
		`min-w-0 break-all font-mono text-sm text-fg-soft transition-[filter] duration-200 ${emailRevealed ? "" : "blur-[5px] select-none"}`
	);

	// ── Notification preferences ─────────────────────────────────────────────
	type NotifyKey =
		| "notifyDirectMessages"
		| "notifyNewspaperPosts"
		| "notifyWarDeclarations"
		| "notifyBattleResults"
		| "notifyElections"
		| "notifyNewProposals"
		| "notifyTravelComplete"
		| "notifyShiftComplete"
		| "notifyMarketSales";

	let prefs = $state<Record<NotifyKey, boolean>>({
		notifyDirectMessages: untrack(() => data.profile.notifyDirectMessages),
		notifyNewspaperPosts: untrack(() => data.profile.notifyNewspaperPosts),
		notifyWarDeclarations: untrack(() => data.profile.notifyWarDeclarations),
		notifyBattleResults: untrack(() => data.profile.notifyBattleResults),
		notifyElections: untrack(() => data.profile.notifyElections),
		notifyNewProposals: untrack(() => data.profile.notifyNewProposals),
		notifyTravelComplete: untrack(() => data.profile.notifyTravelComplete),
		notifyShiftComplete: untrack(() => data.profile.notifyShiftComplete),
		notifyMarketSales: untrack(() => data.profile.notifyMarketSales)
	});

	const NOTIFICATION_GROUPS: {
		label: string;
		items: { key: NotifyKey; label: string; hint: string; icon: Component }[];
	}[] = [
		{
			label: "Social",
			items: [
				{
					key: "notifyDirectMessages",
					label: "Direct messages",
					hint: "When someone sends you a private message",
					icon: FluentChat20Filled
				},
				{
					key: "notifyNewspaperPosts",
					label: "Newspaper posts",
					hint: "When a subscribed newspaper publishes an article",
					icon: FluentNews20Filled
				}
			]
		},
		{
			label: "War & politics",
			items: [
				{
					key: "notifyWarDeclarations",
					label: "War declarations",
					hint: "When war is declared on or by your state",
					icon: FluentFlag20Filled
				},
				{
					key: "notifyBattleResults",
					label: "Battle results",
					hint: "When a battle involving your state ends",
					icon: FluentShield20Filled
				},
				{
					key: "notifyElections",
					label: "Elections",
					hint: "When an election starts or results are announced",
					icon: FluentVote20Filled
				},
				{
					key: "notifyNewProposals",
					label: "New proposals",
					hint: "When a new parliamentary proposal needs your vote",
					icon: FluentDocument20Filled
				}
			]
		},
		{
			label: "Economy & travel",
			items: [
				{
					key: "notifyMarketSales",
					label: "Market sales",
					hint: "When someone buys from your market listing",
					icon: FluentCart20Filled
				},
				{
					key: "notifyShiftComplete",
					label: "Shift complete",
					hint: "When your factory shift is done and wages are ready",
					icon: FluentBuildingFactory20Filled
				},
				{
					key: "notifyTravelComplete",
					label: "Travel arrived",
					hint: "When you arrive at your travel destination",
					icon: FluentAirplane20Filled
				}
			]
		}
	];

	const SECTIONS = [
		{ id: "account", label: "Account" },
		{ id: "connected", label: "Connected accounts" },
		{ id: "appearance", label: "Appearance" },
		{ id: "language", label: "Language" },
		{ id: "notifications", label: "Notifications" },
		{ id: "more", label: "More" },
		{ id: "danger", label: "Danger zone" }
	];

	// The former /about pages: each is its own page, linked from here.
	const ABOUT_LINKS = [
		{ href: "/changelog", label: "Changelog" },
		{ href: "/licenses", label: "Licenses" },
		{ href: "/support", label: "Support" },
		{ href: "/terms", label: "Terms of Service" },
		{ href: "/privacy", label: "Privacy Policy" }
	];

	onMount(() => {
		const observer = new IntersectionObserver(
			(entries) => {
				for (const entry of entries) if (entry.isIntersecting) activeSection = entry.target.id;
			},
			{ rootMargin: "-15% 0px -70% 0px" }
		);
		for (const section of SECTIONS) {
			const el = document.getElementById(section.id);
			if (el) observer.observe(el);
		}
		return () => observer.disconnect();
	});

	const toggleClass =
		"toggle border-line/25 bg-surface-0 text-fg-muted checked:border-primary/60 checked:bg-primary/20 checked:text-primary-fg";

	function optionButtonClass(active: boolean) {
		return `press-spring flex items-center justify-center gap-2 rounded-sm border px-3 py-2.5 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
			active
				? "border-primary/70 bg-primary/12 text-primary-fg"
				: "border-line/15 bg-surface-1 text-fg-soft hover:border-line/30 hover:bg-surface-2"
		}`;
	}

	// ── Saving ───────────────────────────────────────────────────────────────
	/** POST one of the page's actions and report whether it was stored. */
	async function postAction(action: string, fields: Record<string, string>): Promise<boolean> {
		const body = new FormData();
		for (const [key, value] of Object.entries(fields)) body.append(key, value);
		try {
			const response = await fetch(`?/${action}`, { method: "POST", body });
			const result = (await response.json().catch(() => null)) as { type?: string } | null;
			return response.ok && result?.type !== "failure";
		} catch {
			return false;
		}
	}

	async function updateSettings(): Promise<boolean> {
		const saved = await postAction("updateSettings", {
			theme: settings.theme,
			loadImages: settings.loadImages.toString(),
			timeFormat: settings.timeFormat
		});
		if (!saved) toast.error("Couldn't save your preferences - try again");
		return saved;
	}

	async function setTheme(theme: "dark" | "light") {
		if (settings.theme === theme) return;
		const previous = settings.theme;
		// Updates the <html data-theme> attribute immediately via the root layout;
		// persistence happens both client-side (cookie/storage) and on the server.
		settings.setTheme(theme);
		if (!(await updateSettings())) settings.setTheme(previous);
	}

	async function setTimeFormat(mode: "real" | "game") {
		if (settings.timeFormat === mode) return;
		const previous = settings.timeFormat;
		settings.setTimeFormat(mode);
		if (!(await updateSettings())) settings.setTimeFormat(previous);
	}

	async function toggleLoadImages(event: Event) {
		const input = event.target as HTMLInputElement;
		const next = input.checked;
		const previous = settings.loadImages;
		settings.setLoadImages(next);
		if (!(await updateSettings())) {
			settings.setLoadImages(previous);
			input.checked = previous;
		}
	}

	async function toggleNotification(key: NotifyKey, value: boolean) {
		const saved = await postAction("updateNotifications", { [key]: value.toString() });
		if (!saved) {
			prefs[key] = !value;
			toast.error("Couldn't save that notification preference - try again");
		}
	}
</script>

<PageContainer maxWidth="5xl">
	<PageHeader title="Settings" subtitle="Manage your account and preferences" icon={FluentSettings20Filled} />

	<div class="lg:grid lg:grid-cols-[12.5rem_minmax(0,1fr)] lg:items-start lg:gap-6">
		<!-- Jump nav: index tabs on phones, a sticky file index on desktop -->
		<nav aria-label="Settings sections" class="lg:sticky lg:top-4">
			<p class="mb-2 hidden font-mono text-[9px] tracking-[0.28em] text-fg-faint uppercase lg:block">Index</p>
			<ul class="mb-4 flex gap-1 overflow-x-auto pb-1 [scrollbar-width:none] lg:mb-0 lg:flex-col lg:gap-0.5">
				{#each SECTIONS as section, i (section.id)}
					<li class="shrink-0">
						<a
							href="#{section.id}"
							aria-current={activeSection === section.id ? "true" : undefined}
							class="tap-target flex items-center gap-2 rounded-sm border px-3 py-1.5 font-mono text-[10px] whitespace-nowrap uppercase tracking-[0.12em] transition-colors lg:text-[11px] {activeSection ===
							section.id
								? 'border-line/25 bg-surface-4 font-semibold text-fg'
								: 'border-line/10 bg-surface-2 text-fg-muted hover:text-fg lg:bg-transparent'}"
						>
							<span class="text-[9px] text-fg-faint">{String(i + 1).padStart(2, "0")}</span>
							{section.label}
						</a>
					</li>
				{/each}
			</ul>
		</nav>

		<div class="min-w-0 space-y-5">
			<!-- Operator service card -->
			<section id="account" class="panel scroll-mt-4 overflow-hidden rounded-sm" aria-labelledby="account-heading">
				<div class="flex items-center justify-between gap-3 border-b border-line/15 px-5 py-2.5">
					<p class="font-mono text-[9px] tracking-[0.3em] text-fg-faint uppercase">Operator service card</p>
					<p class="font-mono text-[9px] tracking-[0.2em] text-fg-muted uppercase">PsyOps Command</p>
				</div>
				<div class="relative p-5 sm:p-6">
					<span class="service-active absolute top-4 right-4 hidden sm:inline-block" aria-hidden="true">Active</span>
					<div class="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between sm:pr-20">
						<div class="flex min-w-0 items-center gap-4">
							<div
								class="grid size-20 shrink-0 place-items-center rounded-sm border border-line/25 bg-surface-2 font-serif text-2xl font-bold text-fg"
								aria-hidden="true"
							>
								{initials}
							</div>
							<div class="min-w-0">
								<p class="font-mono text-[9px] tracking-[0.22em] text-fg-muted uppercase">Name</p>
								<div class="flex flex-wrap items-center gap-2">
									<h2 id="account-heading" class="truncate font-serif text-2xl leading-tight text-fg">{displayName}</h2>
									<Badge tone="green">Signed in</Badge>
								</div>

								<button
									type="button"
									class="tap-target group mt-1.5 -ml-1.5 inline-flex min-h-10 max-w-full items-center gap-2 rounded-sm px-1.5 py-1 text-left transition-colors hover:bg-surface-3 focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none"
									aria-label={emailRevealed ? "Hide email address" : "Reveal email address"}
									aria-pressed={emailRevealed}
									title={emailRevealed ? "Tap to hide email" : "Tap to reveal email"}
									onclick={() => (emailRevealed = !emailRevealed)}
								>
									<FluentMail20Filled class="size-4 shrink-0 text-fg-muted" />
									<span aria-hidden={!emailRevealed} class={emailClass}>
										{data.profile.email}
									</span>
									{#if emailRevealed}
										<FluentEye20Filled class="size-4 shrink-0 text-primary-fg" />
									{:else}
										<FluentEyeOff20Filled class="size-4 shrink-0 text-fg-muted group-hover:text-fg-soft" />
									{/if}
								</button>
							</div>
						</div>

						<form method="POST" action="?/logout" use:enhance class="shrink-0">
							<Button type="submit" variant="secondary" icon={FluentArrowExit20Filled} class="justify-start">
								Switch account
							</Button>
						</form>
					</div>

					<dl
						class="mt-5 grid gap-2 border-t border-dashed border-line/20 pt-3 font-mono text-[10px] tracking-[0.14em] text-fg-muted uppercase sm:grid-cols-3"
					>
						<div class="min-w-0">
							<dt class="text-fg-faint">Operator</dt>
							<dd class="mt-0.5 truncate text-fg">{displayName}</dd>
						</div>
						<div class="min-w-0">
							<dt class="text-fg-faint">Account</dt>
							<dd class="mt-0.5 truncate text-fg">{data.accountId.slice(0, 12).toUpperCase()}</dd>
						</div>
						<div>
							<dt class="text-fg-faint">Session</dt>
							<dd class="mt-0.5 text-fg">Authenticated</dd>
						</div>
					</dl>

					<div class="mt-4 flex items-end justify-between gap-3">
						<p class="max-w-md text-[10px] leading-relaxed text-fg-faint">
							Switching accounts signs you out so you can sign in with a different one.
						</p>
						<span class="flex h-5 items-end gap-[2px]" aria-hidden="true">
							{#each Array(26) as _, i}
								<span class="block w-[2px] bg-fg-faint" style="height: {[8, 14, 6, 12, 10, 5][i % 6]}px"></span>
							{/each}
						</span>
					</div>
				</div>
			</section>

			<!-- Connected accounts -->
			<section
				id="connected"
				class="panel scroll-mt-4 space-y-4 rounded-sm p-5 sm:p-6"
				aria-labelledby="telegram-heading"
			>
				<div class="flex items-center gap-2">
					<svg class="size-5 text-friendly" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
						<path
							d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221l-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.446 1.394c-.16.16-.295.295-.605.295-.042 0-.084 0-.126-.01l.21-3.051 5.56-5.023c.242-.213-.054-.328-.373-.115L6.765 13.08l-2.994-.924c-.651-.204-.666-.651.136-.968l11.708-4.514c.54-.203 1.01.122.84.953z"
						/>
					</svg>
					<h2 id="telegram-heading" class="section-title">Connected accounts</h2>
				</div>

				{#if data.profile.telegramUsername}
					<div class="panel-muted flex flex-wrap items-center justify-between gap-3 rounded-sm p-4">
						<div>
							<p class="text-xs text-fg-muted">Telegram</p>
							<p class="mt-0.5 font-semibold text-fg">@{data.profile.telegramUsername}</p>
						</div>
						<div class="flex items-center gap-3">
							<Badge tone="blue">Connected</Badge>
							<form method="POST" action="?/disconnectTelegram" use:enhance>
								<Button type="submit" variant="soft-red" size="sm">Disconnect</Button>
							</form>
						</div>
					</div>
				{:else}
					<p class="text-sm text-fg-muted">
						Connect Telegram to receive notifications and use Telegram-based features.
					</p>
					<TelegramLoginWidget next="/settings" label="Connect Telegram Account" />
				{/if}
			</section>

			<!-- Appearance -->
			<section
				id="appearance"
				class="panel scroll-mt-4 overflow-hidden rounded-sm"
				aria-labelledby="appearance-heading"
			>
				<div class="flex items-center gap-2 border-b border-line/15 px-5 py-2.5">
					<FluentPaint20Filled class="size-4 text-fg-muted" />
					<h2 id="appearance-heading" class="section-title">Appearance</h2>
					<span class="ml-auto font-mono text-[9px] tracking-[0.24em] text-fg-faint uppercase">Instrument panel</span>
				</div>
				<div class="space-y-3 p-4 sm:p-5">
					<div class="instrument rounded-sm border border-line/15 bg-surface-1 p-3">
						<p class="field-label">Theme</p>
						<div class="grid grid-cols-2 gap-3" role="group" aria-label="Colour theme">
							<button
								type="button"
								aria-pressed={settings.theme === "dark"}
								onclick={() => setTheme("dark")}
								class={optionButtonClass(settings.theme === "dark")}
							>
								<FluentWeatherMoon20Filled class="size-6" />
								<span class="flex items-center gap-1.5">
									Dark
									{#if settings.theme === "dark"}
										<FluentCheckmarkCircle20Filled class="size-4" />
									{/if}
								</span>
							</button>
							<button
								type="button"
								aria-pressed={settings.theme === "light"}
								onclick={() => setTheme("light")}
								class={optionButtonClass(settings.theme === "light")}
							>
								<FluentWeatherSunny20Filled class="size-6" />
								<span class="flex items-center gap-1.5">
									Light
									{#if settings.theme === "light"}
										<FluentCheckmarkCircle20Filled class="size-4" />
									{/if}
								</span>
							</button>
						</div>
						<p class="field-hint">Applies instantly and is saved to your account.</p>
					</div>

					<div class="instrument rounded-sm border border-line/15 bg-surface-1 p-3">
						<label class="group flex cursor-pointer items-center justify-between gap-4">
							<span class="flex min-w-0 items-center gap-3">
								<span
									class="grid size-8 shrink-0 place-items-center rounded-sm border border-line/15 bg-surface-3 text-fg-muted transition-colors group-hover:text-fg-soft"
								>
									<FluentDataUsage20Filled class="size-4" />
								</span>
								<span class="min-w-0">
									<span class="block text-sm font-medium text-fg-soft transition-colors group-hover:text-fg">
										Load images
									</span>
									<span class="block text-xs text-fg-muted">Disable to save data and improve performance</span>
								</span>
							</span>
							<input type="checkbox" checked={settings.loadImages} onchange={toggleLoadImages} class={toggleClass} />
						</label>
					</div>

					{#snippet deviceToggle(title: string, hint: string, checked: boolean, onchange: () => void)}
						<div class="instrument rounded-sm border border-line/15 bg-surface-1 p-3">
							<label class="group flex cursor-pointer items-center justify-between gap-4">
								<span class="min-w-0">
									<span class="block text-sm font-medium text-fg-soft transition-colors group-hover:text-fg"
										>{title}</span
									>
									<span class="block text-xs text-fg-muted">{hint}</span>
								</span>
								<input type="checkbox" {checked} {onchange} class={toggleClass} />
							</label>
						</div>
					{/snippet}
					{@render deviceToggle(
						"Moving scenes",
						"The news wire and animated scenes keep moving. Saved on this device.",
						settings.ambient,
						() => settings.setAmbient(!settings.ambient)
					)}
					{@render deviceToggle(
						"Appear offline",
						"Other players don't see you online or on a page. Saved on this device.",
						live.quiet,
						() => live.setQuiet(!live.quiet)
					)}

					<div class="instrument rounded-sm border border-line/15 bg-surface-1 p-3">
						<p class="field-label">Time display</p>
						<div class="grid grid-cols-2 gap-3" role="group" aria-label="Time display">
							<button
								type="button"
								aria-pressed={settings.timeFormat === "real"}
								onclick={() => setTimeFormat("real")}
								class={optionButtonClass(settings.timeFormat === "real")}
							>
								<FluentClock20Filled class="size-5" />
								Real time
							</button>
							<button
								type="button"
								aria-pressed={settings.timeFormat === "game"}
								onclick={() => setTimeFormat("game")}
								class={optionButtonClass(settings.timeFormat === "game")}
							>
								<FluentCalendarLtr20Filled class="size-5" />
								Game time
							</button>
						</div>
						<p class="field-hint">
							How dates read when something ends, like an election closing or a journey arriving. Game time follows the
							world calendar: one real week is one game year.
						</p>
					</div>
				</div>
			</section>

			<!-- Language -->
			<section
				id="language"
				class="panel scroll-mt-4 space-y-3 rounded-sm p-5 sm:p-6"
				aria-labelledby="language-heading"
			>
				<div class="flex items-center gap-2">
					<FluentGlobe20Filled class="size-5 text-fg-muted" />
					<h2 id="language-heading" class="section-title">Language</h2>
				</div>
				<p class="field-hint">Chosen from your browser on your first visit. Change it any time here.</p>
				<div class="grid max-w-md grid-cols-2 gap-2">
					{#each locales as locale (locale)}
						<button
							type="button"
							onclick={() => setLocale(locale)}
							aria-pressed={getLocale() === locale}
							class={optionButtonClass(getLocale() === locale)}
						>
							{locale === "en" ? "English" : "Deutsch"}
							{#if getLocale() === locale}
								<FluentCheckmarkCircle20Filled class="size-4" />
							{/if}
						</button>
					{/each}
				</div>
			</section>

			<!-- Comms board -->
			<section
				id="notifications"
				class="panel scroll-mt-4 overflow-hidden rounded-sm"
				aria-labelledby="notifications-heading"
			>
				<div class="flex items-center gap-2 border-b border-line/15 px-5 py-2.5">
					<FluentAlert20Filled class="size-4 text-fg-muted" />
					<h2 id="notifications-heading" class="section-title">Notifications</h2>
					<span class="ml-auto font-mono text-[9px] tracking-[0.24em] text-fg-faint uppercase">Comms board</span>
				</div>
				<div class="p-5 sm:p-6">
					<p class="field-hint">Choose which events send you push notifications.</p>

					<div class="mt-3 rounded-sm border border-line/15 p-3">
						<PushNotificationManager />
					</div>

					{#each NOTIFICATION_GROUPS as group, g (group.label)}
						<div class="mt-5">
							<div class="flex items-baseline justify-between gap-2 border-b border-line/20 pb-1">
								<h3 class="flex items-baseline gap-2 font-mono text-[10px] tracking-[0.2em] text-fg-muted uppercase">
									<span class="text-fg-faint">CH {String(g + 1).padStart(2, "0")}</span>
									{group.label}
								</h3>
								<span class="font-mono text-[9px] tracking-[0.14em] text-fg-faint uppercase">
									{group.items.filter((item) => prefs[item.key]).length}/{group.items.length} open
								</span>
							</div>
							<div class="divide-y divide-line/10">
								{#each group.items as item (item.key)}
									{@render toggleRow(item)}
								{/each}
							</div>
						</div>
					{/each}
				</div>
			</section>

			<!-- Shortcuts -->
			<section id="more" class="panel scroll-mt-4 divide-y divide-line/10 rounded-sm" aria-label="More settings">
				<a
					href="/premium"
					class="group press-spring flex items-center justify-between gap-4 rounded-sm border border-transparent p-4 hover:border-line/20 hover:bg-surface-3 sm:p-5"
				>
					<span class="flex items-center gap-3">
						<span class="grid size-9 shrink-0 place-items-center rounded-sm border border-primary/35 bg-primary/12">
							<FluentStar20Filled class="size-5 text-primary-fg" />
						</span>
						<span>
							<span class="block text-sm font-medium text-fg transition-colors group-hover:text-primary-hover">
								Premium membership
							</span>
							<span class="block text-xs text-fg-muted">Automate production, training & factory work</span>
						</span>
					</span>
					<FluentChevronRight20Filled
						class="size-5 shrink-0 text-fg-muted transition-colors group-hover:text-primary-hover"
					/>
				</a>

				<a
					href="/giftcode"
					class="group press-spring flex items-center justify-between gap-4 rounded-sm border border-transparent p-4 hover:border-line/20 hover:bg-surface-3 sm:p-5"
				>
					<span class="flex items-center gap-3">
						<span
							class="grid size-9 shrink-0 place-items-center rounded-sm border border-politics/30 bg-politics-bg/15"
						>
							<FluentGift20Filled class="size-5 text-politics" />
						</span>
						<span>
							<span class="block text-sm font-medium text-fg transition-colors group-hover:text-primary-hover">
								Gift codes
							</span>
							<span class="block text-xs text-fg-muted">Redeem codes for exclusive rewards and bonuses</span>
						</span>
					</span>
					<FluentChevronRight20Filled
						class="size-5 shrink-0 text-fg-muted transition-colors group-hover:text-primary-hover"
					/>
				</a>

				<div class="p-4 sm:p-5">
					<div class="flex items-center gap-3">
						<span
							class="grid size-9 shrink-0 place-items-center rounded-sm border border-friendly/30 bg-friendly-bg/18"
						>
							<FluentInfo20Filled class="size-5 text-friendly" />
						</span>
						<span>
							<span class="block text-sm font-medium text-fg">About & legal</span>
							<span class="block text-xs text-fg-muted">Version notes, credits, help and the fine print</span>
						</span>
					</div>
					<ul class="mt-3 grid gap-1 sm:grid-cols-2">
						{#each ABOUT_LINKS as link (link.href)}
							<li>
								<a
									href={link.href}
									class="tap-target group flex min-h-10 items-center justify-between gap-2 rounded-sm px-3 py-2 text-sm text-fg-soft transition-colors hover:bg-surface-3 hover:text-fg"
								>
									{link.label}
									<FluentChevronRight20Filled
										class="size-4 shrink-0 text-fg-faint transition-colors group-hover:text-primary-hover"
									/>
								</a>
							</li>
						{/each}
					</ul>
				</div>
			</section>

			<!-- Destruction order -->
			<section
				id="danger"
				class="scroll-mt-4 overflow-hidden rounded-sm border-2 border-double border-red-500/40 bg-red-600/10"
				aria-labelledby="danger-heading"
			>
				<div class="flex flex-wrap items-center justify-between gap-2 border-b border-red-500/30 px-5 py-3">
					<h2 id="danger-heading" class="flex items-center gap-2 font-serif text-xl text-red-300">
						<FluentDelete20Filled class="size-5 text-red-400" />
						Destruction order
					</h2>
					<span class="font-mono text-[9px] tracking-[0.24em] text-red-300/70 uppercase">Final · irrevocable</span>
				</div>
				<div class="p-5 sm:p-6">
					<p class="max-w-xl text-sm text-fg-muted">
						Permanently delete your account and all associated data. This action cannot be undone.
					</p>
					<dl
						class="mt-4 grid gap-1.5 border-y border-red-500/20 py-3 font-mono text-[10px] tracking-[0.14em] text-fg-muted uppercase sm:grid-cols-2"
					>
						<div class="flex gap-2">
							<dt class="text-fg-faint">Subject</dt>
							<dd class="truncate text-fg">{displayName}</dd>
						</div>
						<div class="flex gap-2">
							<dt class="text-fg-faint">Effect</dt>
							<dd class="text-fg">Account + all records</dd>
						</div>
						<div class="flex gap-2">
							<dt class="text-fg-faint">Reversible</dt>
							<dd class="text-red-300">No</dd>
						</div>
						<div class="flex gap-2">
							<dt class="text-fg-faint">Authority</dt>
							<dd class="text-fg">Operator request</dd>
						</div>
					</dl>
					<div class="mt-4 flex flex-wrap items-center justify-between gap-3">
						<Button
							type="button"
							variant="soft-red"
							icon={FluentDelete20Filled}
							class="justify-start"
							onclick={() => {
								showDeleteModal = true;
								deleteConfirmation = "";
							}}
						>
							Delete Account
						</Button>
						<span class="font-mono text-[9px] tracking-[0.2em] text-red-300/60 uppercase">
							Requires typed confirmation
						</span>
					</div>
				</div>
			</section>
		</div>
	</div>
</PageContainer>

{#snippet toggleRow(item: { key: NotifyKey; label: string; hint: string; icon: Component })}
	{const Icon = $derived(item.icon)}
	<label class="group flex cursor-pointer items-center justify-between gap-4 py-2.5">
		<span class="flex min-w-0 items-center gap-3">
			<span
				class="grid size-8 shrink-0 place-items-center rounded-sm border border-line/15 bg-surface-3 text-fg-muted transition-colors group-hover:text-fg-soft"
			>
				<Icon class="size-4" />
			</span>
			<span class="min-w-0">
				<span class="block text-sm font-medium text-fg-soft transition-colors group-hover:text-fg">{item.label}</span>
				<span class="block text-xs text-fg-muted">{item.hint}</span>
			</span>
		</span>
		<input
			type="checkbox"
			bind:checked={prefs[item.key]}
			onchange={() => toggleNotification(item.key, prefs[item.key])}
			class={toggleClass}
		/>
	</label>
{/snippet}

<!-- Delete Account Confirmation Modal -->
<Modal bind:open={showDeleteModal} title="Delete Account">
	<div class="space-y-4">
		<p class="text-sm text-fg-muted">This action is irreversible</p>

		<div class="space-y-2 rounded-sm border border-red-500/30 bg-red-600/10 p-3">
			<p class="text-sm font-medium text-red-300">The following will be permanently deleted:</p>
			<ul class="list-inside list-disc space-y-1 text-sm text-fg-muted">
				<li>Your profile, wallet, and inventory</li>
				<li>Companies, factories, and market listings</li>
				<li>Party memberships and political positions</li>
				<li>Military units and articles</li>
				<li>All messages, notifications, and history</li>
			</ul>
		</div>

		<form
			method="POST"
			action="?/deleteAccount"
			use:enhance={() => {
				isDeleting = true;
				return async ({ update }) => {
					isDeleting = false;
					await update();
				};
			}}
			class="space-y-4"
		>
			<div>
				<label for="delete-confirmation" class="field-label">
					Type <span class="font-bold text-red-400">DELETE</span> to confirm
				</label>
				<input
					id="delete-confirmation"
					name="confirmation"
					type="text"
					autocomplete="off"
					bind:value={deleteConfirmation}
					class="field-control w-full rounded-sm px-3 py-2.5 focus:border-red-500/50 focus:ring-red-500/20"
					placeholder="DELETE"
				/>
			</div>

			{#if form?.deleteError}
				<p class="field-error">{form.deleteError}</p>
			{/if}

			<div class="flex gap-3">
				<Button
					type="button"
					variant="secondary"
					grow
					onclick={() => {
						showDeleteModal = false;
					}}
				>
					Cancel
				</Button>
				<Button
					type="submit"
					variant="danger"
					grow
					disabled={deleteConfirmation !== "DELETE" || isDeleting}
					loading={isDeleting}
					loadingText="Deleting..."
				>
					Delete My Account
				</Button>
			</div>
		</form>
	</div>
</Modal>

<style>
	/* The ACTIVE stamp on the operator's service card. */
	.service-active {
		border: 2px double currentColor;
		padding: 0.125rem 0.5rem;
		font-family: var(--font-mono);
		font-size: 9px;
		font-weight: 700;
		letter-spacing: 0.2em;
		text-transform: uppercase;
		color: var(--color-positive-fg);
		opacity: 0.85;
		transform: rotate(-4deg);
	}

	/* Instrument plates: a panel with two recessed screws in its top corners. */
	.instrument {
		position: relative;
	}
	.instrument::before,
	.instrument::after {
		content: "";
		position: absolute;
		top: 5px;
		width: 4px;
		height: 4px;
		border-radius: 9999px;
		background: color-mix(in oklab, var(--color-line) 35%, transparent);
	}
	.instrument::before {
		left: 5px;
	}
	.instrument::after {
		right: 5px;
	}
</style>
