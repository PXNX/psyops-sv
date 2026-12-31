<!-- src/routes/(authenticated)/(dock)/user/[id]/career/+page.svelte -->
<!-- A citizen's service record: decorations, offices and the world record in one dated ledger. -->
<script lang="ts">
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import { enhance } from "$app/forms";
	import FluentBriefcase20Filled from "~icons/fluent/briefcase-20-filled";
	import FluentCalendar20Filled from "~icons/fluent/calendar-20-filled";
	import FluentHistory20Filled from "~icons/fluent/history-20-filled";
	import FluentRibbon20Filled from "~icons/fluent/ribbon-20-filled";
	import UserLink from "#lib/component/UserLink.svelte";
	import { celebrate } from "#lib/utils/celebrate.js";
	import { medalInfo } from "../medals.js";
	import FluentTrophy20Filled from "~icons/fluent/trophy-20-filled";
	import FluentBuildingGovernment20Filled from "~icons/fluent/building-government-20-filled";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import RelatedLinks from "#lib/component/RelatedLinks.svelte";
	import Modal from "#lib/component/Modal.svelte";
	import type { HistoryEntry } from "#lib/server/services/military/history.js";
	import Button from "#lib/component/ui/Button.svelte";
	import AchievementBoard from "#lib/component/achievements/AchievementBoard.svelte";
	import { formatDate as dtgDate, getDurationText } from "#lib/utils/formatting.js";
	const { data } = $props();

	type Medal = (typeof data.career.medals)[number];
	type StatePosition = (typeof data.career.statePositions)[number];
	type PartyMembership = (typeof data.career.partyMemberships)[number];
	type NewspaperPosition = (typeof data.career.newspaperPositions)[number];

	type TimelineEntry =
		| { kind: "medal"; category: "medals"; date: number; medal: Medal }
		| { kind: "state"; category: "political"; date: number; position: StatePosition }
		| { kind: "party"; category: "political"; date: number; membership: PartyMembership }
		| { kind: "newspaper"; category: "other"; date: number; newspaper: NewspaperPosition }
		| { kind: "joined"; category: "other"; date: number }
		| { kind: "history"; category: "world"; date: number; entry: HistoryEntry };

	type CareerFilter = "political" | "medals" | "world";
	let activeFilter = $state<CareerFilter | null>(null);

	const toggleFilter = (type: CareerFilter) => {
		activeFilter = activeFilter === type ? null : type;
	};

	const hasPoliticalPositions = $derived(
		data.career.statePositions.length > 0 || data.career.partyMemberships.length > 0
	);

	/** The record card's printed details: file number, current rank, service dates. */
	const fileNumber = $derived(
		`SR-${data.user.id
			.replace(/[^a-z0-9]/gi, "")
			.slice(-8)
			.toUpperCase()
			.padStart(8, "0")}`
	);
	const rank = $derived(
		data.career.statePositions[0]?.title ??
			(data.career.partyMemberships[0]
				? `${data.career.partyMemberships[0].role} · ${data.career.partyMemberships[0].partyAbbreviation ?? data.career.partyMemberships[0].partyName}`
				: "Citizen")
	);
	/** Calendar year of a dated entry, for the record's year dividers. */
	function entryYear(entry: TimelineEntry): number | null {
		return entry.kind === "newspaper" ? null : new Date(entry.date).getUTCFullYear();
	}

	// Dated career events (medals, offices, world history and enlistment), newest first.
	const datedEntries = $derived.by(() => {
		const entries: TimelineEntry[] = [];
		for (const medal of data.career.medals) {
			entries.push({ kind: "medal", category: "medals", date: new Date(medal.awardedAt).getTime(), medal });
		}
		for (const position of data.career.statePositions) {
			entries.push({
				kind: "state",
				category: "political",
				date: new Date(position.appointedAt).getTime(),
				position
			});
		}
		for (const membership of data.career.partyMemberships) {
			entries.push({
				kind: "party",
				category: "political",
				date: new Date(membership.joinedAt).getTime(),
				membership
			});
		}
		for (const entry of data.history) {
			// The enlisted milestone below already carries the same date.
			if (entry.kind === "founded" && entry.title === "Joined PsyOps") continue;
			entries.push({ kind: "history", category: "world", date: new Date(entry.at).getTime(), entry });
		}
		entries.push({ kind: "joined", category: "other", date: new Date(data.user.createdAt).getTime() });
		entries.sort((a, b) => b.date - a.date);
		return entries;
	});

	// Newspaper positions have no date, so they collect under their own heading
	// at the bottom when no filter is active.
	const timelineEntries = $derived.by(() => {
		if (activeFilter) {
			return datedEntries.filter((entry) => entry.category === activeFilter);
		}

		const entries = [...datedEntries];
		for (const newspaper of data.career.newspaperPositions) {
			entries.push({ kind: "newspaper", category: "other", date: 0, newspaper });
		}
		return entries;
	});

	const timelineGroups = $derived.by(() => {
		const groups: {
			key: string;
			heading: string;
			note: string;
			entries: TimelineEntry[];
		}[] = [];
		for (const entry of timelineEntries) {
			const year = entryYear(entry);
			const key = year === null ? "press-service" : String(year);
			let group = groups.find((candidate) => candidate.key === key);
			if (!group) {
				group = {
					key,
					heading: year === null ? "Press service" : String(year),
					note: year === null ? "Undated" : "Anno",
					entries: []
				};
				groups.push(group);
			}
			group.entries.push(entry);
		}
		return groups;
	});

	const getRankIcon = (rank: string) => {
		switch (rank) {
			case "owner":
				return "👑";
			case "editor":
				return "✏️";
			case "author":
				return "📝";
			default:
				return "•";
		}
	};

	const formatDate = (date: string | Date) => dtgDate(date);

	const historyDot: Record<HistoryEntry["tone"], string> = {
		neutral: "bg-surface-9",
		blue: "bg-primary",
		green: "bg-positive",
		red: "bg-error",
		amber: "bg-warning"
	};

	let showMedalModal = $state(false);
	let medalForm = $state({
		medalType: "honor" as string,
		reason: ""
	});
