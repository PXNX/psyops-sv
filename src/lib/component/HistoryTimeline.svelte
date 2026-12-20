<!-- A dated timeline shared by state, bloc and party history pages.
     Renders a summary header (totals, span, per-kind breakdown, monthly
     activity strip), kind filters with search, and the grouped entries. -->
<script lang="ts">
	import type { Component } from "svelte";
	import type { HistoryEntry } from "#lib/server/services/military/history.js";
	import { Badge } from "#lib/component/ui/index.js";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import { dtgDate, dtgDayKey, dtgTime } from "#lib/utils/dtg.js";
	import FluentArrowUpRight20Regular from "~icons/fluent/arrow-up-right-20-regular";
	import FluentCalendar20Regular from "~icons/fluent/calendar-20-regular";
	import FluentDismiss20Regular from "~icons/fluent/dismiss-20-regular";
	import FluentFilter20Regular from "~icons/fluent/filter-20-regular";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import FluentHistory20Regular from "~icons/fluent/history-20-regular";
	import FluentMoney20Filled from "~icons/fluent/money-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentPerson20Filled from "~icons/fluent/person-20-filled";
	import FluentRename20Regular from "~icons/fluent/rename-20-regular";
	import FluentSearch20Regular from "~icons/fluent/search-20-regular";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";

	interface Props {
		entries: HistoryEntry[];
		/** Reference point for relative times. Passed from the load so SSR and hydration agree. */
		now?: number;
		/** What the history belongs to, e.g. "State" or "Party". */
		entityLabel?: string;
		/** Where the profile of that entity lives, e.g. "/state/12". */
		entityHref?: string;
		class?: string;
	}

	let { entries, now = Date.now(), entityLabel, entityHref, class: className = "" }: Props = $props();

	type Kind = HistoryEntry["kind"];
	const KIND_ORDER: Kind[] = ["founded", "leader", "member", "war", "bailout", "rename"];

	const KIND: Record<Kind, { label: string; icon: Component; dot: string }> = {
		founded: { label: "Founding", icon: FluentFlag20Filled, dot: "bg-positive" },
		leader: { label: "Leadership", icon: FluentPerson20Filled, dot: "bg-friendly" },
		member: { label: "Membership", icon: FluentPeople20Filled, dot: "bg-friendly" },
		war: { label: "Wars", icon: FluentShield20Filled, dot: "bg-hostile" },
		bailout: { label: "Bailouts", icon: FluentMoney20Filled, dot: "bg-primary" },
		rename: { label: "Renames", icon: FluentRename20Regular, dot: "bg-primary" }
	};

	// Tone comes from the entry (a won war is green, a lost one red, …).
	const TONE_NODE: Record<HistoryEntry["tone"], string> = {
		neutral: "bg-surface-8 text-fg-soft",
		blue: "bg-friendly/15 text-friendly-fg",
		green: "bg-positive/15 text-positive-fg",
		red: "bg-hostile/15 text-hostile-fg",
		amber: "bg-primary/15 text-primary-fg"
	};

	let activeKind = $state<Kind | "all">("all");
	let query = $state("");

	const counts = $derived.by(() => {
		const c: Record<Kind, number> = { founded: 0, leader: 0, member: 0, war: 0, bailout: 0, rename: 0 };
		for (const entry of entries) c[entry.kind]++;
		return c;
	});

	const presentKinds = $derived(KIND_ORDER.filter((kind) => counts[kind] > 0));

	const range = $derived.by(() => {
		if (entries.length === 0) return null;
		const times = entries.map((entry) => new Date(entry.at).getTime());
		return { oldest: new Date(Math.min(...times)), newest: new Date(Math.max(...times)) };
	});

	const spanDays = $derived(
		range ? Math.max(0, Math.round((range.newest.getTime() - range.oldest.getTime()) / 86_400_000)) : 0
	);

	const byDay = $derived(spanDays <= 45);

	const spanText = $derived.by(() => {
		if (!range) return "";
		const days = spanDays;
		if (days === 0) return "single day";
		if (days < 60) return `${days} ${days === 1 ? "day" : "days"}`;
		const months = Math.round(days / 30);
		if (months < 24) return `${months} months`;
		return `${(days / 365).toFixed(1)} years`;
	});

	// Bucket entries by month (or by year for very long spans) for the strip.
	const activity = $derived.by(() => {
		if (!range) return { buckets: [] as { key: string; label: string; count: number }[], unit: "month", max: 1 };
		const months =
			(range.newest.getUTCFullYear() - range.oldest.getUTCFullYear()) * 12 +
			(range.newest.getUTCMonth() - range.oldest.getUTCMonth()) +
			1;
		const byYear = months > 18;
		const buckets = new Map<string, { key: string; label: string; count: number }>();
		const cursor = new Date(Date.UTC(range.oldest.getUTCFullYear(), byYear ? 0 : range.oldest.getUTCMonth(), 1));
		const end = new Date(Date.UTC(range.newest.getUTCFullYear(), range.newest.getUTCMonth(), 1));
		while (cursor <= end) {
			const key = byYear ? String(cursor.getUTCFullYear()) : dtgDayKey(cursor).slice(0, 7);
			const label = byYear ? String(cursor.getUTCFullYear()) : dtgDate(cursor).slice(3);
			if (!buckets.has(key)) buckets.set(key, { key, label, count: 0 });
			if (byYear) cursor.setUTCFullYear(cursor.getUTCFullYear() + 1);
			else cursor.setUTCMonth(cursor.getUTCMonth() + 1);
		}
		for (const entry of entries) {
			const date = new Date(entry.at);
			const key = byYear ? String(date.getUTCFullYear()) : dtgDayKey(date).slice(0, 7);
			const bucket = buckets.get(key);
			if (bucket) bucket.count++;
		}
		const list = [...buckets.values()];
		return { buckets: list, unit: byYear ? "year" : "month", max: Math.max(1, ...list.map((b) => b.count)) };
	});

	const filtered = $derived.by(() => {
		const q = query.trim().toLowerCase();
		return entries
			.filter((entry) => {
				if (activeKind !== "all" && entry.kind !== activeKind) return false;
				if (!q) return true;
				return [entry.title, entry.detail ?? "", entry.person?.name ?? "", KIND[entry.kind].label].some((text) =>
					text.toLowerCase().includes(q)
				);
			})
			.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
	});

	interface Group {
		key: string;
		label: string;
		entries: HistoryEntry[];
	}

	function groupEntries(list: HistoryEntry[], perDay: boolean): Group[] {
		const groups = new Map<string, Group>();
		for (const entry of list) {
			const date = new Date(entry.at);
			const key = perDay ? dtgDayKey(date) : dtgDayKey(date).slice(0, 7);
			let group = groups.get(key);
			if (!group) {
				group = { key, label: perDay ? dtgDate(date) : dtgDate(date).slice(3), entries: [] };
				groups.set(key, group);
			}
			group.entries.push(entry);
		}
		return [...groups.values()];
	}

	const groups = $derived(groupEntries(filtered, byDay));

	function relativeTime(at: Date | string, nowMs: number): string {
		const minutes = Math.max(0, Math.round((nowMs - new Date(at).getTime()) / 60_000));
		if (minutes < 2) return "just now";
		if (minutes < 60) return `${minutes} min ago`;
		const hours = Math.round(minutes / 60);
		if (hours < 24) return `${hours}h ago`;
		const days = Math.round(hours / 24);
		if (days < 30) return `${days}d ago`;
		const months = Math.round(days / 30);
		if (months < 12) return `${months}mo ago`;
		return `${Math.round(months / 12)}y ago`;
	}

	function chipClass(active: boolean): string {
		const base =
			"press-spring tap-target inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors";
		return active
			? `${base} border-primary/50 bg-primary/15 text-primary-fg`
			: `${base} border-line/20 bg-surface-4 text-fg-muted hover:border-line/40 hover:text-fg`;
	}
