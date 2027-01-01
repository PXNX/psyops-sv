<!-- src/routes/(authenticated)/(dock)/inbox/+page.svelte -->
<!-- The mailroom: a sorting counter, letters you open, a dispatch board of
     pinned orders, and the telegraph office for the wire. -->
<script lang="ts">
	import { enhance } from "$app/forms";
	import { invalidateAll } from "$app/navigation";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import { tick } from "svelte";
	import FluentSend20Filled from "~icons/fluent/send-20-filled";
	import FluentBuildingGovernment20Filled from "~icons/fluent/building-government-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import FluentMail20Filled from "~icons/fluent/mail-20-filled";
	import FluentMegaphone20Filled from "~icons/fluent/megaphone-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import FluentWarning20Filled from "~icons/fluent/warning-20-filled";
	import FluentHome20Filled from "~icons/fluent/home-20-filled";

	import { formatDateTime } from "#lib/utils/formatting.js";
	import { dtgDate, dtgTime } from "#lib/utils/dtg.js";
	import { celebrate } from "#lib/utils/celebrate.js";
	import { vanish } from "#lib/utils/motion.js";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import Button from "#lib/component/ui/Button.svelte";

	const { data, form } = $props();

	let broadcastType = $state<"state" | "party" | "bloc">("state");
	let broadcastSubject = $state("");
	let broadcastContent = $state("");
	let isSubmitting = $state(false);

	const availableTypes = $derived(
		[
			data.canBroadcastState && ("state" as const),
			data.canBroadcastParty && ("party" as const),
			data.canBroadcastBloc && ("bloc" as const)
		].filter((t) => t !== false)
	);

	$effect(() => {
		if (!availableTypes.includes(broadcastType) && availableTypes.length > 0) {
			broadcastType = availableTypes[0];
		}
	});

	const actionByType = { state: "broadcastState", party: "broadcastParty", bloc: "broadcastBloc" } as const;

	const recipients = { state: "State residents", party: "Party members", bloc: "Bloc members" } as const;

	type ActiveBroadcast = NonNullable<typeof data.activeStateBroadcast>;

	const wire = $derived(
		[
			data.activeStateBroadcast && {
				kind: "state" as const,
				b: data.activeStateBroadcast as ActiveBroadcast,
				revoke: "revokeStateBroadcast"
			},
			data.activePartyBroadcast && {
				kind: "party" as const,
				b: data.activePartyBroadcast as ActiveBroadcast,
				revoke: "revokePartyBroadcast"
			},
			data.activeBlocBroadcast && {
				kind: "bloc" as const,
				b: data.activeBlocBroadcast as ActiveBroadcast,
				revoke: "revokeBlocBroadcast"
			}
		].filter((t) => !!t)
	);

	const unreadCount = $derived(data.counts.unread);

	// The telegraph blank counts the message as the receiver will pay for it.
	const telegramWords = $derived(broadcastContent.trim() ? broadcastContent.trim().split(/\s+/).length : 0);

	const typeLabel: Record<string, string> = {
		state_broadcast: "State broadcast",
		party_broadcast: "Party broadcast",
		system: "System",
		medal_award: "Medal",
		moderation: "Moderation"
	};

	const kindFilters = [
		{ id: "medal_award", label: "Medals" },
		{ id: "system", label: "System" },
		{ id: "state_broadcast", label: "State" },
		{ id: "party_broadcast", label: "Party" },
		{ id: "moderation", label: "Moderation" }
	] as const;

	// A kind gets a tray when it has messages, or when it is selected so a
	// shared URL keeps showing the tray it filtered by.
	const filterChips = $derived(
		kindFilters.filter((kind) => data.counts.byKind[kind.id] > 0 || data.filter === kind.id)
	);

	// Every filter lives in the URL, so the view is shareable and survives a reload.
	function inboxQuery(filter: string, unreadOnly: boolean) {
		const params = new URLSearchParams();
		if (filter !== "all") params.set("filter", filter);
		if (unreadOnly) params.set("unread", "1");
		return params.toString();
	}

	function inboxHref(filter: string, unreadOnly: boolean) {
		const query = inboxQuery(filter, unreadOnly);
		return query ? `/inbox?${query}` : "/inbox";
	}

	// Keep the filters in the action URL so a no-JS POST lands back on the same view.
	const markAllAction = $derived.by(() => {
		const query = inboxQuery(data.filter, data.unreadOnly);
		return query ? `?${query}&/markAllRead` : "?/markAllRead";
	});

	// Opening an unread message marks it read and refreshes the unread badge.
	async function onOpen(event: Event, id: number, isRead: boolean) {
		if (isRead || !(event.currentTarget as HTMLDetailsElement).open) return;
		const body = new FormData();
		body.append("id", String(id));
		const response = await fetch("?/markRead", { method: "POST", body, headers: { "x-sveltekit-action": "true" } });
		if (response.ok) await invalidateAll();
	}

	const kindIcon = { state: FluentBuildingGovernment20Filled, party: FluentPeople20Filled, bloc: FluentFlag20Filled };

	const orderMeta = {
		system: { label: "System", icon: FluentMegaphone20Filled },
		state: { label: "State", icon: FluentBuildingGovernment20Filled },
		party: { label: "Party", icon: FluentPeople20Filled },
		bloc: { label: "Bloc", icon: FluentFlag20Filled }
	} as const;
