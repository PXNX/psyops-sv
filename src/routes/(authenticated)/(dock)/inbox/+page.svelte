<!-- src/routes/(authenticated)/(dock)/inbox/+page.svelte -->
<!-- Personal messages, the orders log from the player's chain of command, and
     for leaders a telegraph office: broadcasts on the wire and a blank to send one. -->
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

	// A kind gets a chip when it has messages, or when it is selected so a
	// shared URL keeps showing the chip it filtered by.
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

	const chipClass = (active: boolean) =>
		[
			"press-spring inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-xs font-medium",
			active
				? "border-primary/50 bg-primary/15 text-primary-fg"
				: "border-line/15 bg-surface-4 text-fg-muted hover:border-line/30 hover:text-fg-soft"
		].join(" ");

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
		system: { label: "System", icon: FluentMegaphone20Filled, accent: "border-red-500", text: "text-red-300" },
		state: {
			label: "State",
			icon: FluentBuildingGovernment20Filled,
			accent: "border-politics",
			text: "text-politics-fg"
		},
		party: { label: "Party", icon: FluentPeople20Filled, accent: "border-positive", text: "text-positive-fg" },
		bloc: { label: "Bloc", icon: FluentFlag20Filled, accent: "border-friendly", text: "text-friendly-fg" }
	} as const;
</script>

