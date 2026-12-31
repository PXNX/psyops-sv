<!-- src/routes/(authenticated)/chat/+page.svelte -->
<script lang="ts">
	import { onMount, type Snippet } from "svelte";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentPerson20Filled from "~icons/fluent/person-20-filled";
	import FluentChat20Filled from "~icons/fluent/chat-20-filled";
	import FluentEarth20Filled from "~icons/fluent/earth-20-filled";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import PartyTag from "#lib/component/PartyTag.svelte";
	import Logo from "#lib/component/Logo.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { Badge, Button } from "#lib/component/ui/index.js";
	import { settings } from "#lib/settings.svelte.js";
	import PresenceStack from "#lib/component/live/PresenceStack.svelte";
	import { liveTopic } from "#lib/config/game/live.config.js";
	import { onLive, presenceAt, refreshSoon } from "#lib/live.svelte.js";
	import { listTime, readSeen } from "#lib/component/chat/chat.js";

	const { data } = $props();

	// Unread = the newest message is someone else's and newer than when this
	// browser last had the conversation open.
	let seen = $state<Record<string, string> | null>(null);
	const isUnread = (key: string, last: { sentAt: string; isFromCurrentUser: boolean } | null | undefined) =>
		!!seen && !!last && !last.isFromCurrentUser && (!seen[key] || seen[key] < last.sentAt);

	onMount(() => {
		seen = readSeen();
	});

	// The jack that just carried a message flashes until the list has caught up.
	let ringing = $state<string | null>(null);
	onLive(
		() => [
			liveTopic.globalChat,
			data.partyChat && liveTopic.partyChat(data.partyChat.partyId),
			liveTopic.user(data.account.id)
		],
		(event) => {
			if (!event.kind.startsWith("chat.")) return;
			if (event.kind === "chat.message") {
				ringing =
					event.topic === liveTopic.globalChat
						? "/chat/global"
						: event.topic.startsWith("chat:")
							? "/chat/party"
							: `/chat/user/${event.data.with}`;
				setTimeout(() => (ringing = null), 1_600);
			}
			refreshSoon("app:chat");
		}
	);
	const online = presenceAt(() => liveTopic.online);
	const onlineIds = $derived(new Set(online.people.map((person) => person.id)));
</script>

