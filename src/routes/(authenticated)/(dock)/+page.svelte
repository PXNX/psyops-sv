<script lang="ts">
	import Directives from "#lib/component/career/Directives.svelte";
	import PlayNow from "./PlayNow.svelte";
	import { toast, toastResult } from "#lib/ui/toast.svelte.js";
	import { confirmSubmit } from "#lib/ui/confirm-submit.js";
	import { invalidateAll } from "$app/navigation";
	import { enhance } from "$app/forms";
	import { feedback } from "#lib/utils/feedback.js";
	import TravelProgress from "#lib/component/TravelProgress.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import Logo from "#lib/component/Logo.svelte";
	import SectionCard from "#lib/component/SectionCard.svelte";
	import AchievementBar from "#lib/component/achievements/AchievementBar.svelte";
	import AchievementIcon from "#lib/component/achievements/AchievementIcon.svelte";
	import Badge from "#lib/component/ui/Badge.svelte";
	import Button from "#lib/component/ui/Button.svelte";
	import IconButton from "#lib/component/ui/IconButton.svelte";
	import StatTile from "#lib/component/ui/StatTile.svelte";
	import FluentMegaphone20Filled from "~icons/fluent/megaphone-20-filled";
	import FluentBuildingGovernment20Filled from "~icons/fluent/building-government-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentGlobe20Filled from "~icons/fluent/globe-20-filled";
	import FluentMoney20Filled from "~icons/fluent/money-20-filled";
	import FluentTrophy20Filled from "~icons/fluent/trophy-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentArrowRight20Filled from "~icons/fluent/arrow-right-20-filled";
	import FluentGiftCardArrowRight20Filled from "~icons/fluent/gift-card-arrow-right-20-filled";
	import FluentShieldLock20Filled from "~icons/fluent/shield-lock-20-filled";
	import FluentHistory20Filled from "~icons/fluent/history-20-filled";
	import FluentEdit20Filled from "~icons/fluent/edit-20-filled";
	import FluentDelete20Filled from "~icons/fluent/delete-20-filled";
	import FluentWallet20Filled from "~icons/fluent/wallet-20-filled";
	import FluentBook20Filled from "~icons/fluent/book-20-filled";
	import FluentGrid20Filled from "~icons/fluent/grid-20-filled";
	import { navIcon } from "#lib/component/shell/nav-icons.js";
	import { timeAgo } from "#lib/component/press/time.js";
	import { settings } from "#lib/settings.svelte.js";
	import { APP_NAV_GROUPS } from "#lib/config/sections.js";
	import { closestToUnlock, completionSummary, nextSteps } from "#lib/config/achievements.js";
	import { formatDate, getRegionName } from "#lib/utils/formatting.js";
	import type { PageData } from "./$types";
	import FluentEmojiPartyPopper from "~icons/fluent-emoji/party-popper";
	import FluentEmojiBirthdayCake from "~icons/fluent-emoji/birthday-cake";
	import FluentEmojiWrappedGift from "~icons/fluent-emoji/wrapped-gift";
	import FluentEmojiCrossedSwords from "~icons/fluent-emoji/crossed-swords";

	let { data }: { data: PageData } = $props();

	const regionName = $derived(data.userLocation ? getRegionName(data.userLocation.regionId) : null);

	const directoryGroups = $derived.by(() => {
		const profile = {
			href: `/user/${data.account.id}`,
			label: "Profile",
			description: "Personnel file, career and decorations",
			icon: "profile" as const
		};
		return APP_NAV_GROUPS.map((group) =>
			group.id === "account" ? { ...group, items: [profile, ...group.items] } : group
		);
	});

	const situation = $derived.by(() => {
		const items: {
			tone: "hostile" | "amber" | "friendly";
			label: string;
			href: string;
			detail: string;
		}[] = [];
		if (data.ongoingBattles.length > 0) {
			items.push({
				tone: "hostile",
				label: `${data.ongoingBattles.length} active battle${data.ongoingBattles.length === 1 ? "" : "s"}`,
				href: data.ongoingBattles[0] ? `/battle/${data.ongoingBattles[0].id}` : "/map",
				detail: "in your region"
			});
		}
		if (data.activeWars.length > 0) {
			items.push({
				tone: "amber",
				label: `${data.activeWars.length} war${data.activeWars.length === 1 ? "" : "s"}`,
				href: `/war/${data.activeWars[0]!.id}`,
				detail: "touching your state"
			});
		}
		if (data.leaflets.length > 0) {
			items.push({
				tone: "amber",
				label: `${data.leaflets.length} leaflet${data.leaflets.length === 1 ? "" : "s"}`,
				href: "#leaflets",
				detail: "enemy propaganda detected"
			});
		}
		if (data.personal.unreadInbox > 0) {
			items.push({
				tone: "friendly",
				label: `${data.personal.unreadInbox} unread`,
				href: "/inbox",
				detail: "in your inbox"
			});
		}
		if (data.birthdayInfo.uncollectedYears.length > 0) {
			items.push({
				tone: "amber",
				label: "Birthday gift",
				href: "#birthday-claim",
				detail: "reward ready to collect"
			});
		}
		return items;
	});

	const hasUrgentSituation = $derived(situation.some((item) => item.tone === "hostile"));

	// The briefing's condition line: red when something urgent, amber when
	// there is anything to look at, green when the front is quiet.
	const condition = $derived(
		hasUrgentSituation ? "The front needs you" : situation.length > 0 ? "Matters await you" : "All quiet at the front"
	);

	// DTG of the briefing: the newest signal on the page, so server and client
	// render the same date instead of a live clock.
	const lastTraffic = $derived(
		(
			[
				data.personal.recentArticles[0]?.createdAt,
				data.systemBroadcast?.createdAt,
				data.stateBroadcast?.createdAt,
				data.partyBroadcast?.createdAt,
				data.blocBroadcast?.createdAt,
				data.activeWars[0]?.declaredAt,
				data.ongoingBattles[0]?.startedAt
			] as (Date | string | null | undefined)[]
		)
			.filter((d): d is Date | string => d != null)
			.map((d) => new Date(d))
			.sort((a, b) => b.getTime() - a.getTime())[0]
	);

	// Milestones: nearest achievements plus the concrete next moves, both
	// computed from the same progression snapshot the achievements page uses.
	const completion = $derived(completionSummary(data.progress.achievements));
	const milestones = $derived(closestToUnlock(data.progress.achievements, 3));
	const steps = $derived(nextSteps(data.progress.stats));

	async function handleTravelComplete() {
		try {
			const response = await fetch("/api/travel/arrive", { method: "POST" });
			const result = await response.json();
			if (!result.success && result.timeRemaining > 0) {
				// The client clock ran ahead of the server: check again when it's due.
				setTimeout(handleTravelComplete, result.timeRemaining * 1000 + 500);
				return;
			}
		} catch {
			toast.error("Couldn't confirm your arrival. Try again in a moment.");
		}
		await invalidateAll();
	}

	async function handleTravelCancel() {
		await invalidateAll();
	}