</script>

<PageContainer maxWidth="6xl">
	<PageHeader title="Inbox" icon={FluentMail20Filled} subtitle="The mailroom · {unreadCount} unread" />

	<!-- Sorting counter -->
	<section class="animate-rise-in space-y-2" aria-labelledby="inbox-messages">
		<div class="flex items-center gap-3">
			<h2 id="inbox-messages" class="section-title">Sorting counter</h2>
			{#if unreadCount > 0}
				<form method="POST" action={markAllAction} use:enhance class="ml-auto">
					<Button type="submit" variant="subtle" size="xs" icon={FluentCheckmark20Filled}>Mark all read</Button>
				</form>
			{/if}
		</div>

		<!-- Trays are links: the state sits in ?filter= and ?unread=1. -->
		<div class="counter" role="group" aria-label="Sort mail">
			<a
				href={inboxHref("all", data.unreadOnly)}
				class="bin"
				class:bin-open={data.filter === "all"}
				aria-current={data.filter === "all" ? "page" : undefined}
			>
				<span class="truncate">All mail</span>
				<span class="bin-count">{data.counts.all}</span>
			</a>
			<a
				href={inboxHref(data.filter, !data.unreadOnly)}
				class="bin"
				class:bin-open={data.unreadOnly}
				aria-current={data.unreadOnly ? "true" : undefined}
				title={data.unreadOnly ? "Show read messages too" : "Only show unread messages"}
			>
				<span class="truncate">Unopened</span>
				<span class="bin-count">{data.counts.unread}</span>
			</a>
			{#each filterChips as kind (kind.id)}
				<a
					href={inboxHref(kind.id, data.unreadOnly)}
					class="bin"
					class:bin-open={data.filter === kind.id}
					aria-current={data.filter === kind.id ? "page" : undefined}
				>
					<span class="truncate">{kind.label}</span>
					<span class="bin-count">
						{data.unreadOnly ? data.counts.unreadByKind[kind.id] : data.counts.byKind[kind.id]}
					</span>
				</a>
			{/each}
		</div>
	</section>

	<!-- Mailroom floor: letters on the left, the dispatch board on the right -->
	<div class="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
		<!-- Letters -->
		<section class="min-w-0" aria-label="Letters">
			{#if data.messages.length === 0}
				<EmptyState
					icon={data.unreadOnly ? FluentCheckmark20Filled : FluentMail20Filled}
					title={data.unreadOnly ? "No unread notices" : "Nothing here yet"}
					subtitle={data.unreadOnly
						? "You're all caught up."
						: data.filter !== "all"
							? "Messages of this kind will show up here."
							: "Medals, dividends and official notices arrive here."}
				>
					{#snippet actions()}
						<Button href="/" variant="secondary" size="sm" icon={FluentHome20Filled}>Dashboard</Button>
						{#if data.filter !== "all" || data.unreadOnly}
							<Button href="/inbox" variant="subtle" size="sm">Show all messages</Button>
						{/if}
					{/snippet}
				</EmptyState>
			{:else}
				<div class="space-y-5">
					{#each data.groups as group (group.key)}
						<section aria-labelledby={"day-{group.key}"}>
							<h3 id={"day-{group.key}"} class="mail-day">
								<span>{group.label}</span>
								{#if group.unread > 0}
									<span class="mail-day-count">{group.unread} unread</span>
								{/if}
								<span class="h-px flex-1 bg-line/15" aria-hidden="true"></span>
							</h3>
							<ul class="mail-list">
								{#each group.messages as message (message.id)}
									<li>
										<details class="group" ontoggle={(e) => onOpen(e, message.id, message.isRead)}>
											<!-- The envelope: sealed while unread, postmarked with the sent date -->
											<summary class="envelope">
												<span class="mt-0.5 grid w-5 shrink-0 place-items-center" aria-hidden="true">
													{#if message.isRead}
														<span class="size-1.5 rounded-full border border-line/40"></span>
													{:else}
														<span class="seal"></span>
													{/if}
												</span>

												<span class="min-w-0 flex-1">
													<span
														class="block font-serif text-[15px] leading-snug break-words {message.isRead
															? 'text-fg-soft'
															: 'font-semibold text-fg'}"
													>
														{message.subject}
													</span>
													<span class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
														<span class="type-stamp" class:type-stamp-live={!message.isRead}>
															{typeLabel[message.messageType] ?? "Notice"}
														</span>
														{#if message.sender?.profile?.name}
															<span class="truncate font-mono text-[9px] uppercase tracking-[0.12em] text-fg-muted">
																from {message.sender.profile.name}
															</span>
														{/if}
														{#if !message.isRead}<span class="sr-only">Unread</span>{/if}
													</span>
												</span>

												<!-- Postage stamp: the DTG in a perforated block -->
												<span class="stamp-block" class:stamp-block-read={message.isRead} aria-hidden="true">
													<span class="stamp-block-date">{dtgDate(message.sentAt).slice(0, 6)}</span>
													<span class="stamp-block-time">{dtgTime(message.sentAt)}</span>
												</span>
												<time class="sr-only" datetime={new Date(message.sentAt).toISOString()}>
													{formatDateTime(message.sentAt)}
												</time>
											</summary>

											<!-- The letter itself, on stationery -->
											<div class="px-2 pb-3 sm:pl-8">
												<div class="paper rounded-[2px] px-4 py-3 shadow-[0_10px_22px_-16px_rgba(0,0,0,0.65)]">
													<div
														class="flex flex-wrap items-center gap-x-2 gap-y-0.5 border-b border-ink/25 pb-1 font-mono text-[8px] uppercase tracking-[0.18em] text-fg-muted"
													>
														<span>{typeLabel[message.messageType] ?? "Notice"}</span>
														<span aria-hidden="true">·</span>
														<time datetime={new Date(message.sentAt).toISOString()}>
															{formatDateTime(message.sentAt)}
														</time>
														<span class="ml-auto shrink-0">File {String(message.id).padStart(4, "0")}</span>
													</div>
													<p
														class="mt-2 font-serif text-[15px] leading-relaxed text-fg-body whitespace-pre-wrap break-words"
													>
														{message.content}
													</p>
													{#if message.href}
														<div class="mt-3 whitespace-normal">
															<Button href={message.href} variant="subtle" size="xs">
																{message.messageType === "state_broadcast" ? "Open state page" : "Open party page"}
															</Button>
														</div>
													{/if}
												</div>
											</div>
										</details>
									</li>
								{/each}
							</ul>
						</section>
					{/each}
				</div>
				{#if data.truncated}
					<p class="mt-3 font-mono text-[10px] uppercase tracking-[0.14em] text-fg-muted">
						Showing the newest {data.messages.length} messages. Narrow the filter to see older ones.
					</p>
				{/if}
			{/if}
		</section>

		<!-- Dispatch board -->
		<aside class="min-w-0" aria-labelledby="inbox-orders">
			<div class="flex items-center gap-2">
				<h2 id="inbox-orders" class="section-title flex items-center gap-2">
					<FluentMegaphone20Filled class="size-4" /> Dispatch board
				</h2>
				<span class="h-px flex-1 bg-line/15" aria-hidden="true"></span>
			</div>

			<div class="board mt-2">
				{#await data.orders}
					<div class="space-y-3" aria-label="Loading orders">
						{#each [0, 1] as i (i)}<div class="h-20 bg-surface-3 motion-safe:animate-pulse"></div>{/each}
					</div>
				{:then orders}
					{#if orders.length === 0}
						<p class="px-2 py-6 text-center font-serif text-sm italic text-fg-muted">
							No dispatches pinned to the board.
						</p>
					{:else}
						<ul>
							{#each orders as order (order.id)}
								{const meta = $derived(orderMeta[order.broadcastType])}
								<li class="slip">
									<span class="pin" aria-hidden="true"></span>
									<article class="paper relative px-3 py-2.5">
										<div
											class="flex items-center gap-2 border-b border-ink/25 pb-1 font-mono text-[8px] uppercase tracking-[0.16em] text-fg-muted"
										>
											<meta.icon class="size-3 shrink-0" />
											<span class="min-w-0 truncate">
												{meta.label}{order.scopeName ? ` · ${order.scopeName}` : ""}
											</span>
											<span class="ml-auto shrink-0">No. {String(order.id).padStart(4, "0")}</span>
										</div>
										<h3 class="mt-1.5 font-serif text-base leading-snug text-fg break-words">
											{order.title}
										</h3>
										<p class="mt-1 text-[12px] leading-relaxed text-fg-soft whitespace-pre-wrap break-words">
											{order.content}
										</p>
										<div class="mt-1.5 flex flex-wrap items-end gap-2 border-t border-dashed border-ink/25 pt-1">
											<span class="min-w-0 flex-1 font-mono text-[8px] uppercase tracking-[0.12em] text-fg-muted">
												{order.issuerName ?? "Unknown"} · {formatDateTime(order.createdAt)}
											</span>
											<span
												class="stamp shrink-0"
												class:dispatch-live={order.isActive}
												class:dispatch-revoked={!order.isActive}
											>
												{order.isActive ? "Active" : "Revoked"}
											</span>
										</div>
									</article>
								</li>
							{/each}
						</ul>
					{/if}
				{:catch}
					<p class="px-2 py-4 font-mono text-xs text-fg-muted">The board could not be read.</p>
				{/await}
			</div>
		</aside>
	</div>

	<!-- Telegraph office -->
	{#if data.canBroadcastState || data.canBroadcastParty || data.canBroadcastBloc}
		<section class="mt-2 space-y-3" aria-labelledby="telegraph-office">
			<h2 id="telegraph-office" class="section-title flex items-center gap-2">
				<FluentMegaphone20Filled class="size-4" /> Telegraph office
			</h2>

			<!-- On the wire -->
			{#each wire as t (t.kind)}
				{const Icon = $derived(kindIcon[t.kind])}
				<article
					out:vanish
					class="telegram relative rounded-sm text-[#2b2114] shadow-[0_3px_14px_rgba(0,0,0,0.45)] overflow-hidden animate-rise-in"
				>
					<header
						class="flex flex-wrap items-center gap-2 px-4 py-2 border-b-2 border-[#2b2114]/70 font-mono text-[10px] font-bold uppercase tracking-[0.3em]"
					>
						<Icon class="size-4" />
						<span>Telegram</span>
						<span class="ml-auto tracking-normal font-normal">{formatDateTime(t.b.createdAt)}</span>
					</header>
					<div class="px-4 py-3 font-mono uppercase">
						<p class="text-[10px] tracking-[0.2em] text-[#2b2114]/60">To: {recipients[t.kind]}</p>
						<h3 class="mt-1 text-base font-bold break-words">{t.b.title}</h3>
						<p class="mt-2 text-sm leading-relaxed whitespace-pre-wrap break-words">{t.b.content} STOP</p>
					</div>
					<footer class="flex flex-wrap items-center gap-3 px-4 py-2 border-t border-dashed border-[#2b2114]/30">
						{#if t.b.issuer}
							<span class="text-[10px] font-mono uppercase tracking-[0.2em] text-[#2b2114]/60">Sender</span>
							<span class="telegram-sender min-w-0">
								<UserLink id={t.b.issuer.id} name={t.b.issuer.profile?.name} size="xs" plain />
							</span>
						{/if}
						<form method="POST" action="?/{t.revoke}" use:enhance class="ml-auto">
							<input type="hidden" name="broadcastId" value={t.b.id} />
							<Button type="submit" variant="soft-red" size="xs" icon={FluentDismiss20Filled}>Revoke</Button>
						</form>
					</footer>
				</article>
			{/each}

			<!-- Telegram blank -->
			<section
				class="paper relative overflow-hidden rounded-sm animate-rise-in"
				style:--rise-delay="80ms"
				aria-labelledby="telegram-blank"
			>
				<div
					class="flex items-center gap-2 border-b-2 border-ink/60 px-4 py-2 font-mono text-[9px] font-bold uppercase tracking-[0.26em] text-fg"
				>
					<FluentMegaphone20Filled class="size-4 shrink-0" />
					<h3 id="telegram-blank" class="min-w-0 truncate">PsyOps Telegraph Office</h3>
					<span class="ml-auto shrink-0 font-normal tracking-[0.16em] text-fg-muted">Form 42-B</span>
				</div>

				<form
					method="POST"
					action="?/{actionByType[broadcastType]}"
					class="telegram-form"
					use:enhance={() => {
						isSubmitting = true;
						return async ({ result, update }) => {
							isSubmitting = false;
							if (result.type === "success") {
								broadcastSubject = "";
								broadcastContent = "";
							}
							await update();
							if (result.type === "success") {
								await tick();
								celebrate(document.querySelector(".telegram"));
							}
						};
					}}
				>
					<!-- To -->
					<div class="telegram-row">
						<span class="telegram-label">To</span>
						<div class="min-w-0 flex-1 px-3 py-1.5">
							{#if availableTypes.length > 1}
								<div class="flex flex-wrap gap-1.5" role="group" aria-label="Recipients">
									{#if data.canBroadcastState}
										<button
											type="button"
											class="telegram-check"
											aria-pressed={broadcastType === "state"}
											disabled={isSubmitting}
											onclick={() => (broadcastType = "state")}
										>
											<FluentBuildingGovernment20Filled class="size-3" /> State
										</button>
									{/if}
									{#if data.canBroadcastParty}
										<button
											type="button"
											class="telegram-check"
											aria-pressed={broadcastType === "party"}
											disabled={isSubmitting}
											onclick={() => (broadcastType = "party")}
										>
											<FluentPeople20Filled class="size-3" /> Party
										</button>
									{/if}
									{#if data.canBroadcastBloc}
										<button
											type="button"
											class="telegram-check"
											aria-pressed={broadcastType === "bloc"}
											disabled={isSubmitting}
											onclick={() => (broadcastType = "bloc")}
										>
											<FluentFlag20Filled class="size-3" /> Bloc
										</button>
									{/if}
								</div>
							{:else}
								<span class="font-mono text-[10px] uppercase tracking-[0.18em] text-fg-body">
									{recipients[broadcastType]}
								</span>
							{/if}
						</div>
					</div>

					<!-- Subject -->
					<div class="telegram-row">
						<label class="telegram-label" for="broadcast-subject">Subject</label>
						<input
							id="broadcast-subject"
							type="text"
							name="subject"
							bind:value={broadcastSubject}
							maxlength="200"
							class="telegram-input"
							placeholder="Subject of the dispatch"
							required
							disabled={isSubmitting}
						/>
					</div>

					<!-- Message body on ruled paper -->
					<div class="telegram-row items-start">
						<label class="telegram-label pt-2" for="broadcast-content">Message</label>
						<textarea
							id="broadcast-content"
							name="content"
							bind:value={broadcastContent}
							rows="7"
							maxlength="2000"
							class="telegram-body"
							placeholder="Type the dispatch. Plain words, no ciphers."
							required
							disabled={isSubmitting}></textarea>
					</div>

					<!-- Operator and tally -->
					<div
						class="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-ink/25 px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.16em] text-fg-muted"
					>
						<span>Operator: console</span>
						<span class="ml-auto">{telegramWords} words · {broadcastContent.length}/2000</span>
					</div>

					{#if form?.error}
						<div
							class="mx-3 mt-3 flex items-center gap-3 border border-[var(--color-stamp)]/40 bg-[var(--color-stamp)]/5 px-3 py-2 text-[var(--color-stamp)]"
						>
							<FluentWarning20Filled class="size-5 shrink-0" />
							<p class="font-mono text-xs">{form.error}</p>
						</div>
					{/if}

					<div class="flex flex-wrap items-center gap-3 px-3 py-2">
						<span class="font-mono text-[9px] uppercase tracking-[0.18em] text-fg-muted">Charges collect</span>
						<Button
							type="submit"
							variant="primary"
							size="sm"
							class="ml-auto"
							icon={FluentSend20Filled}
							loading={isSubmitting}
							disabled={isSubmitting || !broadcastSubject || !broadcastContent}
						>
							Transmit
						</Button>
					</div>
				</form>
			</section>
		</section>
	{/if}
</PageContainer>

<style>
	/* Sorting counter: wooden pigeonholes are steel trays here. */
	.counter {
		display: flex;
		flex-wrap: wrap;
		border-top: 1px solid color-mix(in oklab, var(--color-line) 15%, transparent);
		border-bottom: 1px solid color-mix(in oklab, var(--color-line) 15%, transparent);
	}
	.bin {
		display: flex;
		min-width: 7.5rem;
		min-height: 2.5rem;
		flex: 1;
		align-items: center;
		gap: 0.5rem;
		border-right: 1px solid color-mix(in oklab, var(--color-line) 10%, transparent);
		padding: 0.4rem 0.75rem;
		font-family: var(--font-mono);
		font-size: 10px;
		font-weight: 600;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--color-fg-muted);
		transition:
			background-color 150ms ease,
			color 150ms ease;
	}
	.bin:last-child {
		border-right: 0;
	}
	.bin:hover {
		background: color-mix(in oklab, var(--color-fg) 4%, transparent);
		color: var(--color-fg);
	}
	.bin-open {
		background: var(--color-surface-2);
		color: var(--color-fg);
		box-shadow: inset 0 -2px 0 var(--color-primary);
	}
	.bin-count {
		margin-left: auto;
		font-variant-numeric: tabular-nums;
		opacity: 0.7;
	}

	/* Day dividers on the mail pile. */
	.mail-day {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
		padding: 0.1rem 0.25rem;
		font-family: var(--font-mono);
		font-size: 9px;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: var(--color-fg-muted);
	}
	.mail-day-count {
		font-weight: 700;
		color: var(--color-primary-fg);
	}
	.mail-list {
		border-top: 1px solid color-mix(in oklab, var(--color-line) 15%, transparent);
	}
	.mail-list > li + li {
		border-top: 1px solid color-mix(in oklab, var(--color-line) 10%, transparent);
	}

	/* An envelope: folded flap, seal, address and postage. */
	.envelope {
		position: relative;
		display: flex;
		cursor: pointer;
		list-style: none;
		align-items: flex-start;
		gap: 0.75rem;
		padding: 1.4rem 0.5rem 0.7rem;
		overflow: hidden;
	}
	.envelope::before {
		content: "";
		position: absolute;
		inset: 0 0 auto 0;
		height: 1.4rem;
		background: color-mix(in oklab, var(--color-line) 6%, transparent);
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		pointer-events: none;
	}
	.envelope:hover {
		background: color-mix(in oklab, var(--color-fg) 3%, transparent);
	}

	/* Postage stamp: the DTG in a perforated block. */
	.stamp-block {
		display: flex;
		width: 2.7rem;
		flex: none;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.1rem;
		border: 1px dashed color-mix(in oklab, var(--color-primary) 55%, transparent);
		padding: 0.25rem 0;
		font-family: var(--font-mono);
		line-height: 1.15;
		color: var(--color-primary-fg);
		transform: rotate(1deg);
	}
	.stamp-block-read {
		border-color: color-mix(in oklab, var(--color-line) 30%, transparent);
		color: var(--color-fg-muted);
	}
	.stamp-block-date {
		font-size: 8px;
		letter-spacing: 0.08em;
	}
	.stamp-block-time {
		font-size: 10px;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	/* Unread mail: a small wax seal instead of a dot. */
	.seal {
		position: relative;
		display: block;
		width: 0.85rem;
		height: 0.85rem;
		border-radius: 46% 54% 52% 48% / 52% 45% 55% 48%;
		background: color-mix(in oklab, var(--color-primary) 78%, var(--color-base-100));
		box-shadow:
			inset 0 0 0 2px color-mix(in oklab, var(--color-primary) 45%, transparent),
			0 0 6px color-mix(in oklab, var(--color-primary) 35%, transparent);
	}
	.seal::after {
		content: "";
		position: absolute;
		inset: 3px;
		border-radius: 50%;
		border: 1px solid rgb(255 255 255 / 0.4);
	}

	/* Rubber-stamped notice type on each envelope. */
	.type-stamp {
		display: inline-block;
		border: 1px solid color-mix(in oklab, var(--color-fg-muted) 55%, transparent);
		padding: 0 0.3rem;
		font-family: var(--font-mono);
		font-size: 9px;
		line-height: 1.5;
		letter-spacing: 0.16em;
		text-transform: uppercase;
		color: var(--color-fg-muted);
		transform: rotate(-1.5deg);
		transform-origin: left center;
	}
	.type-stamp-live {
		color: var(--color-primary-fg);
		border-color: color-mix(in oklab, var(--color-primary) 55%, transparent);
	}

	/* Dispatch board: slips pinned to a steel notice board. */
	.board {
		border: 1px solid color-mix(in oklab, var(--color-line) 15%, transparent);
		background:
			repeating-linear-gradient(
				0deg,
				transparent 0 31px,
				color-mix(in oklab, var(--color-line) 5%, transparent) 31px 32px
			),
			var(--color-surface-2);
		padding: 1rem 0.65rem 0.65rem;
	}
	.slip {
		position: relative;
	}
	.slip + .slip {
		margin-top: 1.1rem;
	}
	.slip:nth-child(odd) {
		transform: rotate(-0.45deg);
	}
	.slip:nth-child(even) {
		transform: rotate(0.35deg);
	}
	.pin {
		position: absolute;
		top: -0.28rem;
		left: 50%;
		z-index: 1;
		width: 0.55rem;
		height: 0.55rem;
		transform: translateX(-50%);
		border-radius: 50%;
		background: var(--color-primary);
		box-shadow:
			0 1px 2px rgb(0 0 0 / 0.45),
			inset -1px -1px 1px rgb(0 0 0 / 0.35),
			inset 1px 1px 1px rgb(255 255 255 / 0.35);
	}

	/* Dispatch slips: ink stamps on paper. */
	.dispatch-live {
		--stamp-tilt: -4deg;
	}
	.dispatch-revoked {
		--stamp-tilt: 3deg;
		opacity: 0.5;
		text-decoration: line-through;
		text-decoration-thickness: 2px;
	}

	/* Telegram paper: pale yellow with faint ruled lines. */
	.telegram {
		background:
			repeating-linear-gradient(180deg, transparent 0 23px, rgba(43, 33, 20, 0.06) 23px 24px),
			linear-gradient(160deg, #f3e7bf 0%, #e9dba9 100%);
	}

	/* The sender link sits on paper, so it takes ink colours. */
	.telegram-sender :global(span) {
		color: #2b2114;
	}
	.telegram-sender :global(a:hover span) {
		color: #8a5a00;
	}

	/* Telegraph blank: a printed form, ruled for handwriting. */
	.telegram-form {
		font-family: var(--font-mono);
	}
	.telegram-row {
		display: flex;
		align-items: center;
		border-bottom: 1px solid color-mix(in oklab, var(--color-ink) 25%, transparent);
	}
	.telegram-label {
		display: flex;
		width: 4.75rem;
		flex: none;
		align-self: stretch;
		align-items: center;
		border-right: 1px solid color-mix(in oklab, var(--color-ink) 25%, transparent);
		padding: 0 0.75rem;
		font-size: 9px;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		color: color-mix(in oklab, var(--color-ink) 65%, var(--color-paper));
	}
	.telegram-input {
		width: 100%;
		border: 0;
		background: transparent;
		padding: 0.5rem 0.75rem;
		font: inherit;
		font-size: 0.8rem;
		color: var(--color-ink);
		outline: none;
	}
	.telegram-input::placeholder,
	.telegram-body::placeholder {
		color: color-mix(in oklab, var(--color-ink) 40%, var(--color-paper));
	}
	.telegram-input:focus,
	.telegram-body:focus {
		background: rgb(0 0 0 / 0.03);
	}
	.telegram-body {
		width: 100%;
		resize: vertical;
		border: 0;
		background: repeating-linear-gradient(180deg, transparent 0 23px, rgb(34 37 44 / 0.1) 23px 24px);
		background-attachment: local;
		padding: 0.25rem 0.75rem;
		font: inherit;
		font-size: 0.8rem;
		line-height: 24px;
		color: var(--color-ink);
		outline: none;
	}
	.telegram-check {
		display: inline-flex;
		min-height: 2.5rem;
		align-items: center;
		gap: 0.3rem;
		border: 1px solid color-mix(in oklab, var(--color-ink) 40%, transparent);
		padding: 0.35rem 0.6rem;
		font-family: var(--font-mono);
		font-size: 9px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: color-mix(in oklab, var(--color-ink) 70%, var(--color-paper));
		transition:
			background-color 150ms ease,
			color 150ms ease;
	}
	.telegram-check[aria-pressed="true"] {
		background: var(--color-ink);
		color: var(--color-paper);
	}
	.telegram-check:disabled {
		opacity: 0.5;
	}
</style>