{#snippet row(opts: {
	line: number;
	href: string;
	name: string;
	unread: boolean;
	time: string | null;
	muted?: boolean;
	avatar: Snippet;
	title: Snippet;
	preview: Snippet;
})}
	<a
		href={opts.href}
		class={[
			"group flex items-center gap-3 px-3 py-2.5 transition-colors duration-150 hover:bg-fg/5 focus-visible:bg-fg/[0.07] focus-visible:outline-none active:bg-fg/10 [-webkit-tap-highlight-color:transparent]",
			{ "opacity-60": opts.muted }
		]}
		aria-label={opts.unread ? `Unread: ${opts.name}` : opts.name}
	>
		<!-- Signal lamp: lit while the line carries unread traffic -->
		<span class="lamp" class:lamp-on={opts.unread} class:lamp-ring={ringing === opts.href} aria-hidden="true"></span>
		{#if opts.unread}<span class="sr-only">Unread</span>{/if}
		<span class="jack">{String(opts.line).padStart(2, "0")}</span>
		{@render opts.avatar()}
		<div class="min-w-0 flex-1">
			<div class="flex items-baseline gap-2">
				<div class="flex min-w-0 flex-1 items-center gap-1.5 text-[15px] font-semibold text-fg">
					{@render opts.title()}
				</div>
				{#if opts.time}
					<span class="shrink-0 font-mono text-[11px] tabular-nums {opts.unread ? 'text-primary-fg' : 'text-fg-muted'}">
						{opts.time}
					</span>
				{/if}
			</div>
			<div class="mt-0.5 flex items-center gap-2">
				<p class="min-w-0 flex-1 truncate text-sm {opts.unread ? 'text-fg-body' : 'text-fg-muted'}">
					{@render opts.preview()}
				</p>
			</div>
		</div>
	</a>
{/snippet}

<PageContainer maxWidth="3xl">
	<PageHeader title="Radio Room" subtitle="Switchboard and direct lines" icon={FluentChat20Filled} />

	<section class="space-y-2 animate-rise-in">
		<div class="flex items-baseline gap-2 px-1">
			<h2 class="section-title">Switchboard</h2>
			<span class="ml-auto font-mono text-[9px] uppercase tracking-[0.16em] text-fg-faint">Board A · local</span>
		</div>
		<div class="panel overflow-hidden rounded-sm">
			<div class="board-head">
				<span>Ln</span>
				<span>Channel</span>
				<span class="ml-auto">Traffic</span>
			</div>
			<div class="divide-y divide-line/10 rise-stagger">
				<!-- Global -->
				{#snippet globalAvatar()}
					<div
						class="flex size-11 shrink-0 items-center justify-center rounded-sm border border-[var(--color-primary-hi)]/35 bg-[var(--color-primary-hi)]/12 text-primary-fg"
					>
						<FluentEarth20Filled class="size-5" />
					</div>
				{/snippet}
				{#snippet globalTitle()}
					<span class="truncate">#global</span>
					<span class="font-mono text-[10px] font-medium tracking-wider text-fg-muted uppercase">EN</span>
				{/snippet}
				{#snippet globalPreview()}
					{#if data.globalChat.lastMessage}
						{const last = $derived(data.globalChat.lastMessage)}
						<span class="font-medium text-fg-soft">
							{last.isFromCurrentUser
								? "You"
								: last.senderName}{#if !last.isFromCurrentUser && last.senderPartyAbbreviation}
								<PartyTag
									abbreviation={last.senderPartyAbbreviation}
									color={last.senderPartyColor}
								/>{/if}{#if last.senderPersona}<span
									class="ml-1 rounded-sm border border-line/20 bg-surface-3 px-1 text-[9px] tracking-wide text-fg-faint uppercase"
									>bot</span
								>{/if}:
						</span>
						{last.content}
					{:else}
						No traffic yet
					{/if}
				{/snippet}
				{@render row({
					line: 1,
					href: "/chat/global",
					name: "Global channel",
					unread: isUnread("global", data.globalChat.lastMessage),
					time: data.globalChat.lastMessage ? listTime(data.globalChat.lastMessage.sentAt) : null,
					avatar: globalAvatar,
					title: globalTitle,
					preview: globalPreview
				})}

				<!-- Party -->
				{#if data.partyChat}
					{const party = $derived(data.partyChat)}
					{#snippet partyAvatar()}
						<Logo
							src={party.logo}
							alt=""
							class="size-11 shrink-0 rounded-sm border border-line/15"
							placeholderIcon={FluentPeople20Filled}
						/>
					{/snippet}
					{#snippet partyTitle()}
						<span class="truncate">#{party.name}</span>
						<Badge tone="green" size="xs" class="shrink-0">Party</Badge>
					{/snippet}
					{#snippet partyPreview()}
						{#if party.lastMessage}
							<span class="font-medium text-fg-soft">
								{party.lastMessage.isFromCurrentUser ? "You" : party.lastMessage.senderName}:
							</span>
							{party.lastMessage.content}
						{:else}
							No traffic yet
						{/if}
					{/snippet}
					{@render row({
						line: 2,
						href: "/chat/party",
						name: `${party.name} channel`,
						unread: isUnread(`party:${party.partyId}`, party.lastMessage),
						time: party.lastMessage ? listTime(party.lastMessage.sentAt) : null,
						avatar: partyAvatar,
						title: partyTitle,
						preview: partyPreview
					})}
				{:else}
					<a
						href="/party"
						class="group flex items-center gap-3 px-3 py-2.5 transition-colors duration-150 hover:bg-fg/5 focus-visible:bg-fg/[0.07] focus-visible:outline-none active:bg-fg/10 [-webkit-tap-highlight-color:transparent]"
					>
						<span class="lamp" aria-hidden="true"></span>
						<span class="jack">02</span>
						<div
							class="flex size-11 shrink-0 items-center justify-center rounded-sm border border-[var(--color-primary-hi)]/35 bg-[var(--color-primary-hi)]/12 text-primary-fg"
						>
							<FluentPeople20Filled class="size-5" />
						</div>
						<div class="min-w-0 flex-1">
							<div class="text-[15px] font-semibold text-fg">Party channel</div>
							<p class="mt-0.5 text-sm text-fg-muted">Join a party to open its private channel</p>
						</div>
						<FluentChevronRight20Filled
							class="size-4 shrink-0 text-fg-muted transition-transform duration-150 group-hover:translate-x-0.5"
						/>
					</a>
				{/if}
			</div>
		</div>
	</section>

	<section class="space-y-2 animate-rise-in" style:--rise-delay="60ms">
		<div class="flex items-baseline gap-2 px-1">
			<h2 class="section-title">Direct lines</h2>
			<span class="ml-auto font-mono text-[9px] uppercase tracking-[0.16em] text-fg-faint">Board B · trunk</span>
		</div>
		{#if data.directChats.length === 0}
			<EmptyState
				icon={FluentPerson20Filled}
				title="No direct messages yet"
				subtitle="Open a player's profile to start a conversation."
			>
				{#snippet actions()}
					<Button variant="secondary" href="/chat/global">Say hello in #global</Button>
				{/snippet}
			</EmptyState>
		{:else}
			<div class="panel overflow-hidden rounded-sm">
				<div class="board-head">
					<span>Ln</span>
					<span>Correspondent</span>
					<span class="ml-auto">Traffic</span>
				</div>
				<div class="divide-y divide-line/10 rise-stagger">
					{#each data.directChats as chat, i (chat.otherUserId)}
						{#snippet avatar()}
							<Logo
								src={settings.loadImages ? chat.otherUserLogo : null}
								alt=""
								class="size-11 shrink-0 rounded-full border border-line/15"
								placeholderIcon={FluentPerson20Filled}
								placeholderGradient="from-surface-11 to-surface-5"
							/>
						{/snippet}
						{#snippet title()}
							<span class="truncate">{chat.otherUserName}</span>
							{#if onlineIds.has(chat.otherUserId)}
								<span class="size-2 shrink-0 rounded-full bg-positive" title="Online now"></span>
								<span class="sr-only">Online now</span>
							{/if}
							{#if chat.otherUserPartyAbbreviation}
								<PartyTag abbreviation={chat.otherUserPartyAbbreviation} color={chat.otherUserPartyColor} />
							{/if}
							{#if chat.isBlocked}
								<Badge tone="red" size="xs" class="shrink-0">Blocked</Badge>
							{/if}
						{/snippet}
						{#snippet preview()}
							{#if chat.lastMessage.isFromCurrentUser}<span class="font-medium text-fg-soft">You:</span>{/if}
							{chat.lastMessage.content}
						{/snippet}
						{@render row({
							line: i + 1,
							href: `/chat/user/${chat.otherUserId}`,
							name: chat.otherUserName,
							unread: !chat.isBlocked && isUnread(`user:${chat.otherUserId}`, chat.lastMessage),
							time: listTime(chat.lastMessage.sentAt),
							muted: chat.isBlocked,
							avatar,
							title,
							preview
						})}
					{/each}
				</div>
			</div>
		{/if}
	</section>
</PageContainer>

<style>
	/* Switchboard lamps: unlit for quiet lines, lit for unread traffic. */
	.lamp {
		display: inline-block;
		width: 0.5rem;
		height: 0.5rem;
		flex: none;
		border-radius: 999px;
		border: 1px solid color-mix(in oklab, var(--color-fg-muted) 45%, transparent);
		background: transparent;
	}
	.lamp-on {
		background: var(--color-primary);
		border-color: var(--color-primary);
		box-shadow: 0 0 7px color-mix(in oklab, var(--color-primary) 70%, transparent);
	}

	@media (prefers-reduced-motion: no-preference) {
		.lamp-ring {
			animation: lamp-ring 400ms ease-out 4;
		}
	}
	@keyframes lamp-ring {
		from {
			background: var(--color-primary);
			box-shadow: 0 0 0 0 color-mix(in oklab, var(--color-primary) 60%, transparent);
		}
		to {
			box-shadow: 0 0 0 10px transparent;
		}
	}

	/* Line labels in a jack field, and the board's running head. */
	.jack {
		display: inline-grid;
		min-width: 1.4rem;
		place-items: center;
		border: 1px solid color-mix(in oklab, var(--color-line) 20%, transparent);
		padding: 0 0.15rem;
		font-family: var(--font-mono);
		font-size: 9px;
		line-height: 1.4;
		font-variant-numeric: tabular-nums;
		color: var(--color-fg-muted);
	}
	.board-head {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		border-bottom: 1px solid color-mix(in oklab, var(--color-line) 10%, transparent);
		background: color-mix(in oklab, var(--color-surface-2) 70%, transparent);
		padding: 0.3rem 0.75rem;
		font-family: var(--font-mono);
		font-size: 8px;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: var(--color-fg-faint);
	}
</style>
