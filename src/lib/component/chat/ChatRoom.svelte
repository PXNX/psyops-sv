<!-- A full-height conversation: floating header, message list and composer.
     Used by the global, party and direct chat pages, which only supply the
     header, the messages and which form action sends. -->
<script lang="ts">
	import type { Component, Snippet } from "svelte";
	import { onMount, tick, untrack } from "svelte";
	import { SvelteSet } from "svelte/reactivity";
	import { cubicOut } from "svelte/easing";
	import { enhance } from "$app/forms";
	import { invalidate } from "$app/navigation";
	import FluentArrowLeft20Filled from "~icons/fluent/arrow-left-20-filled";
	import FluentArrowDown20Filled from "~icons/fluent/arrow-down-20-filled";
	import FluentCopy20Filled from "~icons/fluent/copy-20-filled";
	import FluentDelete20Filled from "~icons/fluent/delete-20-filled";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import FluentPersonProhibited20Filled from "~icons/fluent/person-prohibited-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentPeopleCommunity20Filled from "~icons/fluent/people-community-20-filled";
	import FluentClock20Filled from "~icons/fluent/clock-20-filled";
	import FluentPerson20Filled from "~icons/fluent/person-20-filled";
	import FluentBot20Regular from "~icons/fluent/bot-20-regular";
	import FluentWarning20Filled from "~icons/fluent/warning-20-filled";
	import BottomSheet from "#lib/component/BottomSheet.svelte";
	import Modal from "#lib/component/Modal.svelte";
	import ReportMessageModal from "#lib/component/ReportMessageModal.svelte";
	import BlockUserModal from "#lib/component/BlockUserModal.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import LinkPreview from "#lib/component/LinkPreview.svelte";
	import ChatRoomRail from "./ChatRoomRail.svelte";
	import CommandMessage from "./CommandMessage.svelte";
	import PresenceStack from "#lib/component/live/PresenceStack.svelte";
	import ReactionBar from "#lib/component/live/ReactionBar.svelte";
	import TypingLine from "#lib/component/live/TypingLine.svelte";
	import { liveTopic } from "#lib/config/game/live.config.js";
	import { CHAT_COMMANDS, readCommandMessage, REACTIONS, TYPING_EVERY_MS } from "#lib/config/game/social.config.js";
	import { presenceAt, refreshOnLive } from "#lib/live.svelte.js";
	import { Button, IconButton, Badge, ActionListItem } from "#lib/component/ui/index.js";
	import { settings } from "#lib/settings.svelte.js";
	import { toast, toastResult } from "#lib/ui/toast.svelte.js";
	import { confirmAction } from "#lib/ui/confirm.svelte.js";
	import { vanish } from "#lib/utils/motion.js";
	import {
		type ChatMessage,
		type ChatParticipant,
		type ChatRoomActivity,
		type ChatRoomLink,
		clockTime,
		dayKey,
		dayLabel,
		fullTime,
		isEmojiOnly,
		isImageUrl,
		linkify,
		markSeen,
		relativeTime
	} from "./chat";

	interface Props {
		/** Stable id of the conversation, for unread tracking ("global", "party:3", "user:abc"). */
		conversation: string;
		messages: ChatMessage[];
		currentUserId: string;
		/** Form action that sends: "?/send" or "?/postMessage". */
		sendAction: string;
		/** Group channels show who wrote each run of messages; a direct chat does not. */
		showSenders?: boolean;
		canModerate?: boolean;
		/** Offer "Block" in the message sheet (group channels; direct chats block from the header). */
		allowBlock?: boolean;
		placeholder?: string;
		emptyIcon: Component;
		emptyText?: string;
		/** One-line purpose shown under the room name. */
		topic?: string | null;
		/** People for the details rail; defaults to everyone who spoke. */
		participants?: ChatParticipant[];
		/** Total people in the room, when the page knows more than the rail lists. */
		peopleCount?: number | null;
		peopleLabel?: string;
		/** The current player's handle, shown as "You are …". */
		selfName?: string | null;
		/** Useful places to go from this room. */
		links?: ChatRoomLink[];
		/** Title area of the header (avatar + name). */
		header: Snippet;
		headerActions?: Snippet;
		/** Replaces the composer, e.g. when the conversation is blocked. */
		locked?: Snippet;
		/** Set the channel like a signal log instead of chat bubbles (the global wire). */
		log?: boolean;
	}

	let {
		conversation,
		messages,
		currentUserId,
		sendAction,
		showSenders = true,
		canModerate = false,
		allowBlock = false,
		placeholder = "Message",
		emptyIcon: EmptyIcon,
		emptyText = "No messages yet",
		topic = null,
		participants,
		peopleCount = null,
		peopleLabel = "members",
		selfName = null,
		links = [],
		header,
		headerActions,
		locked,
		log = false
	}: Props = $props();

	const MAX_LENGTH = 500;
	const GROUP_GAP_MS = 5 * 60_000;

	// The station plate above the channel: its call sign and how it runs.
	const station = $derived.by(() => {
		const [kind, id] = conversation.split(":");
		if (kind === "party") return { call: `PTY-${String(id ?? "0").padStart(3, "0")}`, status: "Members only" };
		if (kind === "user") return { call: "DIRECT LINE", status: "Private line" };
		return { call: "GLOBAL", status: "Open channel" };
	});

	// ---- Sending, with the message shown straight away -------------------------
	type Pending = ChatMessage & { key: string; realId: number | null };

	let draft = $state("");
	let sending = $state(false);
	let pending = $state<Pending[]>([]);
	let seq = 0;
	let textarea = $state<HTMLTextAreaElement>();

	/** Real ids that took over a pending message's row key, so the bubble stays put when it's confirmed. */
	const aliases = new Map<number, string>();
	/** Messages being deleted: hidden at once, restored if the delete fails. */
	const hidden = new SvelteSet<number>();

	const canSend = $derived(draft.trim().length > 0 && draft.length <= MAX_LENGTH);
	const draftWords = $derived(draft.trim() ? draft.trim().split(/\s+/).length : 0);

	// ---- Room identity, people and activity --------------------------------------
	let sendError = $state<string | null>(null);
	let railOpen = $state(false);

	// Relative labels ("5m ago") only after mount, so server and browser agree.
	let now = $state<number | null>(null);
	onMount(() => {
		now = Date.now();
		const timer = setInterval(() => (now = Date.now()), 30_000);
		return () => clearInterval(timer);
	});

	const lastMessage = $derived(messages.at(-1) ?? null);

	const activity = $derived.by((): ChatRoomActivity => {
		const today = dayKey(new Date().toISOString());
		return {
			lastMessageAt: lastMessage?.sentAt ?? null,
			lastSenderName: lastMessage ? (lastMessage.isFromCurrentUser ? "You" : lastMessage.senderName) : null,
			messagesToday: messages.filter((m) => dayKey(m.sentAt) === today).length,
			messagesLoaded: messages.length
		};
	});

	// Senders in the loaded window, newest first: the rail's default roster.
	const derivedParticipants = $derived.by(() => {
		const seen = new Map<string, ChatParticipant>();
		for (const m of messages) {
			if (seen.has(m.senderId)) continue;
			seen.set(m.senderId, {
				id: m.senderId,
				name: m.senderName,
				logo: m.senderLogo,
				partyAbbreviation: m.senderPartyAbbreviation,
				partyColor: m.senderPartyColor,
				isSelf: m.senderId === currentUserId
			});
		}
		return [...seen.values()].reverse();
	});
	const roster = $derived(participants ?? derivedParticipants);
	const rosterCount = $derived(peopleCount ?? roster.length);
	const hasRail = $derived(!!topic || !!selfName || roster.length > 0 || links.length > 0);

	const activityLabel = $derived.by(() => {
		if (!lastMessage) return null;
		if (now == null) return `Last message ${clockTime(lastMessage.sentAt)}`;
		const age = now - new Date(lastMessage.sentAt).getTime();
		if (age < 2 * 60_000) return "Active now";
		if (age < 15 * 60_000) return `Active ${relativeTime(lastMessage.sentAt, now)}`;
		return `Last message ${relativeTime(lastMessage.sentAt, now)}`;
	});

	/** Clock time on the server; relative for the last few hours once hydrated. */
	function stamp(iso: string) {
		if (now == null) return clockTime(iso);
		return now - new Date(iso).getTime() < 6 * 3_600_000 ? relativeTime(iso, now) : clockTime(iso);
	}

	/** UTC transmission stamp for the signal log: "14:32:07Z". */
	function utcStamp(iso: string) {
		return `${new Date(iso).toISOString().slice(11, 19)}Z`;
	}

	function onKeydown(e: KeyboardEvent & { currentTarget: HTMLTextAreaElement }) {
		if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
			e.preventDefault();
			e.currentTarget.form?.requestSubmit();
		}
	}

	// ---- Rows: day separators, sender headers and bubbles in one flat keyed list
	type Row =
		| { kind: "day"; key: string; label: string }
		| { kind: "sender"; key: string; msg: ChatMessage }
		| {
				kind: "msg";
				key: string;
				msg: ChatMessage;
				mine: boolean;
				first: boolean;
				last: boolean;
				optimistic: boolean;
		  };

	const timeline = $derived.by(() => {
		const real = messages.filter((m) => !hidden.has(m.id));

		// A pending message is replaced by its stored copy once that arrives,
		// matched by id (from the action) or, if the live update won the race,
		// by content.
		const claimed = new Set<number>();
		const shown: Pending[] = [];
		for (const p of pending) {
			const match =
				real.find((m) => p.realId != null && m.id === p.realId) ??
				real.find(
					(m) =>
						m.isFromCurrentUser &&
						!claimed.has(m.id) &&
						!aliases.has(m.id) &&
						m.content === p.content &&
						new Date(m.sentAt).getTime() >= new Date(p.sentAt).getTime() - 15_000
				);
			if (match) {
				claimed.add(match.id);
				aliases.set(match.id, p.key);
			} else {
				shown.push(p);
			}
		}

		const all: (ChatMessage & { key: string; optimistic: boolean })[] = [
			...real.map((m) => ({ ...m, key: aliases.get(m.id) ?? `m${m.id}`, optimistic: false })),
			...shown.map((p) => ({ ...p, optimistic: true }))
		];

		const rows: Row[] = [];
		let prev: (typeof all)[number] | null = null;
		all.forEach((msg, i) => {
			const day = dayKey(msg.sentAt);
			const newDay = !prev || dayKey(prev.sentAt) !== day;
			const sameRun = (a: typeof msg | undefined | null, b: typeof msg) =>
				!!a &&
				a.senderId === b.senderId &&
				dayKey(a.sentAt) === dayKey(b.sentAt) &&
				Math.abs(new Date(b.sentAt).getTime() - new Date(a.sentAt).getTime()) < GROUP_GAP_MS;

			if (newDay) rows.push({ kind: "day", key: `d${day}`, label: dayLabel(msg.sentAt) });
			const first = !sameRun(prev, msg);
			const last = !sameRun(all[i + 1], msg) || dayKey(all[i + 1].sentAt) !== day;
			if (first && showSenders && !msg.isFromCurrentUser && !log)
				rows.push({ kind: "sender", key: `s${msg.key}`, msg });
			rows.push({
				kind: "msg",
				key: msg.key,
				msg,
				mine: msg.isFromCurrentUser,
				first,
				last,
				optimistic: msg.optimistic
			});
			prev = msg;
		});
		return { rows, count: all.length, latest: all.at(-1) ?? null };
	});

	// ---- Scrolling: open at the newest message and stay pinned while at the bottom
	let scroller = $state<HTMLDivElement>();
	let list = $state<HTMLDivElement>();
	let atBottom = $state(true);
	let unseen = $state(0);
	let ready = $state(false);

	function scrollToBottom(smooth = false) {
		scroller?.scrollTo({ top: scroller.scrollHeight, behavior: smooth ? "smooth" : "auto" });
	}

	function onScroll() {
		if (!scroller) return;
		atBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 80;
		if (atBottom) unseen = 0;
	}

	onMount(() => {
		scrollToBottom();
		// Images and arriving bubbles grow the list; keep the newest message in view.
		const ro = new ResizeObserver(() => {
			if (atBottom) scrollToBottom();
		});
		if (list) ro.observe(list);
		requestAnimationFrame(() => (ready = true));
		return () => ro.disconnect();
	});

	let lastCount = 0;
	let lastLatestKey: string | null = null;
	$effect(() => {
		const { count, latest } = timeline;
		if (ready && latest && latest.key !== lastLatestKey && count > lastCount) {
			if (latest.isFromCurrentUser || atBottom) tick().then(() => scrollToBottom(true));
			else unseen = untrack(() => unseen) + count - lastCount;
		}
		lastCount = count;
		lastLatestKey = latest?.key ?? null;
	});

	// Everything on screen counts as read.
	$effect(() => {
		const latest = messages.at(-1);
		markSeen(conversation, latest?.sentAt ?? new Date(0).toISOString());
	});

	// ---- Live updates ------------------------------------------------------------
	// A direct line is heard on the reader's own topic, a channel on its own.
	const partnerId = $derived(conversation.startsWith("user:") ? conversation.slice(5) : null);
	const topicOf = $derived.by(() => {
		if (partnerId) return liveTopic.user(currentUserId);
		if (conversation.startsWith("party:")) return liveTopic.partyChat(Number(conversation.slice(6)));
		return liveTopic.globalChat;
	});

	refreshOnLive(() => topicOf, {
		dependency: "app:chat",
		self: currentUserId,
		when: (event) => event.kind.startsWith("chat.") && (!partnerId || event.data.with === partnerId)
	});

	const online = presenceAt(() => (partnerId ? liveTopic.online : null));
	const partnerOnline = $derived(online.people.some((person) => person.id === partnerId));

	let typingSentAt = 0;
	function onDraft() {
		sendError = null;
		const at = Date.now();
		if (!draft.trim() || draft.startsWith("/") || at - typingSentAt < TYPING_EVERY_MS) return;
		typingSentAt = at;
		void fetch("/api/live/signal", {
			method: "POST",
			headers: { "content-type": "application/json" },
			body: JSON.stringify({ kind: "typing", topic: partnerId ? liveTopic.user(partnerId) : topicOf })
		}).catch(() => {});
	}

	// ---- Commands: offered once a message starts with a slash ---------------------
	const commandHints = $derived(
		draft.startsWith("/")
			? CHAT_COMMANDS.filter((command) => command.usage.split(" ")[0]!.startsWith(draft.split(" ")[0]!))
			: []
	);

	const reactionBars: Record<number, ReactionBar | undefined> = $state({});

	// ---- Arrival animation: bubbles pop up from their own side -------------------
	function arrive(node: Element, { mine }: { mine: boolean }) {
		const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
		if (!ready || reduced) return { duration: 0 };
		return {
			duration: 260,
			css: (t: number) => {
				const e = cubicOut(t);
				return `opacity: ${Math.min(1, t * 1.6)}; transform: translate(${(1 - e) * (mine ? 10 : -10)}px, ${(1 - e) * 6}px);`;
			}
		};
	}

	// ---- Message actions ---------------------------------------------------------
	let sheetFor = $state<ChatMessage | null>(null);
	let sheetOpen = $state(false);
	let reportOpen = $state(false);
	let reportTarget = $state<ChatMessage | null>(null);
	let blockOpen = $state(false);
	let blockTarget = $state<ChatMessage | null>(null);
	let deleteForm = $state<HTMLFormElement>();
	let deleteId = $state<number | null>(null);

	function openSheet(msg: ChatMessage, e?: Event) {
		// Selecting text or tapping a link should not open the sheet.
		if (e && (e.target as HTMLElement).closest("a")) return;
		if (window.getSelection()?.toString()) return;
		sheetFor = msg;
		sheetOpen = true;
	}

	async function copyMessage(msg: ChatMessage) {
		sheetOpen = false;
		try {
			await navigator.clipboard.writeText(msg.content);
			toast.info("Copied");
		} catch {
			toast.error("Couldn't copy the message");
		}
	}

	async function deleteMessage(msg: ChatMessage) {
		sheetOpen = false;
		const ok = await confirmAction({
			title: "Delete message?",
			confirmLabel: "Delete",
			danger: true
		});
		if (!ok) return;
		deleteId = msg.id;
		await tick();
		deleteForm?.requestSubmit();
	}

	// ---- Links: external ones get a warning first --------------------------------
	let pendingLink = $state<string | null>(null);
	let linkWarningOpen = $state(false);

	function onLinkClick(e: MouseEvent, url: string) {
		e.stopPropagation();
		try {
			if (new URL(url).origin === location.origin) return;
		} catch {
			// Not a valid URL: treat it as external.
		}
		e.preventDefault();
		pendingLink = url;
		linkWarningOpen = true;
	}
