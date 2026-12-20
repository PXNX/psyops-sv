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
	import Badge from "#lib/component/ui/Badge.svelte";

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
						<ul class="panel rounded-sm divide-y divide-line/10 overflow-hidden">
							{#each group.messages as message (message.id)}
								<li>
									<details class="group" ontoggle={(e) => onOpen(e, message.id, message.isRead)}>
										<summary
											class="flex cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-surface-7 transition-colors"
										>
											<span
												class={[
													"size-2 shrink-0 rounded-full",
													message.isRead ? "bg-transparent" : "bg-primary shadow-[0_0_6px_var(--color-primary)]"
												]}
												aria-hidden="true"
											></span>
											<span class="min-w-0 flex-1">
												<span
													class={["block truncate text-sm", message.isRead ? "text-fg-soft" : "font-semibold text-fg"]}
												>
													{message.subject}
												</span>
												<span class="block truncate text-xs text-fg-muted">
													{typeLabel[message.messageType] ?? "Notice"}{#if message.sender?.profile?.name}
														· {message.sender.profile.name}{/if}
												</span>
											</span>
											<time
												class="shrink-0 text-[11px] text-fg-muted data"
												datetime={new Date(message.sentAt).toISOString()}
											>
												{formatDateTime(message.sentAt)}
											</time>
											{#if !message.isRead}<span class="sr-only">Unread</span>{/if}
										</summary>
										<div class="px-4 pb-4 pl-9 text-sm leading-relaxed text-fg-soft whitespace-pre-wrap break-words">
											{message.content}
											{#if message.href}
												<div class="mt-3 whitespace-normal">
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
				<ul class="space-y-2">
					{#each orders as order (order.id)}
						{const meta = $derived(orderMeta[order.broadcastType])}
						<li class={["rounded-sm border-l-4 bg-surface-2 px-4 py-3", meta.accent, !order.isActive && "opacity-70"]}>
							<div class="flex items-center gap-2">
								<meta.icon class="size-4 shrink-0 {meta.text}" />
								<span class="min-w-0 truncate text-[10px] font-bold uppercase tracking-[0.2em] {meta.text}">
									{meta.label}{order.scopeName ? ` · ${order.scopeName}` : ""}
								</span>
								<span class="ml-auto shrink-0">
									{#if order.isActive}<Badge tone="amber">Active</Badge>{:else}<Badge tone="neutral">
											Revoked
										</Badge>{/if}
								</span>
							</div>
							<h3 class="mt-1.5 font-bold text-fg break-words">{order.title}</h3>
							<p class="mt-1 text-sm text-fg-soft whitespace-pre-wrap break-words">{order.content}</p>
							<p class="mt-2 font-mono text-xs text-fg-muted">
								{order.issuerName ?? "Unknown"} · {formatDateTime(order.createdAt)}
							</p>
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
		<section class="panel rounded-sm overflow-hidden animate-rise-in" style:--rise-delay="80ms">
			<div
				class="px-4 py-2 border-b border-line/15 bg-surface-0/50 font-mono text-[10px] uppercase tracking-[0.3em] text-fg-muted"
			>
				New telegram
			</div>

			<form
				method="POST"
				action="?/{actionByType[broadcastType]}"
				class="p-4 sm:p-5 space-y-4"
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
				{#if availableTypes.length > 1}
					<div>
						<span class="field-label">To</span>
						<div class="flex flex-wrap gap-2">
							{#if data.canBroadcastState}
								<Button
									type="button"
									grow
									size="sm"
									variant={broadcastType === "state" ? "soft-purple" : "subtle"}
									icon={FluentBuildingGovernment20Filled}
									onclick={() => (broadcastType = "state")}
								>
									State
								</Button>
							{/if}
							{#if data.canBroadcastParty}
								<Button
									type="button"
									grow
									size="sm"
									variant={broadcastType === "party" ? "soft-emerald" : "subtle"}
									icon={FluentPeople20Filled}
									onclick={() => (broadcastType = "party")}
								>
									Party
								</Button>
							{/if}
							{#if data.canBroadcastBloc}
								<Button
									type="button"
									grow
									size="sm"
									variant={broadcastType === "bloc" ? "soft-blue" : "subtle"}
									icon={FluentFlag20Filled}
									onclick={() => (broadcastType = "bloc")}
								>
									Bloc
								</Button>
							{/if}
						</div>
					</div>
				{:else}
					<p class="text-xs font-mono uppercase tracking-[0.2em] text-fg-muted">To: {recipients[broadcastType]}</p>
				{/if}

				<div>
					<label class="field-label" for="broadcast-subject">Subject</label>
					<input
						id="broadcast-subject"
						type="text"
						name="subject"
						bind:value={broadcastSubject}
						maxlength="200"
						class="field-control w-full rounded-sm px-3 py-2.5 font-mono"
						required
						disabled={isSubmitting}
					/>
				</div>

				<div>
					<label class="field-label" for="broadcast-content">Message</label>
					<textarea
						id="broadcast-content"
						name="content"
						bind:value={broadcastContent}
						rows="7"
						maxlength="2000"
						class="field-control w-full rounded-sm px-3 py-2.5 font-mono"
						required
						disabled={isSubmitting}></textarea>
					<p class="field-hint font-mono text-right">{broadcastContent.length}/2000</p>
				</div>

				{#if form?.error}
					<div class="bg-red-600/10 border border-red-500/30 text-red-300 rounded-sm p-4 flex items-center gap-3">
						<FluentWarning20Filled class="size-5 shrink-0" />
						<p class="text-sm">{form.error}</p>
					</div>
				{/if}

				<Button
					type="submit"
					variant="primary"
					block
					icon={FluentSend20Filled}
					loading={isSubmitting}
					disabled={isSubmitting || !broadcastSubject || !broadcastContent}
				>
					Send telegram
				</Button>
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
</style>