</script>

<div class="space-y-4 {className}">
	<!-- Summary ------------------------------------------------------------ -->
	<section class="panel animate-soft-in overflow-hidden rounded-sm">
		<div class="relative p-4 sm:p-5">
			<div
				class="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/8 via-transparent to-positive/5"
			></div>
			<div class="relative flex flex-wrap items-start justify-between gap-4">
				<div class="flex items-center gap-3">
					<div
						class="grid size-11 shrink-0 place-items-center rounded-sm border border-line/15 bg-surface-2 text-primary"
					>
						<FluentHistory20Regular class="size-6" />
					</div>
					<div class="min-w-0">
						<p class="section-title">Activity record</p>
						<p class="mt-0.5 flex items-baseline gap-1.5">
							<span class="font-mono text-2xl font-bold leading-none tabular-nums text-heading">{entries.length}</span>
							<span class="text-sm text-fg-muted">{entries.length === 1 ? "entry" : "entries"}</span>
						</p>
						{#if entityLabel}
							<p class="mt-1 text-xs text-fg-muted">{entityLabel} history</p>
						{/if}
					</div>
				</div>
				{#if entityHref && entityLabel}
					<a
						href={entityHref}
						class="press-spring group inline-flex items-center gap-1.5 rounded-sm border border-line/20 bg-surface-2 px-2.5 py-1.5 text-xs font-medium text-fg-soft transition-colors hover:border-primary/50 hover:text-primary-fg"
					>
						View {entityLabel.toLowerCase()} profile
						<FluentArrowUpRight20Regular
							class="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
						/>
					</a>
				{/if}
			</div>

			{#if range}
				<div
					class="relative mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] tracking-wide text-fg-muted uppercase"
				>
					<FluentCalendar20Regular class="size-3.5 text-fg-faint" />
					<span>{dtgDate(range.oldest)}</span>
					<span class="text-fg-faint">→</span>
					<span>{dtgDate(range.newest)}</span>
					<span class="text-fg-faint">·</span>
					<span class="normal-case">{spanText}</span>
				</div>

				<div class="relative mt-4">
					<div class="flex h-2 overflow-hidden rounded-full bg-surface-6">
						{#each presentKinds as kind (kind)}
							<div class={KIND[kind].dot} style="width:{(counts[kind] / entries.length) * 100}%"></div>
						{/each}
					</div>
					<ul class="mt-2 flex flex-wrap gap-x-4 gap-y-1">
						{#each presentKinds as kind (kind)}
							<li class="flex items-center gap-1.5 text-[11px] text-fg-muted">
								<span class="size-1.5 rounded-full {KIND[kind].dot}"></span>
								<span>{KIND[kind].label}</span>
								<span class="font-mono tabular-nums text-fg-faint">{counts[kind]}</span>
							</li>
						{/each}
					</ul>
				</div>

				<div class="relative mt-4">
					<div class="mb-1 flex items-center justify-between text-[10px] tracking-[0.16em] text-fg-faint uppercase">
						<span>Entries per {activity.unit}</span>
						<span>{activity.buckets[0]?.label} – {activity.buckets[activity.buckets.length - 1]?.label}</span>
					</div>
					<div class="flex h-12 items-end gap-1" role="img" aria-label="Entries per {activity.unit}">
						{#each activity.buckets as bucket (bucket.key)}
							<div class="group flex h-full flex-1 items-end" title="{bucket.label}: {bucket.count}">
								<div
									class="w-full rounded-xs transition-colors {bucket.count
										? 'bg-primary/70 group-hover:bg-primary'
										: 'bg-surface-7'}"
									style="height:{Math.max(bucket.count ? 10 : 4, (bucket.count / activity.max) * 100)}%"
								></div>
							</div>
						{/each}
					</div>
				</div>
			{/if}
		</div>
	</section>

	{#if entries.length === 0}
		<EmptyState
			icon={FluentHistory20Regular}
			title="No history yet"
			subtitle="Events will appear here as they happen."
		/>
	{:else}
		<!-- Filters --------------------------------------------------------- -->
		<div class="panel-muted rounded-sm p-3">
			<div class="flex flex-col gap-2 sm:flex-row sm:items-center">
				<div
					class="flex min-w-0 flex-1 items-center gap-2 rounded-sm border border-line/20 bg-surface-1 px-2.5 py-2 text-sm focus-within:border-primary/50"
				>
					<FluentSearch20Regular class="size-4 shrink-0 text-fg-muted" />
					<input
						bind:value={query}
						type="search"
						placeholder="Search the record…"
						aria-label="Search history entries"
						class="w-full bg-transparent text-sm text-fg outline-none placeholder:text-fg-faint"
						onkeydown={(event) => {
							if (event.key === "Escape") query = "";
						}}
					/>
					{#if query}
						<button
							type="button"
							class="text-fg-muted hover:text-fg"
							onclick={() => (query = "")}
							aria-label="Clear search"
						>
							<FluentDismiss20Regular class="size-4" />
						</button>
					{/if}
				</div>
				<span class="font-mono text-[11px] tabular-nums text-fg-muted sm:text-right">
					{filtered.length} / {entries.length}
				</span>
			</div>
			<div class="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Filter by entry kind">
				<button
					type="button"
					class={chipClass(activeKind === "all")}
					aria-pressed={activeKind === "all"}
					onclick={() => (activeKind = "all")}
				>
					All
					<span class="font-mono text-[10px] tabular-nums opacity-70">{entries.length}</span>
				</button>
				{#each presentKinds as kind (kind)}
					{const Icon = $derived(KIND[kind].icon)}
					<button
						type="button"
						class={chipClass(activeKind === kind)}
						aria-pressed={activeKind === kind}
						onclick={() => (activeKind = activeKind === kind ? "all" : kind)}
					>
						<Icon class="size-3.5" />
						{KIND[kind].label}
						<span class="font-mono text-[10px] tabular-nums opacity-70">{counts[kind]}</span>
					</button>
				{/each}
			</div>
		</div>

		<!-- Timeline -------------------------------------------------------- -->
		{#if filtered.length === 0}
			<div class="panel animate-soft-in rounded-sm p-8 text-center">
				<FluentFilter20Regular class="mx-auto mb-3 size-10 text-fg-faint opacity-60" />
				<p class="text-sm text-fg-soft">Nothing matches these filters.</p>
				<p class="mt-1 text-xs text-fg-muted">
					{query.trim() ? `No entry contains “${query.trim()}”.` : "Try another kind of entry."}
				</p>
				<button
					type="button"
					class="press-spring mt-3 inline-flex items-center gap-1.5 rounded-sm border border-line/20 bg-surface-2 px-2.5 py-1.5 text-xs font-medium text-fg-soft transition-colors hover:border-primary/50 hover:text-primary-fg"
					onclick={() => {
						activeKind = "all";
						query = "";
					}}
				>
					Clear filters
				</button>
			</div>
		{:else}
			<div class="panel rounded-sm p-3 sm:p-4">
				{#each groups as group, gi (group.key)}
					<section class="relative {gi > 0 ? 'mt-4' : ''}">
						<h3 class="sticky top-0 z-10 -mx-1 flex items-center gap-2 bg-surface-4/90 px-1 py-2 backdrop-blur-sm">
							<span class="font-mono text-[11px] tracking-[0.16em] text-fg-muted uppercase">{group.label}</span>
							<span class="h-px flex-1 bg-line/20"></span>
							<span class="font-mono text-[10px] tabular-nums text-fg-faint">{group.entries.length}</span>
						</h3>
						<ol
							class="relative space-y-3 {group.entries.length > 1
								? 'before:absolute before:top-4 before:bottom-4 before:left-4 before:w-px before:bg-line/20'
								: ''}"
						>
							{#each group.entries as entry, i (entry.id)}
								{const Icon = $derived(KIND[entry.kind].icon)}
								<li class="animate-rise-in relative pl-10 sm:pl-12" style="--rise-delay: {Math.min(i, 10) * 35}ms">
									<span
										class="absolute top-1 left-0 z-[1] grid size-8 place-items-center rounded-full ring-4 ring-surface-4 {TONE_NODE[
											entry.tone
										]}"
									>
										<Icon class="size-4" />
									</span>
									<div class="soft-lift rounded-sm border border-line/15 bg-surface-1 p-3 sm:p-4">
										<div class="flex flex-wrap items-center gap-x-2 gap-y-1">
											<time class="font-mono text-[11px] text-fg-faint" datetime={new Date(entry.at).toISOString()}>
												{dtgDate(entry.at)} · {dtgTime(entry.at)}
											</time>
											<span class="text-[11px] text-fg-muted">{relativeTime(entry.at, now)}</span>
											<span class="ml-auto">
												<Badge tone={entry.tone} size="xs">{KIND[entry.kind].label}</Badge>
											</span>
										</div>
										<div class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
											{#if entry.person}
												<UserLink id={entry.person.id} name={entry.person.name} size="xs" plain />
											{/if}
											<span class="font-medium text-heading">{entry.title}</span>
										</div>
										{#if entry.detail}
											<p class="mt-1 text-xs text-fg-muted">{entry.detail}</p>
										{/if}
									</div>
								</li>
							{/each}
						</ol>
					</section>
				{/each}
			</div>
		{/if}
	{/if}
</div>