<PageContainer maxWidth="3xl">
	<PageHeader title="Inbox" icon={FluentMail20Filled} />

	<section class="space-y-3 animate-rise-in" aria-labelledby="inbox-messages">
		<div class="flex items-center gap-3">
			<h2 id="inbox-messages" class="section-title">Messages</h2>
			<span class="text-xs text-fg-muted">{unreadCount} unread</span>
			{#if unreadCount > 0}
				<form method="POST" action={markAllAction} use:enhance class="ml-auto">
					<Button type="submit" variant="subtle" size="xs" icon={FluentCheckmark20Filled}>Mark all read</Button>
				</form>
			{/if}
		</div>

		<!-- Filter chips are links: the state sits in ?filter= and ?unread=1. -->
		<div class="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter messages">
			<a
				href={inboxHref("all", data.unreadOnly)}
				class={chipClass(data.filter === "all")}
				aria-current={data.filter === "all" ? "page" : undefined}
			>
				All <span class="data text-[10px] opacity-70">{data.counts.all}</span>
			</a>
			<a
				href={inboxHref(data.filter, !data.unreadOnly)}
				class={chipClass(data.unreadOnly)}
				aria-current={data.unreadOnly ? "true" : undefined}
				title={data.unreadOnly ? "Show read messages too" : "Only show unread messages"}
			>
				Unread <span class="data text-[10px] opacity-70">{data.counts.unread}</span>
			</a>
			{#each filterChips as kind (kind.id)}
				<a
					href={inboxHref(kind.id, data.unreadOnly)}
					class={chipClass(data.filter === kind.id)}
					aria-current={data.filter === kind.id ? "page" : undefined}
				>
					{kind.label}
					<span class="data text-[10px] opacity-70">
						{data.unreadOnly ? data.counts.unreadByKind[kind.id] : data.counts.byKind[kind.id]}
					</span>
				</a>
			{/each}
		</div>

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
			<div class="space-y-4">
				{#each data.groups as group (group.key)}
					<section class="space-y-1.5" aria-labelledby={"day-{group.key}"}>
						<h3
							id={"day-{group.key}"}
							class="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-fg-muted"
						>
							{group.label}
							{#if group.unread > 0}
								<span
									class="rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold tracking-normal text-primary-fg"
								>
									{group.unread} unread
								</span>
							{/if}
						</h3>
						<ul class="divide-y divide-line/10 border-y border-line/15">
							{#each group.messages as message (message.id)}
								<li>
									<details class="group" ontoggle={(e) => onOpen(e, message.id, message.isRead)}>
										<summary
											class="flex cursor-pointer list-none items-start gap-3 px-2 py-3 transition-colors hover:bg-fg/[0.03] {message.isRead
												? ''
												: 'bg-fg/[0.02]'}"
										>
											<!-- Wax seal for unread mail -->
											<span class="mt-0.5 grid w-5 shrink-0 place-items-center" aria-hidden="true">
												{#if message.isRead}
													<span class="size-1.5 rounded-full border border-line/40"></span>
												{:else}
													<span class="seal"></span>
												{/if}
											</span>
											<span class="min-w-0 flex-1">
												<span class="flex items-baseline gap-2">
													<span
														class="min-w-0 flex-1 truncate text-sm {message.isRead
															? 'text-fg-soft'
															: 'font-semibold text-fg'}"
													>
														{message.subject}
													</span>
													<time
														class="shrink-0 font-mono text-[10px] tabular-nums text-fg-muted"
														datetime={new Date(message.sentAt).toISOString()}
													>
														{formatDateTime(message.sentAt)}
													</time>
												</span>
												<span class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
													<span class="type-stamp {message.isRead ? '' : 'type-stamp--live'}">
														{typeLabel[message.messageType] ?? "Notice"}
													</span>
													{#if message.sender?.profile?.name}
														<span class="truncate text-[11px] text-fg-muted">
															from {message.sender.profile.name}
														</span>
													{/if}
													{#if !message.isRead}<span class="sr-only">Unread</span>{/if}
												</span>
											</span>
										</summary>
										<div
											class="border-t border-dashed border-line/10 px-4 pb-4 pl-10 font-serif text-[15px] leading-relaxed text-fg-soft whitespace-pre-wrap break-words"
										>
											<div class="pt-2">{message.content}</div>
											{#if message.href}
												<div class="mt-3 whitespace-normal font-sans">
													<Button href={message.href} variant="subtle" size="xs">
														{message.messageType === "state_broadcast" ? "Open state page" : "Open party page"}
													</Button>
												</div>
											{/if}
										</div>
									</details>
								</li>
							{/each}
						</ul>
					</section>
				{/each}
			</div>
			{#if data.truncated}
				<p class="text-xs text-fg-muted">
					Showing the newest {data.messages.length} messages. Narrow the filter to see older ones.
				</p>
			{/if}
		{/if}
	</section>

	<section id="orders" class="mt-6 space-y-2 scroll-mt-4" aria-labelledby="inbox-orders">
		<h2 id="inbox-orders" class="section-title flex items-center gap-2">
			<FluentMegaphone20Filled class="size-4" /> Orders
		</h2>
		{#await data.orders}
			<div class="space-y-2" aria-label="Loading orders">
				{#each [0, 1] as i (i)}<div class="h-20 rounded-sm bg-surface-2 animate-pulse"></div>{/each}
			</div>
		{:then orders}
			{#if orders.length === 0}
				<p class="panel-muted rounded-sm p-6 text-center text-sm text-fg-muted">
					No orders yet. Broadcasts from your state, party and bloc arrive here.
				</p>
			{:else}
				<ul class="space-y-3">
					{#each orders as order (order.id)}
						{const meta = $derived(orderMeta[order.broadcastType])}
						<li>
							<!-- A dispatch slip: paper stock, typed header, stamped status -->
							<article class="paper relative overflow-hidden rounded-[2px] px-4 py-3">
								<div
									class="flex items-center gap-2 border-b border-ink/25 pb-1 font-mono text-[9px] uppercase tracking-[0.18em] text-fg-muted"
								>
									<meta.icon class="size-3.5 shrink-0" />
									<span class="min-w-0 truncate">
										Dispatch · {meta.label}{order.scopeName ? ` · ${order.scopeName}` : ""}
									</span>
									<span class="ml-auto shrink-0">No. {String(order.id).padStart(4, "0")}</span>
								</div>
								<h3 class="mt-2 font-serif text-lg leading-snug text-fg break-words">{order.title}</h3>
								<p class="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed text-fg-soft break-words">
									{order.content}
								</p>
								<div class="mt-2 flex flex-wrap items-end gap-2 border-t border-dashed border-ink/25 pt-1.5">
									<span class="min-w-0 flex-1 font-mono text-[9px] uppercase tracking-[0.14em] text-fg-muted">
										Issued by {order.issuerName ?? "Unknown"} · {formatDateTime(order.createdAt)}
									</span>
									<span class="stamp shrink-0 {order.isActive ? 'dispatch-live' : 'dispatch-revoked'}">
										{order.isActive ? "Active" : "Revoked"}
									</span>
								</div>
							</article>
						</li>
					{/each}
				</ul>
			{/if}
		{:catch}
			<p class="text-sm text-fg-muted">Orders could not be loaded.</p>
		{/await}
	</section>

	{#if data.canBroadcastState || data.canBroadcastParty || data.canBroadcastBloc}
		<h2 class="section-title mt-6 flex items-center gap-2">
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
					class="flex items-center gap-2 px-4 py-2 border-b-2 border-[#2b2114]/70 font-mono text-[10px] font-bold uppercase tracking-[0.3em]"
				>
					<Icon class="size-4" />
					<span>Telegram</span>
					<span class="ml-auto tracking-normal font-normal">{formatDateTime(t.b.createdAt)}</span>
				</header>
				<div class="px-4 py-3 font-mono uppercase">
					<p class="text-[10px] tracking-[0.2em] text-[#2b2114]/60">To: {recipients[t.kind]}</p>
					<h2 class="mt-1 text-base font-bold break-words">{t.b.title}</h2>
					<p class="mt-2 text-sm leading-relaxed whitespace-pre-wrap break-words">{t.b.content} STOP</p>
				</div>
				<footer class="flex items-center gap-3 px-4 py-2 border-t border-dashed border-[#2b2114]/30">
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
	{/if}
</PageContainer>

<style>
	/* Telegram form paper: pale yellow with faint ruled lines. */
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
	.type-stamp--live {
		color: var(--color-primary-fg);
		border-color: color-mix(in oklab, var(--color-primary) 55%, transparent);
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
		align-items: center;
		gap: 0.3rem;
		border: 1px solid color-mix(in oklab, var(--color-ink) 40%, transparent);
		padding: 0.1rem 0.45rem;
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