</script>

<PageContainer maxWidth="6xl">
	<PageHeader kicker="Command deck" title="Dashboard" subtitle="Welcome back, {data.account.profile?.name || 'User'}!">
		{#snippet actions()}
			<Button href="/map" variant="subtle" size="sm" icon={FluentGlobe20Filled} class="min-h-10">Situation map</Button>
			<Button href="/posts/new" variant="soft-amber" size="sm" icon={FluentEdit20Filled} class="min-h-10">
				New dispatch
			</Button>
		{/snippet}
	</PageHeader>

	<!-- ======================= SITUATION STRIP ======================= -->
	<section class="panel overflow-hidden rounded-sm" aria-labelledby="situation-heading">
		<div class="flex flex-col gap-3 p-3 sm:p-4">
			<div class="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
				<div class="flex min-w-0 items-start gap-3">
					<span
						class="mt-1.5 size-2.5 shrink-0 motion-safe:animate-pulse rounded-full {hasUrgentSituation
							? 'bg-hostile'
							: situation.length > 0
								? 'bg-primary'
								: 'bg-positive'}"
						aria-hidden="true"
					></span>
					<div class="min-w-0">
						<h2 id="situation-heading" class="font-mono text-[9px] tracking-[0.28em] text-fg-faint uppercase">
							Situation report
						</h2>
						<p class="font-serif text-lg leading-tight text-heading sm:text-xl">{condition}</p>
					</div>
				</div>
				<dl
					class="grid w-full grid-cols-2 gap-x-5 gap-y-1.5 font-mono text-[10px] tracking-[0.12em] uppercase sm:w-auto sm:grid-cols-4"
				>
					<div class="min-w-0">
						<dt class="text-fg-faint">DTG</dt>
						<dd class="truncate text-fg-muted">{lastTraffic ? formatDate(lastTraffic) : "Standing"}</dd>
					</div>
					<div class="min-w-0">
						<dt class="text-fg-faint">Class</dt>
						<dd class="text-fg-muted">Command eyes</dd>
					</div>
					<div class="min-w-0">
						<dt class="text-fg-faint">Wars</dt>
						<dd class="text-fg-muted">
							<span class="text-fg">{data.globalConflict.activeWars}</span> world ·
							<span class="text-fg">{data.activeWars.length}</span> region
						</dd>
					</div>
					<div class="min-w-0">
						<dt class="text-fg-faint">Battles</dt>
						<dd class="text-fg-muted">
							<span class="text-fg">{data.globalConflict.ongoingBattles}</span> world ·
							<span class="text-fg">{data.ongoingBattles.length}</span> region
						</dd>
					</div>
				</dl>
			</div>

			<div class="flex flex-wrap items-center gap-2 border-t border-line/10 pt-3">
				{#if situation.length === 0}
					<span class="text-xs text-fg-muted">All quiet on your front. Check the map or write a dispatch.</span>
				{:else}
					{#each situation as item (item.label)}
						<a
							href={item.href}
							class="press-spring group inline-flex max-w-full min-h-10 items-center gap-2 rounded-sm border px-2.5 py-1.5 text-left text-xs transition-colors
								{item.tone === 'hostile'
								? 'border-hostile/30 bg-hostile/10 text-hostile-fg hover:bg-hostile/15'
								: item.tone === 'amber'
									? 'border-primary/30 bg-primary/10 text-primary-fg hover:bg-primary/15'
									: 'border-friendly/30 bg-friendly/10 text-friendly-fg hover:bg-friendly/15'}"
						>
							<span
								class="size-1.5 shrink-0 rounded-full {item.tone === 'hostile'
									? 'motion-safe:animate-pulse bg-hostile'
									: item.tone === 'amber'
										? 'motion-safe:animate-pulse bg-primary'
										: 'bg-friendly'}"
								aria-hidden="true"
							></span>
							<span class="font-semibold">{item.label}</span>
							<span class="text-fg-muted transition-colors group-hover:text-fg-soft">{item.detail}</span>
						</a>
					{/each}
				{/if}
			</div>
		</div>
	</section>

	{#if data.activeTravel}
		<TravelProgress
			travel={data.activeTravel}
			showCancel={true}
			onComplete={handleTravelComplete}
			onCancel={handleTravelCancel}
		/>
	{/if}

	<!-- ======================= PRIMARY DECK ======================= -->
	<div class="grid items-start gap-4 md:grid-cols-2">
		{#if data.play}<PlayNow play={data.play} />{/if}

		{#if data.career}
			<section class="min-w-0" aria-label="Today's directives">
				<SectionCard padding="sm">
					<Directives career={data.career} />
				</SectionCard>
			</section>
		{/if}

		{#if data.birthdayInfo.uncollectedYears.length > 0}
			<section
				id="birthday-claim"
				class="panel scroll-mt-24 rounded-sm border-primary/35 bg-primary/8 p-3 sm:p-4 md:col-span-2"
				aria-labelledby="birthday-heading"
			>
				<div class="flex flex-col gap-3 sm:flex-row sm:items-center">
					<div class="flex min-w-0 flex-1 items-start gap-3">
						<div
							class="flex size-10 shrink-0 items-center justify-center rounded-sm border border-primary/35 bg-primary/12"
							aria-hidden="true"
						>
							{#if data.birthdayInfo.isBirthday}
								<FluentEmojiBirthdayCake class="size-7" />
							{:else}
								<FluentEmojiWrappedGift class="size-6" />
							{/if}
						</div>
						<div class="min-w-0 flex-1">
							{#if data.birthdayInfo.isBirthday}
								<h2
									id="birthday-heading"
									class="inline-flex flex-wrap items-center gap-1.5 text-sm leading-tight font-bold text-primary-fg"
								>
									<FluentEmojiPartyPopper class="size-4" aria-hidden="true" />
									Happy Birthday, {data.account.profile?.name || "friend"}!
									<FluentEmojiPartyPopper class="size-4" aria-hidden="true" />
								</h2>
								<p class="mt-1 text-xs text-fg-soft">
									Your account turns {data.birthdayInfo.totalYears} today. Here's a gift to celebrate!
								</p>
							{:else}
								<h2
									id="birthday-heading"
									class="inline-flex items-center gap-1.5 text-sm leading-tight font-bold text-primary-fg"
								>
									<FluentEmojiWrappedGift class="size-4" aria-hidden="true" /> A birthday gift is waiting!
								</h2>
								<p class="mt-1 text-xs text-fg-soft">
									{#if data.birthdayInfo.uncollectedYears.length === 1}
										Your year {data.birthdayInfo.uncollectedYears[0]} anniversary reward is ready to collect.
									{:else}
										You have {data.birthdayInfo.uncollectedYears.length} uncollected anniversary rewards saved up.
									{/if}
								</p>
							{/if}
							<p class="data mt-2 text-[11px] text-fg-muted">
								{data.birthdayInfo.rewardPerYear.toLocaleString()} currency × {data.birthdayInfo.uncollectedYears
									.length} year{data.birthdayInfo.uncollectedYears.length !== 1 ? "s" : ""}
							</p>
						</div>
					</div>
					<form
						method="POST"
						action="?/collectBirthday"
						use:enhance={() => {
							return async ({ result, update }) => {
								await update();
								if (result.type === "success") feedback("win");
								else toastResult(result);
							};
						}}
						class="shrink-0 sm:pl-2"
					>
						<Button
							type="submit"
							variant="soft-amber"
							size="sm"
							icon={FluentGiftCardArrowRight20Filled}
							class="min-h-10 w-full sm:w-auto"
						>
							Collect {data.birthdayInfo.rewardTotal.toLocaleString()} Currency
						</Button>
					</form>
				</div>
			</section>
		{/if}
	</div>

	<!-- ======================= SIGNALS ======================= -->
	<section aria-labelledby="signals-heading">
		<SectionCard padding="sm">
			<h2 id="signals-heading" class="section-title">
				<FluentHistory20Filled class="size-3.5" aria-hidden="true" /> Signals
			</h2>
			<div class="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
				<Button href="/chronicle" variant="subtle" size="sm" icon={FluentBook20Filled} class="justify-start min-h-10">
					Chronicle
				</Button>
				<Button href="/posts/new" variant="subtle" size="sm" icon={FluentEdit20Filled} class="justify-start min-h-10">
					Write a Post
				</Button>
				<Button href="/market" variant="subtle" size="sm" icon={FluentMoney20Filled} class="justify-start min-h-10">
					Market
				</Button>
				<Button href="/chat" variant="subtle" size="sm" icon={FluentPeople20Filled} class="justify-start min-h-10">
					Chat
				</Button>
				<Button
					href="/user/{data.account.id}/career#achievements"
					variant="subtle"
					size="sm"
					icon={FluentTrophy20Filled}
					class="justify-start min-h-10"
				>
					Achievements
				</Button>
				<Button
					href="/my-moderation"
					variant="subtle"
					size="sm"
					icon={FluentHistory20Filled}
					class="justify-start min-h-10"
				>
					My record
				</Button>
				{#if data.account.role === "admin" || data.account.role === "moderator"}
					<Button
						href="/moderators"
						variant="subtle"
						size="sm"
						icon={FluentShield20Filled}
						class="justify-start min-h-10"
					>
						Moderator Panel
					</Button>
				{/if}
				{#if data.account.role === "admin"}
					<Button
						href="/admin"
						variant="subtle"
						size="sm"
						icon={FluentShieldLock20Filled}
						class="justify-start min-h-10"
					>
						Admin Panel
					</Button>
				{/if}
			</div>
		</SectionCard>
	</section>

	<!-- ======================= LOWER BOARD ======================= -->
	<div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3 xl:items-start">
		<div class="contents xl:flex xl:flex-col xl:gap-4">
			<!-- Standing orders: broadcasts -->
			<section class="min-w-0" aria-labelledby="orders-heading">
				<SectionCard padding="sm" class="h-full">
					<h2 id="orders-heading" class="section-title border-b border-line/12 pb-2">
						<FluentMegaphone20Filled class="size-3.5" aria-hidden="true" /> Standing orders
					</h2>
					<div class="mt-3 space-y-3">
						{#if data.systemBroadcast}
							<article class="border-l-2 border-hostile/70 pl-2.5">
								<div
									class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-mono text-[9px] tracking-[0.16em] uppercase"
								>
									<span class="break-words text-hostile-fg">General order</span>
									<span class="text-fg-faint">{formatDate(data.systemBroadcast.createdAt)}</span>
								</div>
								<h3 class="text-sm font-bold tracking-wide break-words text-fg uppercase">
									{data.systemBroadcast.title}
								</h3>
								<p class="mt-0.5 text-xs break-words whitespace-pre-wrap text-fg-soft">
									{data.systemBroadcast.content}
								</p>
								<p class="mt-1 font-mono text-[9px] tracking-[0.12em] break-words text-fg-faint uppercase">
									From {data.systemBroadcast.issuer?.profile?.name || "Admin"}
								</p>
							</article>
						{/if}

						{#if data.stateBroadcast}
							<article class="border-l-2 border-politics pl-2.5">
								<div
									class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-mono text-[9px] tracking-[0.16em] uppercase"
								>
									<span class="break-words text-politics-fg"
										>State order · {data.stateBroadcast.state?.name || "State"}</span
									>
									<span class="text-fg-faint">{formatDate(data.stateBroadcast.createdAt)}</span>
								</div>
								<h3 class="text-sm font-bold tracking-wide break-words text-fg uppercase">
									{data.stateBroadcast.title}
								</h3>
								<p class="mt-0.5 text-xs break-words whitespace-pre-wrap text-fg-soft">{data.stateBroadcast.content}</p>
								<p class="mt-1 font-mono text-[9px] tracking-[0.12em] break-words text-fg-faint uppercase">
									From {data.stateBroadcast.issuer?.profile?.name || "President"}
								</p>
							</article>
						{/if}

						{#if data.partyBroadcast}
							<article class="border-l-2 border-positive pl-2.5">
								<div
									class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-mono text-[9px] tracking-[0.16em] uppercase"
								>
									<span class="break-words text-positive-fg"
										>Party order · {data.partyBroadcast.party?.name || "Party"}</span
									>
									<span class="text-fg-faint">{formatDate(data.partyBroadcast.createdAt)}</span>
								</div>
								<h3 class="text-sm font-bold tracking-wide break-words text-fg uppercase">
									{data.partyBroadcast.title}
								</h3>
								<p class="mt-0.5 text-xs break-words whitespace-pre-wrap text-fg-soft">{data.partyBroadcast.content}</p>
								<p class="mt-1 font-mono text-[9px] tracking-[0.12em] break-words text-fg-faint uppercase">
									From {data.partyBroadcast.issuer?.profile?.name || "Party Leader"}
								</p>
							</article>
						{/if}

						{#if data.blocBroadcast}
							<article class="border-l-2 border-friendly pl-2.5">
								<div
									class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-mono text-[9px] tracking-[0.16em] uppercase"
								>
									<span class="break-words text-friendly-fg"
										>Bloc order · {data.blocBroadcast.bloc?.name || "Bloc"}</span
									>
									<span class="text-fg-faint">{formatDate(data.blocBroadcast.createdAt)}</span>
								</div>
								<h3 class="text-sm font-bold tracking-wide break-words text-fg uppercase">
									{data.blocBroadcast.title}
								</h3>
								<p class="mt-0.5 text-xs break-words whitespace-pre-wrap text-fg-soft">{data.blocBroadcast.content}</p>
								<p class="mt-1 font-mono text-[9px] tracking-[0.12em] break-words text-fg-faint uppercase">
									From {data.blocBroadcast.issuer?.profile?.name || "Bloc Leader"}
								</p>
							</article>
						{/if}

						{#if !data.systemBroadcast && !data.stateBroadcast && !data.partyBroadcast && !data.blocBroadcast}
							<p class="text-xs text-fg-muted">No standing orders from your state, party or bloc right now.</p>
						{/if}
					</div>
				</SectionCard>
			</section>

			<!-- Next steps and milestones -->
			<section class="min-w-0" aria-labelledby="steps-heading">
				<SectionCard padding="sm" class="h-full">
					<h2 id="steps-heading" class="section-title border-b border-line/12 pb-2">
						<FluentCheckmark20Filled class="size-3.5" aria-hidden="true" /> Next steps
					</h2>
					<ul class="mt-1.5 grid gap-x-3">
						{#each steps as step (step.id)}
							<li>
								<a
									href={step.href}
									class="group flex min-h-10 items-center gap-2 rounded-sm px-1.5 py-1.5 text-xs transition-colors hover:bg-surface-3"
								>
									{#if step.done}
										<FluentCheckmark20Filled class="size-3.5 shrink-0 text-positive" aria-hidden="true" />
									{:else}
										<span class="size-3.5 shrink-0 rounded-full border border-line/40" aria-hidden="true"></span>
									{/if}
									<span
										class={step.done
											? "min-w-0 break-words text-fg-muted"
											: "min-w-0 break-words text-fg-soft group-hover:text-fg"}>{step.label}</span
									>
									<FluentArrowRight20Filled
										class="ml-auto size-3 shrink-0 text-fg-faint opacity-0 transition-opacity group-hover:opacity-100"
										aria-hidden="true"
									/>
								</a>
							</li>
						{/each}
					</ul>

					<div class="mt-3 border-t border-line/10 pt-3">
						<div class="flex items-center justify-between gap-2">
							<h3 class="section-title">
								<FluentTrophy20Filled class="size-3.5" aria-hidden="true" /> Milestones
							</h3>
							<span class="data text-[11px] text-fg-soft">{completion.percent}%</span>
						</div>
						<p class="mt-0.5 text-[10px] text-fg-faint">
							{completion.unlocked} of {completion.total} achievements unlocked
						</p>
						{#if milestones.length === 0}
							<p class="mt-2 text-xs text-fg-muted">Every milestone is in the bag. See what else the world offers.</p>
						{:else}
							<ul class="mt-2 space-y-2">
								{#each milestones as milestone (milestone.id)}
									<li>
										<a
											href="/user/{data.account.id}/career#achievements"
											class="group block min-h-10 py-1"
											aria-label="View {milestone.achievement.name} on the career record"
										>
											<div class="flex items-center gap-2 text-xs">
												<AchievementIcon name={milestone.achievement.icon} class="size-4 shrink-0 text-primary-fg" />
												<span class="truncate font-semibold text-fg-soft transition-colors group-hover:text-fg">
													{milestone.achievement.name}
												</span>
											</div>
											<AchievementBar class="mt-1.5" progress={milestone.progress} target={milestone.target} />
										</a>
									</li>
								{/each}
							</ul>
						{/if}
						<Button
							href="/user/{data.account.id}/career#achievements"
							variant="ghost"
							size="sm"
							iconRight={FluentArrowRight20Filled}
							class="mt-2 min-h-10"
						>
							All achievements
						</Button>
					</div>
				</SectionCard>
			</section>
		</div>

		<div class="contents xl:flex xl:flex-col xl:gap-4">
			<!-- The front: wars and battles touching your region -->
			<section class="min-w-0" aria-labelledby="front-heading">
				<SectionCard padding="sm" class="h-full">
					<h2 id="front-heading" class="section-title border-b border-line/12 pb-2">
						<FluentShield20Filled class="size-3.5" aria-hidden="true" /> The front
						<span class="data ml-auto text-[9px] font-normal tracking-[0.12em] text-fg-faint">
							{data.activeWars.length}W · {data.ongoingBattles.length}B
						</span>
					</h2>

					{#if data.activeWars.length === 0 && data.ongoingBattles.length === 0}
						<p class="mt-3 text-xs text-fg-muted">The borders are quiet. No wars or battles touch your region.</p>
					{:else}
						<div class="mt-1 divide-y divide-line/10">
							{#each data.activeWars as war (war.id)}
								{const exhaustionPct = $derived(Math.min(100, (war.exhaustion / war.exhaustionLimit) * 100))}
								<a href="/war/{war.id}" class="group block py-2.5">
									<div class="flex flex-wrap items-center gap-2">
										<Badge tone={war.side === "defender" ? "blue" : "red"} size="xs">
											{war.side === "defender" ? "Defending" : "Attacking"}
										</Badge>
										{#if war.ongoingBattles > 0}
											<span
												class="flex items-center gap-1 font-mono text-[9px] tracking-[0.12em] text-primary-fg uppercase"
											>
												<FluentEmojiCrossedSwords class="size-3" aria-hidden="true" />
												{war.ongoingBattles} live
											</span>
										{/if}
										<span class="ml-auto font-mono text-[9px] text-fg-faint">{formatDate(war.declaredAt)}</span>
									</div>
									<p class="mt-1 flex items-baseline gap-1.5 text-sm leading-tight">
										<span class="truncate font-semibold text-fg transition-colors group-hover:text-primary-hover">
											{war.attacker.name}
										</span>
										<span class="shrink-0 font-mono text-[9px] text-fg-faint">vs</span>
										<span class="truncate font-semibold text-fg transition-colors group-hover:text-primary-hover">
											{war.defender.name}
										</span>
									</p>
									<div class="mt-1.5 flex items-center gap-2">
										<span class="shrink-0 font-mono text-[9px] tracking-[0.12em] text-fg-faint uppercase">
											Exhaustion {war.exhaustion}/{war.exhaustionLimit}
										</span>
										<progress
											class="progress-fill progress-sheen h-1 w-full flex-1 overflow-hidden rounded-full bg-surface-0 ring-1 ring-line/10 {exhaustionPct >
											80
												? 'progress-fill-danger'
												: 'progress-fill-calm'}"
											value={exhaustionPct}
											max={100}
											aria-label="War exhaustion"
										></progress>
									</div>
								</a>
							{/each}
							{#each data.ongoingBattles as battle (battle.id)}
								<a href="/battle/{battle.id}" class="group flex items-center gap-2.5 py-2.5">
									<span class="size-1.5 shrink-0 motion-safe:animate-pulse rounded-full bg-primary" aria-hidden="true"
									></span>
									<div class="min-w-0 flex-1">
										<p class="truncate text-sm font-semibold text-fg transition-colors group-hover:text-primary-hover">
											{getRegionName(battle.regionId)}
										</p>
										<p class="truncate font-mono text-[9px] tracking-[0.1em] text-fg-muted uppercase">
											{battle.attackerState.name} → {battle.defenderState.name}
										</p>
									</div>
									<span class="shrink-0 font-mono text-[9px] tracking-[0.12em] text-primary-fg uppercase">Battle</span>
								</a>
							{/each}
						</div>
					{/if}
				</SectionCard>
			</section>

			<!-- Posting: where you stand -->
			<section class="min-w-0" aria-labelledby="posting-heading">
				<SectionCard padding="sm" class="h-full">
					<h2 id="posting-heading" class="section-title border-b border-line/12 pb-2">
						<FluentGlobe20Filled class="size-3.5" aria-hidden="true" /> Posting
					</h2>
					<div class="paper relative mt-3 rounded-sm p-3 sm:p-4">
						<span class="stamp absolute top-3 right-3" style:--stamp-tilt="4deg">
							{data.stateSnapshot?.capitulated ? "Capitulated" : "On station"}
						</span>
						<p class="font-mono text-[10px] tracking-[0.3em] text-fg-muted uppercase">Stationed at</p>
						{#if data.stateSnapshot}
							<div class="mt-3 flex items-start gap-3.5">
								<Logo
									src={data.stateSnapshot.logo}
									alt={data.stateSnapshot.name}
									class="size-12 shrink-0 rounded-sm border border-line/30"
									placeholderIcon={FluentBuildingGovernment20Filled}
									placeholderGradient="from-friendly-bg to-surface-8"
								/>
								<div class="min-w-0 flex-1">
									<a
										href="/state/{data.stateSnapshot.id}"
										class="inline-block min-h-10 py-1 font-serif text-xl leading-tight break-words text-fg transition-colors hover:underline"
									>
										{data.stateSnapshot.name}
									</a>
									<p class="text-sm text-fg-muted">{regionName}</p>
									<dl class="mt-2.5 grid gap-1.5 font-mono text-[11px] tracking-[0.12em] text-fg-muted uppercase">
										<div class="flex items-baseline gap-2">
											<dt class="shrink-0">Population</dt>
											<dd class="flex-1 border-b border-dotted border-line/40"></dd>
											<dd class="shrink-0 text-fg">{data.stateSnapshot.population.toLocaleString()}</dd>
										</div>
										<div class="flex items-baseline gap-2">
											<dt class="shrink-0">Rating</dt>
											<dd class="flex-1 border-b border-dotted border-line/40"></dd>
											<dd class="shrink-0 text-fg">{data.stateSnapshot.rating.toLocaleString()}</dd>
										</div>
									</dl>
								</div>
							</div>
						{:else}
							<p class="mt-2 max-w-md text-sm text-fg-muted">
								{regionName ? `${regionName} is not controlled by any state.` : "You have not settled in a region yet."}
								Use Explore Map to find one.
							</p>
						{/if}
						<div class="mt-3 flex items-end justify-between gap-3 border-t border-line/25 pt-3">
							<div class="font-mono text-[9px] tracking-[0.18em] text-fg-muted uppercase">
								<p>Region file · {data.userLocation?.regionId ?? "unassigned"}</p>
								{#if data.userLocation}
									<a
										href="/region/{data.userLocation.regionId}"
										class="inline-flex min-h-10 items-center underline decoration-dotted underline-offset-4 hover:text-primary"
									>
										Open region file
									</a>
								{:else}
									<p>No region assignment</p>
								{/if}
							</div>
							<span
								class="grid size-10 shrink-0 place-items-center rounded-full border-[3px] border-double border-line/40 font-serif text-[10px] text-fg-muted"
								aria-hidden="true">PSY</span
							>
						</div>
					</div>
				</SectionCard>
			</section>
		</div>

		<div class="contents xl:flex xl:flex-col xl:gap-4">
			<!-- Press rack: dispatches and intercepted leaflets -->
			<section class="min-w-0" aria-labelledby="press-heading">
				<SectionCard padding="sm" class="h-full">
					<h2 id="press-heading" class="section-title border-b border-line/12 pb-2">
						<FluentBook20Filled class="size-3.5" aria-hidden="true" /> Press rack
						<a
							href="/posts"
							class="ml-auto inline-flex min-h-10 items-center font-mono text-[9px] font-normal tracking-[0.12em] text-fg-faint uppercase hover:text-fg"
						>
							All posts
						</a>
					</h2>

					{#if data.personal.recentArticles.length === 0}
						<p class="mt-3 text-xs text-fg-muted">Nothing in print yet. Write the first dispatch from Signals.</p>
					{:else}
						<ul class="mt-1 divide-y divide-line/10">
							{#each data.personal.recentArticles as article (article.id)}
								<li class="py-2.5">
									<a href="/posts/{article.id}" class="group flex items-start gap-3">
										<div class="min-w-0 flex-1">
											<div class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
												<span class="font-serif text-[11px] tracking-[0.14em] text-fg-muted uppercase">
													{article.newspaperName ?? "Independent"}
												</span>
												<span class="font-mono text-[9px] tracking-[0.12em] text-fg-faint uppercase">
													{formatDate(article.createdAt)}
												</span>
											</div>
											<p
												class="mt-0.5 truncate font-serif text-base leading-snug text-fg transition-colors group-hover:text-primary-hover"
											>
												{article.title}
											</p>
											<p class="truncate font-mono text-[9px] tracking-[0.12em] text-fg-faint uppercase">
												By {article.authorName ?? "Unknown"} · {timeAgo(article.createdAt)}{#if article.minutes}
													· {article.minutes} min{/if}
											</p>
										</div>
										{#if settings.loadImages && article.cover}
											<img
												src={article.cover}
												alt=""
												loading="lazy"
												decoding="async"
												referrerpolicy="no-referrer"
												class="size-10 shrink-0 rounded-sm border border-line/15 object-cover grayscale-[35%]"
											/>
										{/if}
									</a>
								</li>
							{/each}
						</ul>
					{/if}

					{#if data.leaflets.length > 0}
						<div class="mt-3 space-y-2 border-t border-line/10 pt-3">
							<p class="font-mono text-[9px] tracking-[0.22em] text-fg-faint uppercase">Intercepted material</p>
							{#each data.leaflets as leaflet, i (leaflet.id)}
								<article
									id={i === 0 ? "leaflets" : undefined}
									class="paper relative scroll-mt-24 rounded-sm p-3 pr-14"
									style:--stamp-tilt="{i % 2 ? 6 : -8}deg"
									aria-label="Enemy propaganda leaflet"
								>
									<span class="stamp absolute top-2 right-2">Propaganda</span>
									<p class="font-mono text-[9px] tracking-[0.18em] text-fg-muted uppercase">
										Leaflet · {formatDate(leaflet.droppedAt)}
									</p>
									<p class="mt-1 font-serif text-sm leading-snug break-words whitespace-pre-wrap text-fg">
										{leaflet.message}
									</p>
									<p class="mt-1 text-[10px] text-fg-muted">
										{leaflet.from ? `Dropped by ${leaflet.from}.` : "Sender unknown."}
									</p>
								</article>
							{/each}
						</div>
					{/if}
				</SectionCard>
			</section>

			<!-- Personal ledger: wallet, party, station, wars -->
			<section class="min-w-0" aria-labelledby="ledger-heading">
				<h2 id="ledger-heading" class="section-title border-b border-line/12 pb-2">
					<FluentWallet20Filled class="size-3.5" aria-hidden="true" /> Personal ledger
				</h2>
				<div class="mt-3 grid gap-2 sm:grid-cols-2">
					<StatTile
						label="Wallet"
						value={data.personal.balance.toLocaleString()}
						hint="currency on hand"
						href="/transactions"
						icon={FluentWallet20Filled}
					/>
					<StatTile
						label="Party"
						value={data.personal.party?.name ?? "Unaligned"}
						hint={data.personal.party ? "your party" : "find a party"}
						href={data.personal.party ? `/party/${data.personal.party.id}` : "/party"}
						icon={FluentPeople20Filled}
						tone="positive"
					/>
					<StatTile
						label="Station"
						value={regionName ?? "No residence"}
						hint={data.stateSnapshot?.name ?? "explore the map"}
						href={data.userLocation ? `/region/${data.userLocation.regionId}` : "/map"}
						icon={FluentGlobe20Filled}
						tone="friendly"
					/>
					<StatTile
						label="Wars"
						value={String(data.activeWars.length)}
						hint="in your region"
						href={data.activeWars[0] ? `/war/${data.activeWars[0].id}` : "/war"}
						icon={FluentShield20Filled}
						tone="hostile"
					/>
				</div>
			</section>
		</div>
	</div>

	<!-- ======================= REGISTRY / DIRECTORY ======================= -->
	<section aria-labelledby="registry-heading">
		<SectionCard padding="sm" class="overflow-hidden">
			<div class="flex flex-wrap items-center justify-between gap-2 border-b border-line/12 pb-2.5">
				<h2 id="registry-heading" class="section-title">
					<FluentGrid20Filled class="size-3.5" aria-hidden="true" /> Registry
				</h2>
				<span class="font-mono text-[10px] tracking-[0.16em] text-fg-faint uppercase">Index</span>
			</div>

			<div class="mt-3">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<h3 class="section-title">
						<FluentBook20Filled class="size-3.5" aria-hidden="true" /> Chronicle worlds
					</h3>
					<a
						href="/chronicle"
						class="inline-flex min-h-10 items-center font-mono text-[9px] tracking-[0.12em] text-fg-faint uppercase hover:text-fg"
					>
						Open the Chronicle
					</a>
				</div>
				{#if data.chronicleWorlds.length > 0}
					<ul class="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
						{#each data.chronicleWorlds as world (world.seed)}
							<li class="panel-muted flex flex-wrap items-center justify-between gap-x-2 gap-y-1 p-2.5">
								<div class="min-w-0">
									<a
										href="/chronicle?seed={encodeURIComponent(world.seed)}"
										class="inline-flex min-h-10 max-w-full items-center truncate font-mono text-sm text-fg-soft hover:text-primary-hover"
									>
										{world.seed}
									</a>
									<p class="font-mono text-[10px] text-fg-muted">
										Y{Math.floor(world.tick / 360) + 1} · tick {world.tick.toLocaleString()} · {timeAgo(
											world.updatedAt
										)}
									</p>
								</div>
								<div class="flex shrink-0 items-center gap-1.5">
									{#if world.shared}<Badge tone="blue" size="xs">Players inside</Badge>{/if}
									{#if !world.shared || data.account.role === "admin"}
										<form
											method="POST"
											action="?/deleteWorld"
											use:confirmSubmit={{
												title: "Delete this world?",
												body: `"${world.seed}" will be removed from the server. A copy saved in this browser is not affected.`,
												confirmLabel: "Delete world",
												danger: true
											}}
											use:enhance={() => {
												return async ({ result, update }) => {
													await update();
													toastResult(result);
													if (result.type === "success" && typeof result.data?.message === "string") {
														toast.success(result.data.message);
													}
												};
											}}
										>
											<input type="hidden" name="seed" value={world.seed} />
											<IconButton
												type="submit"
												icon={FluentDelete20Filled}
												label="Delete world {world.seed}"
												variant="soft-red"
												size="xs"
												shape="square"
											/>
										</form>
									{/if}
								</div>
							</li>
						{/each}
					</ul>
				{:else}
					<p class="mt-2 text-xs text-fg-muted">No worlds saved on the server yet.</p>
				{/if}
			</div>

			<div class="mt-4 border-t border-line/15 pt-4">
				<h3 class="section-title">
					<FluentGrid20Filled class="size-3.5" aria-hidden="true" /> Directory
				</h3>
				<div class="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
					{#each directoryGroups as group (group.id)}
						<div class="panel-muted p-3">
							<div class="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
								<h4 class="section-title">{group.label}</h4>
							</div>
							<p class="mt-0.5 text-[11px] text-fg-faint">{group.blurb}</p>
							<ul class="mt-2 grid gap-0.5">
								{#each group.items as item (item.href)}
									{const Icon = $derived(navIcon(item.icon))}
									<li>
										<a
											href={item.href}
											class="press-spring group flex min-h-10 items-center gap-2.5 rounded-sm px-1.5 py-1 transition-colors hover:bg-surface-4"
										>
											<Icon
												class="size-4 shrink-0 text-fg-muted transition-colors group-hover:text-primary-fg"
												aria-hidden="true"
											/>
											<span class="min-w-0 flex-1">
												<span class="block text-xs font-medium text-fg-soft transition-colors group-hover:text-fg">
													{item.label}
												</span>
												<span class="block text-[11px] leading-snug text-fg-muted">{item.description}</span>
											</span>
										</a>
									</li>
								{/each}
							</ul>
						</div>
					{/each}
				</div>
			</div>
		</SectionCard>
	</section>
</PageContainer>