</script>

<svelte:head>
	<title>{`${data.user.name || "Player"} service record · PsyOps`}</title>
</svelte:head>

<h1 class="sr-only">Career record</h1>
<PageContainer maxWidth="5xl">
	<!-- Record header: a personnel record card, not a page banner. -->
	<header class="panel relative overflow-hidden rounded-sm">
		<div class="flex flex-wrap items-center justify-between gap-2 border-b border-line/15 px-4 py-2.5 sm:px-5">
			<p class="font-mono text-[10px] tracking-[0.3em] text-fg-faint uppercase">Service record · Personnel</p>
			<p class="font-mono text-[10px] tracking-[0.2em] text-fg-muted uppercase">File No. {fileNumber}</p>
		</div>
		<div class="relative p-4 sm:p-5">
			<span class="confidential absolute top-4 right-4 hidden sm:inline-block" aria-hidden="true">Confidential</span>
			<div class="flex flex-wrap items-center gap-4 sm:pr-28">
				<div class="contents">
					<UserLink
						id={data.user.id}
						name={data.user.name || "Anonymous"}
						avatar={data.user.logo}
						party={{ abbreviation: data.user.partyAbbreviation, color: data.user.partyColor }}
						subtitle="Enlisted {formatDate(data.user.createdAt)}"
						size="md"
						class="flex-1"
					/>
				</div>
				<dl class="grid grid-cols-3 gap-5 text-center sm:gap-7">
					<div>
						<dt class="text-[10px] tracking-[0.16em] text-fg-muted uppercase">Newspapers</dt>
						<dd class="mt-0.5 font-serif text-2xl leading-none text-fg">{data.career.stats.newspaperCount}</dd>
					</div>
					<div>
						<dt class="text-[10px] tracking-[0.16em] text-fg-muted uppercase">Medals</dt>
						<dd class="mt-0.5 font-serif text-2xl leading-none text-fg">{data.career.stats.medalCount}</dd>
					</div>
					<div>
						<dt class="text-[10px] tracking-[0.16em] text-fg-muted uppercase">Honours</dt>
						<dd class="mt-0.5 font-serif text-2xl leading-none text-fg">{data.career.stats.decorationCount}</dd>
					</div>
				</dl>
			</div>
			<dl
				class="mt-4 grid gap-2 border-t border-dashed border-line/20 pt-3 font-mono text-[10px] tracking-[0.14em] text-fg-muted uppercase sm:grid-cols-3"
			>
				<div class="min-w-0">
					<dt class="text-fg-faint">Rank</dt>
					<dd class="mt-0.5 truncate text-fg">{rank}</dd>
				</div>
				<div>
					<dt class="text-fg-faint">Dates of service</dt>
					<dd class="mt-0.5 text-fg">{formatDate(data.user.createdAt)} – Present</dd>
				</div>
				<div>
					<dt class="text-fg-faint">Time in service</dt>
					<dd class="mt-0.5 text-fg">{getDurationText(data.user.createdAt)}</dd>
				</div>
			</dl>
		</div>
	</header>

	<!-- Medals awarded by a head of state -->
	{#if data.career.medals.length > 0 || data.canAwardMedal}
		<section id="decorations" class="panel rounded-sm p-5 space-y-4">
			<div class="flex items-center justify-between gap-3">
				<h2 class="section-title">
					<FluentRibbon20Filled class="size-5 text-primary-fg" />
					Medals &amp; citations
				</h2>
				{#if data.canAwardMedal}
					<Button variant="soft-amber" size="sm" icon={FluentTrophy20Filled} onclick={() => (showMedalModal = true)}>
						Award Medal
					</Button>
				{/if}
			</div>

			{#if data.career.medals.length > 0}
				<!-- Ribbon rack, mounted on a strip of uniform cloth -->
				<div class="flex justify-center">
					<div class="uniform-strip rounded-sm px-6 py-4">
						<div class="grid grid-cols-3 gap-1.5">
							{#each data.career.medals as medal, i (medal.id)}
								<span
									class="animate-pop-in block h-4 w-11 rounded-[1px] border border-black/40 shadow-sm"
									style="background: {medalInfo(medal.medalType).ribbon}; --rise-delay: {100 + i * 50}ms"
									title={medalInfo(medal.medalType).label}
								></span>
							{/each}
						</div>
						<p class="mt-2.5 text-center font-mono text-[9px] tracking-[0.24em] text-white/45 uppercase">
							Ribbon rack · {data.career.medals.length} awarded
						</p>
					</div>
				</div>

				<!-- Citations, each printed as a certificate -->
				<ul class="grid gap-3 sm:grid-cols-2">
					{#each data.career.medals as medal (medal.id)}
						{const info = $derived(medalInfo(medal.medalType))}
						<li class="paper relative rounded-sm p-4">
							<div
								class="pointer-events-none absolute inset-2 border-[3px] border-double border-line/25"
								aria-hidden="true"
							></div>
							<div class="relative flex gap-3">
								<div class="flex w-11 shrink-0 flex-col items-center">
									<span class="block h-3 w-full border border-line/40" style="background: {info.ribbon}"></span>
									<span class="mt-1 text-2xl leading-none" aria-hidden="true">{info.emoji}</span>
								</div>
								<div class="min-w-0 flex-1">
									<p class="font-serif text-base leading-tight text-fg">{info.label}</p>
									<p class="mt-1 text-sm leading-relaxed text-fg-soft italic break-words">“{medal.reason}”</p>
									<p
										class="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 font-mono text-[10px] tracking-[0.1em] text-fg-muted uppercase"
									>
										<UserLink
											id={medal.awardedBy.id}
											name={medal.awardedBy.name}
											avatar={medal.awardedBy.logo}
											size="xs"
										/>
										<span>· {medal.stateName} · {formatDate(medal.awardedAt)}</span>
									</p>
								</div>
								<span class="medal-seal hidden shrink-0 sm:grid" aria-hidden="true">★</span>
							</div>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="text-sm text-fg-muted">No decorations yet.</p>
			{/if}
		</section>
	{/if}

	<!-- Ledger -->
	<section class="space-y-3">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<h2 class="section-title">
				<FluentCalendar20Filled class="size-5 text-secondary" />
				Service record
			</h2>
			{#if hasPoliticalPositions || data.career.medals.length > 0 || data.history.length > 0}
				<div class="flex flex-wrap items-center gap-2">
					<Button
						type="button"
						size="xs"
						variant={activeFilter === "political" ? "soft-amber" : "subtle"}
						icon={FluentBuildingGovernment20Filled}
						onclick={() => toggleFilter("political")}
					>
						Offices
					</Button>
					<Button
						type="button"
						size="xs"
						variant={activeFilter === "medals" ? "soft-amber" : "subtle"}
						icon={FluentTrophy20Filled}
						onclick={() => toggleFilter("medals")}
					>
						Medals
					</Button>
					<Button
						type="button"
						size="xs"
						variant={activeFilter === "world" ? "soft-amber" : "subtle"}
						icon={FluentHistory20Filled}
						onclick={() => toggleFilter("world")}
					>
						World
					</Button>
				</div>
			{/if}
		</div>

		<div class="paper rounded-sm">
			{#if timelineGroups.length === 0}
				<p class="p-6 text-center text-sm text-fg-muted">Nothing on record yet.</p>
			{:else}
				{#each timelineGroups as group (group.key)}
					<div class="flex items-baseline justify-between gap-3 border-b border-line/40 px-4 py-1.5">
						<h3 class="font-serif text-lg leading-none">{group.heading}</h3>
						<span class="font-mono text-[9px] tracking-[0.24em] text-fg-muted uppercase">{group.note}</span>
					</div>
					{#each group.entries as entry, i (group.key + "-" + entry.kind + "-" + i)}
						<div class="flex gap-3 border-b border-line/15 p-3 last:border-b-0 sm:gap-4 sm:p-4">
							<!-- Date column: the ledger margin -->
							<div
								class="w-24 shrink-0 border-r border-line/20 pr-2 pt-0.5 text-right font-mono text-[10px] leading-tight tracking-[0.08em] text-fg-muted uppercase"
							>
								{#if entry.kind === "newspaper"}
									—
								{:else}
									{formatDate(new Date(entry.date))}
								{/if}
							</div>

							<!-- Mark -->
							<div class="w-5 shrink-0 pt-0.5">
								{#if entry.kind === "medal"}
									<span
										class="mt-0.5 block h-3 w-7 rounded-[1px] border border-line/50"
										style="background: {medalInfo(entry.medal.medalType).ribbon}"
									></span>
								{:else if entry.kind === "state"}
									<FluentBuildingGovernment20Filled class="size-5 text-fg-muted" />
								{:else if entry.kind === "party"}
									<FluentFlag20Filled class="size-5" style="color: {entry.membership.partyColor}" />
								{:else if entry.kind === "newspaper"}
									<FluentBriefcase20Filled class="size-5 text-fg-muted" />
								{:else if entry.kind === "history"}
									<span class="mt-1 block size-2.5 rounded-full ring-4 ring-surface-1 {historyDot[entry.entry.tone]}"
									></span>
								{:else}
									<FluentCalendar20Filled class="size-5 text-fg-muted" />
								{/if}
							</div>

							<!-- Entry -->
							<div class="min-w-0 flex-1 text-sm">
								{#if entry.kind === "medal"}
									<p class="font-semibold text-fg">{medalInfo(entry.medal.medalType).label}</p>
									<p class="text-xs text-fg-muted">{entry.medal.stateName}</p>
								{:else if entry.kind === "state"}
									<p class="font-semibold text-fg">
										{entry.position.title} of
										<a
											href="/state/{entry.position.stateId}"
											class="text-primary-fg hover:text-primary-fg transition-colors">{entry.position.stateName}</a
										>
									</p>
									{#if entry.position.term}
										<p class="text-xs text-fg-muted">Term {entry.position.term}</p>
									{/if}
								{:else if entry.kind === "party"}
									<p class="font-semibold text-fg">
										<span class="capitalize">{entry.membership.role}</span> of
										<a
											href="/party/{entry.membership.partyId}"
											class="hover:underline"
											style="color: {entry.membership.partyColor}"
										>
											{entry.membership.partyName}{entry.membership.partyAbbreviation
												? ` (${entry.membership.partyAbbreviation})`
												: ""}
										</a>
									</p>
									<a
										href="/state/{entry.membership.stateId}"
										class="text-xs text-fg-muted hover:text-fg-soft transition-colors"
									>
										{entry.membership.stateName}
									</a>
								{:else if entry.kind === "newspaper"}
									<a
										href="/newspaper/{entry.newspaper.newspaperId}"
										class="font-semibold text-fg hover:text-primary-fg transition-colors"
									>
										{entry.newspaper.newspaperName}
									</a>
									<div class="mt-1 flex flex-wrap gap-1.5">
										{#each entry.newspaper.positions as position}
											<span
												class="border border-line/30 px-1.5 py-0.5 font-mono text-[9px] tracking-[0.14em] text-fg-muted uppercase"
											>
												{getRankIcon(position.rank)}
												{position.rank}
											</span>
										{/each}
									</div>
								{:else if entry.kind === "history"}
									<div class="flex flex-wrap items-center gap-1.5">
										<span
											class="flex items-center gap-1 border border-line/30 px-1.5 py-0.5 font-mono text-[9px] tracking-[0.14em] text-fg-muted uppercase"
										>
											<span class="size-1.5 rounded-full {historyDot[entry.entry.tone]}" aria-hidden="true"></span>
											{entry.entry.kind}
										</span>
										<span class="font-medium text-fg">{entry.entry.title}</span>
									</div>
									{#if entry.entry.person}
										<p class="text-xs text-fg-muted mt-0.5">
											<UserLink id={entry.entry.person.id} name={entry.entry.person.name} size="xs" plain />
										</p>
									{/if}
									{#if entry.entry.detail}
										<p class="text-xs text-fg-muted mt-0.5">{entry.entry.detail}</p>
									{/if}
								{:else}
									<p class="font-semibold text-fg">Enlisted</p>
								{/if}
							</div>
						</div>
					{/each}
				{/each}
			{/if}
		</div>
	</section>

	<!-- Achievements: the progression board, moved here from its own page. -->
	<section id="achievements" class="scroll-mt-4 space-y-3">
		<h2 class="section-title">
			<FluentTrophy20Filled class="size-5 text-primary-fg" />
			Achievements
		</h2>
		<AchievementBoard achievements={data.achievements} decorations={data.career.decorations} />
	</section>

	<RelatedLinks
		links={[
			{ href: `/user/${data.user.id}`, label: "Personnel file" },
			{ href: `/user/${data.user.id}/networth`, label: "Net worth" },
			{ href: "/user/richest", label: "Richest players" }
		]}
	/>
</PageContainer>

<!-- Medal Award Modal -->
<Modal bind:open={showMedalModal} title="Award Medal to {data.user.name}">
	<form
		method="POST"
		action="/user/{data.user.id}?/awardMedal"
		class="space-y-4"
		use:enhance={() => {
			return async ({ result, update }) => {
				await update();
				toastResult(result);
				if (result.type === "success") {
					showMedalModal = false;
					celebrate(document.getElementById("decorations"));
				}
			};
		}}
	>
		<div>
			<label class="field-label" for="medalType">Medal</label>
			<select
				id="medalType"
				name="medalType"
				class="field-control rounded-sm px-3 py-2.5 w-full"
				bind:value={medalForm.medalType}
			>
				<option value="honor">🏆 Honor — outstanding achievement</option>
				<option value="valor">🛡️ Valor — courage and bravery</option>
				<option value="excellence">⭐ Excellence — exceptional quality</option>
				<option value="service">🎖️ Service — dedicated service</option>
				<option value="leadership">👑 Leadership — exceptional leadership</option>
			</select>
			<span
				class="mt-2 block h-3 w-14 rounded-[1px] border border-black/40"
				style="background: {medalInfo(medalForm.medalType).ribbon}"
			></span>
		</div>

		<div>
			<label class="field-label" for="reason">Citation</label>
			<textarea
				id="reason"
				name="reason"
				class="field-control rounded-sm px-3 py-2.5 w-full h-24"
				placeholder="For…"
				bind:value={medalForm.reason}
				required></textarea>
			<p class="field-hint">One medal per month.</p>
		</div>

		<div class="flex justify-end gap-2">
			<Button type="button" variant="secondary" onclick={() => (showMedalModal = false)}>Cancel</Button>
			<Button type="submit" variant="primary">Award Medal</Button>
		</div>
	</form>
</Modal>

<style>
	/* The ribbon rack sits on a strip of dark uniform cloth, in both themes. */
	.uniform-strip {
		border: 1px solid rgb(255 255 255 / 0.1);
		background-color: #1b232c;
		background-image:
			repeating-linear-gradient(45deg, rgb(255 255 255 / 0.035) 0 2px, transparent 2px 5px),
			linear-gradient(180deg, rgb(255 255 255 / 0.06), transparent 45%, rgb(0 0 0 / 0.28));
	}

	/* CONFIDENTIAL stamp on the record card: red ink that reads in both themes. */
	.confidential {
		border: 2px double currentColor;
		padding: 0.125rem 0.5rem;
		font-family: var(--font-mono);
		font-size: 10px;
		font-weight: 700;
		letter-spacing: 0.2em;
		text-transform: uppercase;
		color: var(--color-hostile-fg);
		opacity: 0.8;
		transform: rotate(-6deg);
	}

	/* The citation's corner seal, in ink on paper. */
	.medal-seal {
		width: 2.4rem;
		height: 2.4rem;
		place-items: center;
		border: 2px double currentColor;
		border-radius: 9999px;
		color: var(--color-ink);
		font-size: 0.85rem;
		transform: rotate(-8deg);
	}
</style>