</script>

<ReportMessageModal
	bind:open={reportOpen}
	messageId={reportTarget?.id ?? null}
	senderId={reportTarget?.senderId ?? null}
	onClose={() => (reportTarget = null)}
/>

{#if allowBlock}
	<BlockUserModal
		bind:open={blockOpen}
		userId={blockTarget?.senderId ?? null}
		userName={blockTarget?.senderName ?? null}
		onClose={() => (blockTarget = null)}
	/>
{/if}

<Modal bind:open={linkWarningOpen} title="Leaving PsyOps" size="small">
	<div class="space-y-4">
		<div class="panel-muted rounded-sm p-3 break-all text-sm text-fg-soft">{pendingLink}</div>
		<div class="flex gap-2 justify-end">
			<Button variant="ghost" onclick={() => (linkWarningOpen = false)}>Cancel</Button>
			<Button
				variant="primary"
				onclick={() => {
					if (pendingLink) window.open(pendingLink, "_blank", "noopener,noreferrer");
					linkWarningOpen = false;
				}}
			>
				Open link
			</Button>
		</div>
	</div>
</Modal>

<BottomSheet bind:open={sheetOpen} title="Message">
	{#if sheetFor}
		{const msg = $derived(sheetFor)}
		<div class="mb-2 flex justify-between gap-1 border-b border-line/10 pb-2" role="group" aria-label="React">
			{#each REACTIONS as reaction (reaction.id)}
				<button
					type="button"
					class="press-spring grid size-11 place-items-center rounded-sm text-2xl hover:bg-fg/10 focus-visible:outline-2 focus-visible:outline-primary"
					aria-label={reaction.label}
					title={reaction.label}
					onclick={() => {
						sheetOpen = false;
						void reactionBars[msg.id]?.press(reaction.id);
					}}
				>
					{reaction.emoji}
				</button>
			{/each}
		</div>
		<div class="space-y-1">
			<ActionListItem icon={FluentCopy20Filled} tone="blue" title="Copy text" onclick={() => copyMessage(msg)} />
			{#if !msg.isFromCurrentUser}
				<ActionListItem
					icon={FluentFlag20Filled}
					tone="amber"
					title="Report message"
					onclick={() => {
						sheetOpen = false;
						reportTarget = msg;
						reportOpen = true;
					}}
				/>
				{#if allowBlock}
					<ActionListItem
						icon={FluentPersonProhibited20Filled}
						tone="red"
						title="Block {msg.senderName}"
						onclick={() => {
							sheetOpen = false;
							blockTarget = msg;
							blockOpen = true;
						}}
					/>
				{/if}
			{/if}
			{#if msg.isFromCurrentUser || canModerate}
				<ActionListItem
					icon={FluentDelete20Filled}
					tone="red"
					danger
					title="Delete message"
					onclick={() => deleteMessage(msg)}
				/>
			{/if}
		</div>
	{/if}
</BottomSheet>

{#if hasRail}
	<BottomSheet bind:open={railOpen} title="Room details">
		<ChatRoomRail {topic} participants={roster} peopleCount={rosterCount} {peopleLabel} {selfName} {activity} {links} />
	</BottomSheet>
{/if}

<form
	bind:this={deleteForm}
	method="POST"
	action="?/deleteMessage"
	class="hidden"
	use:enhance={() => {
		const id = deleteId;
		if (id != null) hidden.add(id);
		return async ({ result }) => {
			if (result.type === "success") await invalidate("app:chat");
			else if (id != null) hidden.delete(id);
			toastResult(result);
		};
	}}
>
	<input type="hidden" name="messageId" value={deleteId ?? ""} />
</form>

<div class="room">
	<div class="room-body">
		<div class="room-main">
			<!-- Header -->
			<header class="shrink-0 px-3 pt-2 md:pt-3">
				<div class="room-bar panel mx-auto w-full max-w-3xl py-1.5 pr-2 pl-1">
					<!-- Station plate -->
					<div class="station-plate">
						<span class="station-call">{station.call}</span>
						<span class="station-status">
							<span class="station-lamp" aria-hidden="true"></span>
							{station.status}
						</span>
						<span class="station-on-air">On air</span>
						<span class="ml-auto hidden truncate sm:inline">Op. {selfName ?? "console"}</span>
						<span class="hidden text-fg-faint md:inline" aria-hidden="true">·</span>
						<span class="hidden md:inline">UTC</span>
					</div>
					<div class="flex items-center gap-2">
						<IconButton icon={FluentArrowLeft20Filled} label="Back to messages" href="/chat" size="sm" />
						<div class="flex min-w-0 flex-1 items-center gap-3">
							{@render header()}
						</div>
						{#if hasRail}
							<IconButton
								class="lg:hidden"
								icon={FluentPeopleCommunity20Filled}
								label="Room details"
								size="sm"
								onclick={() => (railOpen = true)}
							/>
						{/if}
						{@render headerActions?.()}
					</div>
					{#if topic || rosterCount > 0 || selfName || activityLabel}
						<div class="room-meta">
							{#if topic}
								<p class="room-topic" title={topic}>{topic}</p>
							{/if}
							<div class="room-chips">
								{#if partnerId}
									{#if partnerOnline}
										<span class="room-chip text-positive-fg">
											<span class="station-lamp" aria-hidden="true"></span>
											Online now
										</span>
									{/if}
								{:else}
									<PresenceStack topic={topicOf} label="listening" selfId={currentUserId} evenAlone />
								{/if}
								{#if rosterCount > 0}
									<span class="room-chip">
										<FluentPeople20Filled class="size-3.5" />
										{rosterCount}
										{peopleLabel}
									</span>
								{/if}
								{#if activityLabel}
									<span class="room-chip">
										<FluentClock20Filled class="size-3.5" />
										{activityLabel}
									</span>
								{/if}
								{#if selfName}
									<span class="room-chip">
										<FluentPerson20Filled class="size-3.5" />
										You · {selfName}
									</span>
								{/if}
							</div>
						</div>
					{/if}
				</div>
			</header>

			<!-- Messages -->
			<div class="relative min-h-0 flex-1">
				<div bind:this={scroller} onscroll={onScroll} class="room-scroll h-full overflow-y-auto overflow-x-hidden">
					<div bind:this={list} class="mx-auto flex min-h-full w-full max-w-3xl flex-col justify-end px-3 pt-4 pb-3">
						{#key conversation}
							{#if timeline.rows.length === 0}
								<div class="flex flex-1 flex-col items-center justify-center gap-2 py-16 text-center">
									<div
										class="flex size-12 items-center justify-center rounded-sm border border-[var(--color-primary-hi)]/30 bg-[var(--color-primary-hi)]/10 text-primary-fg"
									>
										<EmptyIcon class="size-6" />
									</div>
									<p class="text-sm font-medium text-fg-soft">{emptyText}</p>
									<p class="max-w-[16rem] text-xs leading-relaxed text-fg-muted">
										Start the conversation - your first message will appear here.
									</p>
								</div>
							{/if}

							{#if log && timeline.rows.length}
								<div class="log-head" aria-hidden="true">
									<span>Time</span>
									<span>Signal</span>
									<span>Traffic</span>
								</div>
							{/if}

							{#each timeline.rows as row (row.key)}
								<div
									in:arrive={{ mine: row.kind === "msg" && row.mine }}
									out:vanish={{ duration: row.kind === "msg" && row.optimistic ? 0 : 280 }}
								>
									{#if row.kind === "day"}
										<div class="day-rule">
											<span>{row.label}</span>
										</div>
									{:else if row.kind === "sender"}
										<div class="mt-3 mb-1 flex items-center gap-2 text-sm">
											<UserLink
												id={row.msg.senderId}
												name={row.msg.senderName}
												avatar={settings.loadImages ? row.msg.senderLogo : null}
												party={{ abbreviation: row.msg.senderPartyAbbreviation, color: row.msg.senderPartyColor }}
												size="sm"
											/>
											{#if row.msg.isLeader}
												<Badge tone="amber" size="xs" icon={FluentShield20Filled}>Leader</Badge>
											{/if}
											{#if row.msg.senderPersona}
												<Badge tone="neutral" size="xs" icon={FluentBot20Regular}>Bot</Badge>
											{/if}
										</div>
									{:else}
										{const msg = $derived(row.msg)}
										{const command = $derived(readCommandMessage(msg.content))}
										{const emoji = $derived(!command && isEmojiOnly(msg.content))}
										{const parts = $derived(linkify(msg.content))}
										{const previews = $derived(
											parts.filter((part) => part.link && /^\/(posts|user|region|state|bloc|party)\//.test(part.text))
										)}
										<div
											class={log
												? `log-row ${row.mine ? "log-mine" : ""}`
												: `flex ${row.mine ? "justify-end" : "justify-start"} ${row.first ? "mt-2" : "mt-0.5"} ${showSenders && !row.mine ? "pl-10" : ""}`}
										>
											{#if log}
												<time class="log-time" datetime={new Date(msg.sentAt).toISOString()}>
													<span class="log-clock">{utcStamp(msg.sentAt)}</span>
													<span class="log-id">
														{row.optimistic ? "···" : `#${String(msg.id).padStart(4, "0")}`}
													</span>
												</time>
												<span class="log-sender" title={msg.senderName}>
													<span class="log-dir" aria-hidden="true">{row.mine ? "TX" : "RX"}</span>
													{row.mine ? "YOU" : msg.senderName}{#if msg.senderPersona}
														· BOT{/if}{#if msg.isLeader}
														· LEADER{/if}
												</span>
											{:else if !showSenders && !row.mine}
												<div class="mr-1.5 flex w-6 shrink-0 items-end justify-center pb-0.5">
													{#if row.last}
														<a
															href="/user/{msg.senderId}"
															class="press-spring block overflow-hidden rounded-full border border-line/15"
															aria-label={msg.senderName}
														>
															{#if settings.loadImages && msg.senderLogo}
																<img
																	src={msg.senderLogo}
																	alt=""
																	loading="lazy"
																	decoding="async"
																	class="size-6 object-cover"
																/>
															{:else}
																<span class="grid size-6 place-items-center bg-surface-7 text-fg-muted">
																	<FluentPerson20Filled class="size-3.5" />
																</span>
															{/if}
														</a>
													{/if}
												</div>
											{/if}
											<!-- Pointer shortcut only; the Message actions button is the keyboard-accessible control. -->
											<!-- svelte-ignore a11y_click_events_have_key_events -->
											<!-- svelte-ignore a11y_no_static_element_interactions -->
											<div
												onclick={(e) => !row.optimistic && openSheet(msg, e)}
												class={log
													? "log-body"
													: `bubble ${emoji ? "emoji" : row.mine ? "mine" : "theirs"} ${row.first ? "first" : ""} ${row.last ? "last" : ""} ${row.optimistic ? "sending" : ""}`}
											>
												{#if command}
													<CommandMessage {command} fresh={ready && !row.optimistic} />
												{:else if emoji}
													<span class="text-3xl leading-tight">{msg.content}</span>
												{:else}
													<span class="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
														{#each parts as part, i (i)}{#if part.link}{#if isImageUrl(part.text) && settings.loadImages}<a
																		href={part.text}
																		onclick={(e) => onLinkClick(e, part.text)}
																		class="my-1 block"
																	>
																		<img
																			loading="lazy"
																			decoding="async"
																			src={part.text}
																			alt=""
																			class="max-h-72 max-w-full rounded-sm"
																		/>
																	</a>{:else}<a
																		href={part.text}
																		onclick={(e) => onLinkClick(e, part.text)}
																		target="_blank"
																		rel="noopener noreferrer"
																		class="link-in-bubble"
																	>
																		{part.text}
																	</a>{/if}{:else}{part.text}{/if}{/each}
													</span>
												{/if}
												{#each previews as part, i (i)}
													<LinkPreview href={part.text} />
												{/each}
												{#if !log}
													<span class="stamp" title={fullTime(msg.sentAt)}>{stamp(msg.sentAt)}</span>
												{/if}
												<button
													type="button"
													class="message-actions"
													aria-label="Message actions for message from {row.mine ? 'you' : msg.senderName}, {clockTime(
														msg.sentAt
													)}"
													onclick={(e) => {
														e.stopPropagation();
														if (!row.optimistic) openSheet(msg);
													}}
												>
													Message actions
												</button>
											</div>
										</div>
										{#if !row.optimistic}
											<div class={["reactions", { log, mine: row.mine, indent: !row.mine && !log }]}>
												<ReactionBar
													bind:this={reactionBars[msg.id]}
													subject="chat:{msg.id}"
													tally={msg.reactions}
													topic={topicOf}
													size="sm"
													hideEmpty
												/>
											</div>
										{/if}
									{/if}
								</div>
							{/each}

							{#if log && timeline.rows.length}
								<div class="log-end" aria-hidden="true">
									<span class="h-px flex-1 bg-line/10"></span>
									<span>End of record</span>
									<span class="h-px flex-1 bg-line/10"></span>
								</div>
							{/if}
						{/key}
					</div>
				</div>

				{#if !atBottom}
					<button
						type="button"
						class="jump press-spring tap-target"
						aria-label="Jump to newest message"
						onclick={() => {
							unseen = 0;
							scrollToBottom(true);
						}}
					>
						<FluentArrowDown20Filled class="size-5" />
						{#if unseen > 0}
							<span class="jump-count">{unseen > 99 ? "99+" : unseen}</span>
						{/if}
					</button>
				{/if}
			</div>

			<!-- Composer -->
			<div class="shrink-0 px-3 pt-1 pb-2 md:pb-3">
				<div class="mx-auto w-full max-w-3xl">
					{#if locked}
						{@render locked()}
					{:else}
						<TypingLine topic={topicOf} selfId={currentUserId} from={partnerId} />
						{#if commandHints.length > 0}
							<div class="mb-1 flex flex-wrap gap-1" role="group" aria-label="Commands">
								{#each commandHints as hint (hint.usage)}
									<button
										type="button"
										class="press-spring inline-flex min-h-10 items-center gap-2 rounded-sm border border-line/15 bg-surface-3 px-2.5 text-xs text-fg-soft hover:border-primary/60"
										onclick={() => {
											draft = hint.usage;
											textarea?.focus();
										}}
									>
										<b class="font-mono text-primary-fg">{hint.usage}</b>
										{hint.what}
									</button>
								{/each}
							</div>
						{/if}
						{#if sendError}
							<p class="composer-error" role="alert">
								<FluentWarning20Filled class="size-3.5 shrink-0" />
								<span class="min-w-0">{sendError}</span>
							</p>
						{/if}
						<form
							method="POST"
							action={sendAction}
							use:enhance={({ cancel }) => {
								const content = draft.trim();
								if (!content || sending || content.length > MAX_LENGTH) {
									cancel();
									return;
								}
								sendError = null;
								const key = `p${++seq}`;
								pending = [
									...pending,
									{
										key,
										realId: null,
										id: -seq,
										content,
										sentAt: new Date().toISOString(),
										senderId: currentUserId,
										senderName: "You",
										senderLogo: null,
										isFromCurrentUser: true
									}
								];
								draft = "";
								sending = true;

								return async ({ result }) => {
									sending = false;
									if (result.type === "success") {
										sendError = null;
										const id = Number((result.data as { id?: unknown } | undefined)?.id);
										if (Number.isFinite(id)) pending = pending.map((p) => (p.key === key ? { ...p, realId: id } : p));
										await invalidate("app:chat");
									} else {
										sendError =
											("data" in result ? (result.data as { error?: string } | undefined)?.error : undefined) ??
											"Message not sent. Try again.";
										if (!draft) draft = content;
									}
									pending = pending.filter((p) => p.key !== key);
									toastResult(result);
									textarea?.focus();
								};
							}}
							class="composer"
						>
							<div class="composer-head">
								<span>Telegraph blank</span>
								<span class="ml-auto">{station.call}</span>
								<span
									class={[
										"composer-count",
										{
											warn: draft.length > MAX_LENGTH - 80 && draft.length < MAX_LENGTH,
											over: draft.length >= MAX_LENGTH
										}
									]}
									aria-hidden="true"
								>
									{draft.length}/{MAX_LENGTH}
								</span>
							</div>
							<div class="composer-body">
								<textarea
									bind:this={textarea}
									bind:value={draft}
									name="content"
									rows="1"
									maxlength={MAX_LENGTH}
									{placeholder}
									aria-label="Message"
									autocomplete="off"
									enterkeyhint="send"
									oninput={onDraft}
									onkeydown={onKeydown}
									class="composer-input"></textarea>
							</div>
							<div class="composer-foot">
								<span>{draftWords} {draftWords === 1 ? "word" : "words"}</span>
								<span aria-hidden="true" class="text-fg-faint">·</span>
								<span class="hidden sm:inline">Enter to transmit</span>
								<button
									type="submit"
									class="tx-key ml-auto"
									disabled={!canSend || sending}
									aria-label={sending ? "Transmitting" : "Transmit message"}
								>
									<span class="tx-key-base" aria-hidden="true"></span>
									<span class="tx-key-lever" aria-hidden="true"></span>
									<span class="tx-key-cap" aria-hidden="true">{sending ? "···" : "TX"}</span>
								</button>
							</div>
						</form>
						<p class="composer-hint">
							<span
								><kbd class="kbd-hint">Shift</kbd> + <kbd class="kbd-hint">Enter</kbd> for a new line ·
								<kbd class="kbd-hint">/</kbd> for dice, coin and actions</span
							>
						</p>
					{/if}
				</div>
			</div>
		</div>
		{#if hasRail}
			<aside class="room-rail hidden lg:block" aria-label="Room details">
				<ChatRoomRail
					{topic}
					participants={roster}
					peopleCount={rosterCount}
					{peopleLabel}
					{selfName}
					{activity}
					{links}
				/>
			</aside>
		{/if}
	</div>
</div>

<style>
	@reference "../../../app.css";

	/* Field-comms look: flat surfaces, 1px lines, small radius, tactical blue for own traffic. */
	.room {
		@apply flex min-h-0 flex-1 flex-col;
	}

	.room-bar {
		@apply rounded-sm;
	}

	.room-body {
		@apply flex min-h-0 flex-1;
	}
	.room-main {
		@apply flex min-w-0 flex-1 flex-col;
	}
	.room-rail {
		@apply w-72 shrink-0 overflow-y-auto border-l border-line/10 px-3 py-3;
		scrollbar-width: thin;
	}

	.room-meta {
		@apply mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line/10 pt-1.5;
	}
	.room-topic {
		@apply min-w-0 flex-1 text-xs text-fg-muted line-clamp-2 sm:line-clamp-1;
	}
	.room-chips {
		@apply flex flex-wrap items-center gap-1.5;
	}
	.room-chip {
		@apply inline-flex items-center gap-1 rounded-sm border border-line/10 bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] tracking-wide text-fg-muted uppercase;
	}

	/* Station plate: the channel's call sign and how it runs. */
	.station-plate {
		@apply mb-1 flex items-center gap-2 border-b border-line/10 px-1.5 pb-1 font-mono text-[9px] uppercase tracking-[0.2em] text-fg-muted;
	}
	.station-call {
		@apply shrink-0 border border-line/25 bg-surface-2 px-1.5 py-0.5 text-fg-body;
	}
	.station-status {
		@apply inline-flex min-w-0 items-center gap-1.5 truncate;
	}
	.station-lamp {
		@apply size-1.5 shrink-0 rounded-full bg-positive;
		box-shadow: 0 0 6px var(--color-positive);
	}
	.station-on-air {
		@apply shrink-0 border px-1 text-[8px];
		color: var(--color-hostile-fg);
		border-color: color-mix(in oklab, var(--color-hostile) 45%, transparent);
	}

	/* Reaction chips tuck under their message, on its side. */
	.reactions {
		@apply -mt-0.5 mb-1 empty:hidden;
	}
	.reactions.mine :global([role="group"]) {
		@apply justify-end;
	}
	.reactions.indent {
		@apply pl-10;
	}
	.reactions.log {
		@apply mt-1 pl-[13.75rem] max-sm:pl-[8.5rem];
	}
	.reactions.log.mine :global([role="group"]) {
		@apply justify-start;
	}

	/* Global wire as a signal log: time gutter, mono sender, flat body. */
	.log-row {
		@apply grid items-baseline gap-x-3 border-b border-line/10 py-1 font-mono;
		grid-template-columns: 3.25rem 9.5rem minmax(0, 1fr);
	}
	.log-time {
		@apply flex flex-col text-[10px] tabular-nums text-fg-faint;
	}
	.log-clock {
		@apply whitespace-nowrap;
	}
	.log-id {
		@apply text-[8px] tracking-wide opacity-60;
	}
	.log-sender {
		@apply flex min-w-0 items-baseline gap-1.5 truncate text-[10px] uppercase tracking-[0.12em] text-fg-muted;
	}
	.log-dir {
		@apply shrink-0 border border-line/25 px-1 text-[8px] leading-4;
	}
	.log-head {
		@apply grid gap-x-3 border-b border-line/15 pb-1 font-mono text-[8px] uppercase tracking-[0.2em] text-fg-faint;
		grid-template-columns: 3.25rem 9.5rem minmax(0, 1fr);
	}
	.log-end {
		@apply mt-3 flex items-center gap-3 font-mono text-[8px] uppercase tracking-[0.24em] text-fg-faint;
	}
	.log-body {
		@apply relative min-w-0 cursor-pointer text-[13px] leading-relaxed text-fg-body outline-none;
	}
	.log-body:focus-visible {
		@apply ring-1 ring-[var(--color-primary-hi)];
	}
	.log-body .link-in-bubble {
		@apply text-primary-fg;
	}
	.message-actions {
		@apply absolute top-1 right-1 size-px overflow-hidden border-0 p-0 whitespace-nowrap;
		clip-path: inset(50%);
	}
	.message-actions:focus-visible {
		@apply z-10 h-auto w-auto rounded-sm border border-line/30 bg-surface-2 px-2 py-1 font-mono text-[9px] tracking-[0.12em] text-fg uppercase;
		clip-path: none;
		outline: 1px solid var(--color-primary-hi);
		outline-offset: 1px;
	}
	.log-mine {
		@apply bg-primary/5;
	}
	.log-mine .log-sender {
		@apply text-primary-fg;
	}
	@media (max-width: 640px) {
		.log-row {
			grid-template-columns: 2.5rem 4.5rem minmax(0, 1fr);
		}
		.log-head {
			grid-template-columns: 2.5rem 4.5rem minmax(0, 1fr);
		}
	}

	.room-scroll {
		overscroll-behavior: contain;
		/* The console's steel scrollbar; no thin width, which is hard to grab. */
		scrollbar-color: var(--scrollbar-thumb) var(--scrollbar-track);
	}

	/* Day separator: a thin rule with the date in monospace caps. */
	.day-rule {
		@apply my-3 flex items-center gap-3 font-mono text-[11px] tracking-[0.12em] text-fg-muted uppercase;
	}
	.day-rule::before,
	.day-rule::after {
		content: "";
		@apply h-px flex-1 bg-line/10;
	}

	.bubble {
		@apply relative max-w-[85%] cursor-pointer rounded-[6px] border px-3 pt-1.5 pb-1 text-[15px] leading-snug outline-none sm:max-w-[70%];
		transition:
			background-color 150ms ease,
			border-color 150ms ease,
			opacity 200ms ease;
		-webkit-tap-highlight-color: transparent;
	}
	.bubble:focus-visible {
		@apply ring-1 ring-[var(--color-primary-hi)];
	}
	.bubble.sending {
		@apply cursor-default opacity-60;
	}

	.bubble.mine {
		@apply border-[var(--color-primary-hi)]/40 bg-primary-lo/35 text-fg;
	}
	.bubble.mine:hover {
		@apply border-[var(--color-primary-hi)]/70;
	}
	.bubble.theirs {
		@apply border-line/15 bg-surface-5 text-fg-body;
	}
	.bubble.theirs:hover {
		@apply border-line/25;
	}
	.bubble.emoji {
		@apply border-transparent bg-transparent px-1 pt-0 pb-0;
	}

	/* Runs of messages sit tight; the sender's side of inner bubbles is squared off. */
	.bubble.mine:not(.first) {
		border-top-right-radius: 2px;
	}
	.bubble.mine:not(.last) {
		border-bottom-right-radius: 2px;
	}
	.bubble.theirs:not(.first) {
		border-top-left-radius: 2px;
	}
	.bubble.theirs:not(.last) {
		border-bottom-left-radius: 2px;
	}

	/* HH:MM in the bubble's bottom corner, after the text. */
	.stamp {
		@apply relative -bottom-0.5 float-right ml-2.5 font-mono text-[10.5px] tabular-nums select-none;
		line-height: 1.7;
	}
	.mine .stamp {
		@apply text-primary-fg;
	}
	.theirs .stamp,
	.emoji .stamp {
		@apply text-fg-muted;
	}

	.link-in-bubble {
		@apply underline underline-offset-2 [overflow-wrap:anywhere];
	}
	.mine .link-in-bubble {
		@apply text-primary-soft;
	}
	.theirs .link-in-bubble {
		@apply text-primary-fg;
	}

	.jump {
		@apply absolute right-4 bottom-3 flex size-10 items-center justify-center rounded-sm border border-line/15 bg-surface-5 text-fg-body hover:border-[var(--color-primary-hi)]/60;
		animation: pop-in 220ms ease-out backwards;
	}
	.jump-count {
		@apply absolute -top-2 -right-2 min-w-5 rounded-[4px] bg-[var(--color-primary-hi)] px-1 text-center font-mono text-[11px] leading-5 font-bold;
		color: var(--color-primary-content);
	}

	.composer {
		@apply rounded-sm border border-line/15 bg-surface-3 transition-colors duration-150;
	}
	.composer:focus-within {
		@apply border-[var(--color-primary-hi)]/70;
	}
	.composer-head,
	.composer-foot {
		@apply flex items-center gap-2 px-3 py-1 font-mono text-[9px] uppercase tracking-[0.18em] text-fg-muted;
	}
	.composer-head {
		@apply border-b border-dashed border-line/15;
	}
	.composer-foot {
		@apply border-t border-dashed border-line/15;
	}
	.composer-body {
		@apply px-3;
	}
	.composer-input {
		@apply max-h-40 min-h-10 w-full resize-none border-0 bg-transparent px-0 py-2 font-mono text-sm leading-6 text-fg shadow-none placeholder:text-fg-muted/70 focus:ring-0 focus:outline-none [field-sizing:content];
	}
	.composer-count {
		@apply font-mono text-[10px] tabular-nums text-fg-faint select-none;
	}
	.composer-count.warn {
		@apply text-primary-fg;
	}
	.composer-count.over {
		@apply text-red-400;
	}

	/* Telegrapher's key: a base, a lever and the knob that sends. */
	.tx-key {
		position: relative;
		width: 3.5rem;
		height: 2.4rem;
		flex: none;
		border: 0;
		background: transparent;
		padding: 0;
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;
	}
	.tx-key-base {
		position: absolute;
		inset: auto 0 0 0;
		height: 0.5rem;
		border: 1px solid color-mix(in oklab, var(--color-line) 20%, transparent);
		background: var(--color-surface-5);
	}
	.tx-key-lever {
		position: absolute;
		right: 1rem;
		bottom: 0.95rem;
		left: 0.35rem;
		height: 2px;
		background: color-mix(in oklab, var(--color-fg-muted) 70%, transparent);
		transform: rotate(-5deg);
		transform-origin: right center;
	}
	.tx-key-cap {
		position: absolute;
		right: 0;
		bottom: 1.15rem;
		display: grid;
		place-items: center;
		width: 1.7rem;
		height: 1.7rem;
		border-radius: 50%;
		background: var(--color-primary);
		color: var(--color-primary-content);
		font-family: var(--font-mono);
		font-size: 9px;
		font-weight: 700;
		letter-spacing: 0.12em;
		box-shadow:
			0 3px 0 color-mix(in oklab, var(--color-primary) 55%, black),
			inset 0 1px 1px rgb(255 255 255 / 0.35);
		transition:
			transform 90ms ease,
			box-shadow 90ms ease;
	}
	.tx-key:active:not(:disabled) .tx-key-cap {
		transform: translateY(0.2rem);
		box-shadow:
			0 1px 0 color-mix(in oklab, var(--color-primary) 55%, black),
			inset 0 1px 1px rgb(255 255 255 / 0.25);
	}
	.tx-key:focus-visible {
		outline: none;
	}
	.tx-key:focus-visible .tx-key-cap {
		outline: 2px solid var(--color-primary-hi);
		outline-offset: 2px;
	}
	.tx-key:disabled {
		cursor: default;
	}
	.tx-key:disabled .tx-key-cap {
		background: var(--color-surface-7);
		color: var(--color-fg-faint);
		box-shadow: none;
	}
	.tx-key:disabled .tx-key-lever {
		opacity: 0.4;
	}
	@media (prefers-reduced-motion: reduce) {
		.tx-key-cap {
			transition: none;
		}
		.tx-key:active:not(:disabled) .tx-key-cap {
			transform: none;
		}
	}
	.composer-error {
		@apply mb-1 flex items-center gap-1.5 rounded-sm border border-red-500/25 bg-red-500/10 px-2 py-1 text-xs text-red-300;
	}
	.composer-hint {
		@apply mt-1 hidden items-center gap-1.5 px-1 font-mono text-[10px] tracking-wide text-fg-muted sm:flex;
	}
	.kbd-hint {
		@apply rounded-[3px] border border-line/20 bg-surface-2 px-1 py-px font-mono text-[10px] text-fg-soft;
	}

	@media (prefers-reduced-motion: reduce) {
		.jump {
			animation: none;
		}
	}
</style>
