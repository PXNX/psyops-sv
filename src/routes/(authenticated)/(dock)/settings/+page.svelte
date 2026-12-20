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
		`truncate font-mono text-sm text-fg-soft transition-[filter] duration-200 ${emailRevealed ? "" : "blur-[5px] select-none"}`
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
		{ href: "/settings/licenses", label: "Licenses" },
		{ href: "/settings/support", label: "Support" },
		{ href: "/settings/terms", label: "Terms of Service" },
		{ href: "/settings/privacy", label: "Privacy Policy" }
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
		return `press-spring flex items-center justify-center gap-2 rounded-sm border px-4 py-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 ${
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
		<!-- Jump nav: chips on phones, a sticky index on desktop -->
		<nav aria-label="Settings sections" class="lg:sticky lg:top-4">
			<ul
				class="mb-4 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] lg:mb-0 lg:flex-col lg:gap-0.5 lg:rounded-sm lg:border lg:border-line/15 lg:bg-surface-1 lg:p-1.5"
			>
				{#each SECTIONS as section (section.id)}
					<li class="shrink-0">
						<a
							href="#{section.id}"
							class="block rounded-sm px-3 py-1.5 text-xs whitespace-nowrap transition-colors lg:text-sm {activeSection ===
							section.id
								? 'bg-primary/12 font-semibold text-primary-fg'
								: 'text-fg-muted hover:bg-surface-3 hover:text-fg'}"
						>
							{section.label}
						</a>
					</li>
				{/each}
			</ul>
		</nav>

		<div class="min-w-0 space-y-5">
			<!-- Account / switch account -->
			<section id="account" class="panel scroll-mt-4 rounded-sm p-5 sm:p-6" aria-labelledby="account-heading">
				<div class="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
					<div class="flex min-w-0 items-center gap-4">
						<div
							class="grid size-14 shrink-0 place-items-center rounded-sm border border-primary/40 bg-primary/12 font-serif text-xl font-bold text-primary-fg"
							aria-hidden="true"
						>
							{initials}
						</div>
						<div class="min-w-0">
							<div class="flex flex-wrap items-center gap-2">
								<h2 id="account-heading" class="truncate text-lg font-semibold text-fg">{displayName}</h2>
								<Badge tone="green">Signed in</Badge>
							</div>

							<button
								type="button"
								class="group mt-1.5 -ml-1.5 inline-flex max-w-full items-center gap-2 rounded-sm px-1.5 py-1 text-left transition-colors hover:bg-surface-3 focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none"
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
				<p class="mt-4 border-t border-line/10 pt-3 text-xs text-fg-muted">
					Switching accounts signs you out so you can sign in with a different one.
				</p>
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
					<h2 id="telegram-heading" class="section-title">Connected Accounts</h2>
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
				class="panel scroll-mt-4 space-y-5 rounded-sm p-5 sm:p-6"
				aria-labelledby="appearance-heading"
			>
				<div class="flex items-center gap-2">
					<FluentPaint20Filled class="size-5 text-fg-muted" />
					<h2 id="appearance-heading" class="section-title">Appearance</h2>
				</div>

				<div>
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

				<div class="border-t border-line/10 pt-4">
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

				<div class="border-t border-line/10 pt-4">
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

			<!-- Notifications -->
			<section
				id="notifications"
				class="panel scroll-mt-4 rounded-sm p-5 sm:p-6"
				aria-labelledby="notifications-heading"
			>
				<div class="flex items-center gap-2">
					<FluentAlert20Filled class="size-5 text-fg-muted" />
					<h2 id="notifications-heading" class="section-title">Notifications</h2>
				</div>
				<p class="field-hint">Choose which events send you push notifications.</p>

				<div class="mt-3 rounded-sm border border-line/15 p-3">
					<PushNotificationManager />
				</div>

				{#each NOTIFICATION_GROUPS as group (group.label)}
					<h3 class="section-title mt-5 mb-1">{group.label}</h3>
					<div class="divide-y divide-line/10">
						{#each group.items as item (item.key)}
							{@render toggleRow(item)}
						{/each}
					</div>
				{/each}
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
								Premium Membership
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
								Gift Codes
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
									class="group flex items-center justify-between gap-2 rounded-sm px-3 py-2 text-sm text-fg-soft transition-colors hover:bg-surface-3 hover:text-fg"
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

			<!-- Danger zone -->
			<section
				id="danger"
				class="scroll-mt-4 space-y-3 rounded-sm border border-red-500/30 bg-red-600/10 p-5 sm:p-6"
				aria-labelledby="danger-heading"
			>
				<h2 id="danger-heading" class="section-title">
					<FluentDelete20Filled class="size-5 text-red-400" />
					<span class="text-red-300">Danger Zone</span>
				</h2>
				<p class="text-sm text-fg-muted">
					Permanently delete your account and all associated data. This action cannot be undone.
				</p>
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
