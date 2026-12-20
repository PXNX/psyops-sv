<!-- Room details rail: purpose, people, recent activity and useful links.
     Shown beside a conversation on desktop and inside a sheet on phones. -->
<script lang="ts">
	import { onMount } from "svelte";
	import FluentInfo20Filled from "~icons/fluent/info-20-filled";
	import FluentPeopleCommunity20Filled from "~icons/fluent/people-community-20-filled";
	import FluentClock20Filled from "~icons/fluent/clock-20-filled";
	import FluentLink20Filled from "~icons/fluent/link-20-filled";
	import FluentPerson20Filled from "~icons/fluent/person-20-filled";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import UserLink from "#lib/component/UserLink.svelte";
	import { Badge } from "#lib/component/ui/index.js";
	import {
		clockTime,
		presenceOf,
		relativeTime,
		type ChatParticipant,
		type ChatRoomActivity,
		type ChatRoomLink
	} from "./chat";

	interface Props {
		topic?: string | null;
		participants?: ChatParticipant[];
		peopleCount?: number | null;
		peopleLabel?: string;
		selfName?: string | null;
		activity?: ChatRoomActivity | null;
		links?: ChatRoomLink[];
		class?: string;
	}

	let {
		topic = null,
		participants = [],
		peopleCount = null,
		peopleLabel = "members",
		selfName = null,
		activity = null,
		links = [],
		class: className = ""
	}: Props = $props();

	// Relative labels and presence dots wait for the client so server and
	// browser render the same markup on hydration.
	let now = $state<number | null>(null);
	onMount(() => {
		now = Date.now();
		const timer = setInterval(() => (now = Date.now()), 60_000);
		return () => clearInterval(timer);
	});

	const count = $derived(peopleCount ?? participants.length);

	const activityLabel = $derived.by(() => {
		if (!activity?.lastMessageAt) return "No traffic yet";
		if (now == null) return clockTime(activity.lastMessageAt);
		return relativeTime(activity.lastMessageAt, now);
	});

	function seenLabel(lastSeenAt: string | null | undefined) {
		if (!lastSeenAt || now == null) return null;
		return `Last seen ${relativeTime(lastSeenAt, now)}`;
	}

	function presenceClass(lastSeenAt: string | null | undefined) {
		if (!lastSeenAt || now == null) return null;
		return { fresh: "presence-fresh", recent: "presence-recent", stale: "presence-stale", none: null }[
			presenceOf(lastSeenAt, now)
		];
	}
</script>

<div class="flex flex-col gap-4 {className}">
	{#if topic || selfName}
		<section>
			<h2 class="section-title"><FluentInfo20Filled class="size-3.5" /> Brief</h2>
			{#if topic}
				<p class="mt-1.5 text-sm leading-relaxed text-fg-soft">{topic}</p>
			{/if}
			{#if selfName}
				<p class="mt-2 flex items-center gap-1.5 font-mono text-[11px] tracking-wide text-fg-muted uppercase">
					<FluentPerson20Filled class="size-3.5 shrink-0" />
					You are <span class="truncate text-fg-body normal-case">{selfName}</span>
				</p>
			{/if}
		</section>
	{/if}

	<section>
		<h2 class="section-title">
			<FluentPeopleCommunity20Filled class="size-3.5" />
			People
			{#if participants.length > 0}
				<span class="ml-auto font-mono text-[11px] font-normal tracking-normal text-fg-muted normal-case">
					{count}
					{peopleLabel}
				</span>
			{/if}
		</h2>
		{#if participants.length > 0}
			<ul class="panel-muted mt-2 divide-y divide-line/10 overflow-hidden">
				{#each participants as person (person.id)}
					{const presence = $derived(presenceClass(person.lastSeenAt))}
					{const seen = $derived(seenLabel(person.lastSeenAt))}
					<li class="flex items-center gap-2 px-2.5 py-2">
						<UserLink
							id={person.id}
							name={person.name}
							avatar={person.logo}
							party={{ abbreviation: person.partyAbbreviation, color: person.partyColor }}
							size="sm"
							class="min-w-0 flex-1"
						/>
						{#if person.role === "leader"}
							<Badge tone="amber" size="xs">Leader</Badge>
						{:else if person.role && person.role !== "member"}
							<Badge tone="neutral" size="xs">{person.role}</Badge>
						{/if}
						{#if person.isSelf}
							<Badge tone="blue" size="xs">You</Badge>
						{/if}
						{#if presence}
							<span class="presence {presence}" role="img" aria-label={seen ?? undefined}></span>
						{/if}
					</li>
				{/each}
			</ul>
			{#if count > participants.length}
				<p class="mt-1.5 text-[10px] text-fg-faint">Showing {participants.length} of {count}.</p>
			{/if}
		{:else}
			<p class="mt-2 text-sm text-fg-muted">No one has spoken here yet.</p>
		{/if}
	</section>

	{#if activity}
		<section>
			<h2 class="section-title"><FluentClock20Filled class="size-3.5" /> Activity</h2>
			<dl class="mt-2 grid grid-cols-2 gap-1.5">
				<div class="rail-stat col-span-2">
					<dt>Last message</dt>
					<dd class="text-fg-body">
						{activityLabel}
						{#if activity.lastSenderName}
							<span class="text-fg-muted"> · {activity.lastSenderName}</span>
						{/if}
					</dd>
				</div>
				<div class="rail-stat">
					<dt>Today</dt>
					<dd>{activity.messagesToday ?? 0}</dd>
				</div>
				<div class="rail-stat">
					<dt>Showing</dt>
					<dd>{activity.messagesLoaded ?? 0}</dd>
				</div>
			</dl>
			<p class="mt-1.5 text-[10px] leading-relaxed text-fg-faint">Counted from the messages loaded in this room.</p>
		</section>
	{/if}

	{#if links.length > 0}
		<section>
			<h2 class="section-title"><FluentLink20Filled class="size-3.5" /> Links</h2>
			<div class="mt-2 flex flex-col gap-1">
				{#each links as link (link.href)}
					<a href={link.href} class="rail-link press-spring group">
						<span class="min-w-0 flex-1 truncate">{link.label}</span>
						<FluentChevronRight20Filled
							class="size-3.5 shrink-0 text-fg-muted transition-transform duration-150 group-hover:translate-x-0.5"
						/>
					</a>
				{/each}
			</div>
		</section>
	{/if}
</div>

<style>
	@reference "../../../app.css";

	.rail-stat {
		@apply rounded-sm border border-line/10 bg-surface-2 px-2 py-1.5;
	}
	.rail-stat dt {
		@apply font-mono text-[10px] tracking-wide text-fg-muted uppercase;
	}
	.rail-stat dd {
		@apply mt-0.5 font-mono text-sm tabular-nums text-fg-soft;
	}

	.rail-link {
		@apply flex items-center gap-2 rounded-sm border border-line/10 bg-surface-2 px-2.5 py-2 text-sm text-fg-soft hover:border-primary/40 hover:bg-surface-4 hover:text-fg;
	}

	.presence {
		@apply size-2 shrink-0 rounded-full;
	}
	.presence-fresh {
		@apply bg-positive;
		box-shadow: 0 0 6px var(--color-positive);
	}
	.presence-recent {
		@apply bg-primary/70;
	}
	.presence-stale {
		@apply bg-fg-faint/50;
	}
</style>
