<!-- A floating aide-de-camp: a short briefing on what needs attention and a
     "while you were away" digest from the shared activity log. -->
<script lang="ts">
	import EmojiHelmet from "~icons/fluent-emoji/military-helmet";
	import { fly, fade } from "svelte/transition";
	import FluentChatSparkle20Filled from "~icons/fluent/chat-sparkle-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import FluentArrowRight20Filled from "~icons/fluent/arrow-right-20-filled";
	import FluentMail20Filled from "~icons/fluent/mail-20-filled";
	import FluentNews20Filled from "~icons/fluent/news-20-filled";
	import { awayHeading, awayTimeLabel } from "#lib/utils/aide.js";

	type Suggestion = { id: string; title: string; detail: string; href: string };
	type AwayEntry = { kind: string; summary: string; at: string };
	type Briefing = {
		greeting: string;
		suggestions: Suggestion[];
		away: { since: string; entries: AwayEntry[]; messages: number; posts: number; total: number };
	};
	type AwayStatus = {
		active: boolean;
		until: string | null;
		lastDigest: { summary: string; deliveredAt: string } | null;
	};
	type FieldEvent = {
		id: number;
		eventId: string;
		title: string;
		body: string;
		choices: { id: string; label: string; outcome: string; effect?: { kind: string; amount: number; resource?: string } }[];
		createdAt: string;
	};

	let open = $state(false);
	let loading = $state(false);
	let briefing = $state<Briefing | null>(null);
	let awayStatus = $state<AwayStatus | null>(null);
	let fieldEvent = $state<FieldEvent | null>(null);
	let fieldOutcome = $state<string | null>(null);
	let settingAway = $state(false);

	async function toggle() {
		open = !open;
		if (open && !briefing) await refresh();
	}

	async function refresh() {
		loading = true;
		try {
			const [briefingRes, awayRes, eventRes] = await Promise.all([
				fetch("/api/aide"),
				fetch("/api/away"),
				fetch("/api/field-event")
			]);
			if (briefingRes.ok) briefing = (await briefingRes.json()) as Briefing;
			if (awayRes.ok) awayStatus = (await awayRes.json()) as AwayStatus;
			if (eventRes.ok) fieldEvent = ((await eventRes.json()) as { event: FieldEvent | null }).event;
		} finally {
			loading = false;
		}
	}

	async function dismiss() {
		await fetch("/api/aide", { method: "POST" });
		briefing = null;
		open = false;
	}

	async function chooseFieldEvent(choiceId: string) {
		if (!fieldEvent) return;
		settingAway = true;
		try {
			const res = await fetch("/api/field-event", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ eventId: fieldEvent.id, choiceId })
			});
			if (res.ok) {
				const result = (await res.json()) as { outcome?: string };
				fieldOutcome = result.outcome ?? "Noted.";
				fieldEvent = null;
			}
		} finally {
			settingAway = false;
		}
	}

	async function setAway(days: number | null) {
		settingAway = true;
		try {
			const res = await fetch("/api/away", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ days })
			});
			if (res.ok) {
				awayStatus = (await res.json()) as AwayStatus;
				briefing = null;
				await refresh();
			}
		} finally {
			settingAway = false;
		}
	}
</script>

<div class="aide">
	<button
		type="button"
		class="aide-btn"
		onclick={toggle}
		aria-expanded={open}
		aria-label="Open aide-de-camp briefing"
		title="Aide-de-camp"
	>
		<FluentChatSparkle20Filled class="size-5" />
		{#if briefing?.away.total}
			<span class="aide-dot" aria-hidden="true"></span>
		{/if}
	</button>

	<!-- The dock's top bar is hidden on phones, so the aide floats above the rail. -->
	<button
		type="button"
		class="aide-mobile"
		onclick={toggle}
		aria-expanded={open}
		aria-label="Open aide-de-camp briefing"
	>
		<FluentChatSparkle20Filled class="size-5" />
		{#if briefing?.away.total}
			<span class="aide-dot" aria-hidden="true"></span>
		{/if}
	</button>

	{#if open}
		<div class="aide-panel panel rounded-sm" transition:fly={{ y: 12, duration: 200 }}>
			<div class="flex items-center justify-between gap-3 px-4 py-3 border-b border-line/15">
				<div class="flex items-center gap-2">
					<EmojiHelmet class="size-5" />
					<h2 class="text-sm font-semibold text-fg">Aide-de-camp</h2>
				</div>
				<button
					type="button"
					class="text-fg-muted hover:text-fg transition-colors"
					onclick={() => (open = false)}
					aria-label="Close briefing"
				>
					<FluentDismiss20Filled class="size-4" />
				</button>
			</div>

			<div class="aide-body">
				{#if loading && !briefing}
					<div class="flex items-center justify-center py-8">
						<span class="loading loading-ring loading-sm text-primary"></span>
					</div>
				{:else if briefing}
					<p class="text-sm text-fg-soft px-4 pt-4 font-serif italic">{briefing.greeting}</p>

					{#if fieldEvent}
						<section class="mx-4 mt-3 rounded-sm border border-primary/35 bg-primary/8 p-3 space-y-2">
							<p class="text-[10px] uppercase tracking-[0.2em] text-primary-fg">Field event</p>
							<h3 class="text-sm font-semibold text-fg">{fieldEvent.title}</h3>
							<p class="text-xs text-fg-soft leading-relaxed">{fieldEvent.body}</p>
							<div class="flex flex-col gap-1.5">
								{#each fieldEvent.choices as choice (choice.id)}
									<button
										type="button"
										class="text-left rounded-sm border border-line/20 bg-surface-4/60 px-2.5 py-2 hover:border-primary/40 transition-colors disabled:opacity-50"
										disabled={settingAway}
										onclick={() => chooseFieldEvent(choice.id)}
									>
										<span class="block text-xs text-fg">{choice.label}</span>
										{#if choice.effect}
											<span class="block text-[10px] text-fg-muted">
												{choice.effect.amount > 0 ? "+" : ""}{choice.effect.amount}
												{choice.effect.kind === "resource" ? (choice.effect.resource ?? "") : choice.effect.kind}
											</span>
										{/if}
									</button>
								{/each}
							</div>
						</section>
					{:else if fieldOutcome}
						<p class="mx-4 mt-3 rounded-sm border border-positive/25 bg-positive-bg/12 px-3 py-2 text-xs text-fg-soft">
							{fieldOutcome}
						</p>
					{/if}

					{#if briefing.away.total > 0}
						<section class="px-4 pt-4 space-y-2">
							<h3 class="text-[10px] uppercase tracking-[0.2em] text-primary-fg">
								While you were away
							</h3>
							<p class="text-xs text-fg-muted">{awayHeading(briefing.away.total)}</p>
							<div class="flex items-center gap-3 text-[11px] text-fg-muted">
								<span class="flex items-center gap-1"><FluentMail20Filled class="size-3" />{briefing.away.messages} dispatches</span>
								<span class="flex items-center gap-1"><FluentNews20Filled class="size-3" />{briefing.away.posts} posts</span>
							</div>
							{#if briefing.away.entries.length}
								<ul class="space-y-1.5 border-l border-line/20 pl-3">
									{#each briefing.away.entries as entry (entry.at + entry.kind)}
										<li class="text-xs text-fg-soft">
											<span class="text-fg-muted mr-1">{awayTimeLabel(entry.at)}</span>
											{entry.summary}
										</li>
									{/each}
								</ul>
							{/if}
						</section>
					{/if}

					<section class="px-4 pt-4 pb-2 space-y-2">
						<h3 class="text-[10px] uppercase tracking-[0.2em] text-primary-fg">Next steps</h3>
						{#each briefing.suggestions as suggestion (suggestion.id)}
							<a href={suggestion.href} class="suggestion" onclick={() => (open = false)}>
								<span class="min-w-0">
									<span class="block text-xs font-medium text-fg">{suggestion.title}</span>
									<span class="block text-[11px] text-fg-muted leading-snug">{suggestion.detail}</span>
								</span>
								<FluentArrowRight20Filled class="size-4 text-fg-muted shrink-0" />
							</a>
						{/each}
					</section>

					<section class="px-4 pt-3 pb-2 space-y-2 border-t border-line/15">
						<h3 class="text-[10px] uppercase tracking-[0.2em] text-primary-fg">Away mode</h3>
						{#if awayStatus?.active}
							<p class="text-xs text-fg-soft">
								The caretaker is minding the line until {new Date(awayStatus.until!).toISOString().slice(0, 10)}.
							</p>
						{:else}
							<p class="text-xs text-fg-muted">Going offline? The caretaker finishes queued work and writes a digest.</p>
						{/if}
						<div class="flex flex-wrap gap-1.5">
							{#each [1, 7, 30] as days (days)}
								<button
									type="button"
									class="away-chip"
									disabled={settingAway}
									onclick={() => setAway(days)}
								>
									{days}d
								</button>
							{/each}
							{#if awayStatus?.active}
								<button type="button" class="away-chip" disabled={settingAway} onclick={() => setAway(null)}>
									Return now
								</button>
							{/if}
						</div>
					</section>

					<div class="px-4 pb-4 pt-2 flex justify-end">
						<button type="button" class="text-[11px] text-fg-muted hover:text-fg-soft transition-colors" onclick={dismiss}>
							Briefing complete
						</button>
					</div>
				{/if}
			</div>
		</div>
	{/if}
</div>

<style>
	@reference "../../app.css";

	.aide {
		position: relative;
	}
	.aide-btn,
	.aide-mobile {
		@apply relative grid place-items-center size-8 rounded-sm text-fg-muted hover:text-fg hover:bg-surface-7 transition-colors;
	}
	.aide-mobile {
		@apply fixed right-3 z-40 size-11 rounded-full border border-primary/40 bg-surface-3 text-primary-fg shadow-lg;
		bottom: calc(4.5rem + env(safe-area-inset-bottom));
	}
	@media (min-width: 768px) {
		.aide-mobile {
			display: none;
		}
	}
	.aide-dot {
		@apply absolute top-1 right-1 size-1.5 rounded-full bg-primary;
		box-shadow: 0 0 6px var(--color-primary);
	}
	.aide-panel {
		position: fixed;
		top: 3rem;
		right: 0.75rem;
		z-index: 60;
		width: min(22rem, calc(100vw - 1.5rem));
		max-height: min(70dvh, 34rem);
		@apply flex flex-col overflow-hidden shadow-2xl;
	}
	.aide-body {
		@apply overflow-y-auto;
	}
	.suggestion {
		@apply flex items-center justify-between gap-3 rounded-sm border border-line/15 bg-surface-4/50 px-3 py-2 transition-colors hover:border-primary/40 hover:bg-primary/8;
	}
	.away-chip {
		@apply rounded-sm border border-line/20 px-2 py-1 text-[11px] text-fg-soft transition-colors hover:border-primary/40 hover:text-primary-fg disabled:opacity-50;
	}

	@media (min-width: 768px) {
		.aide-panel {
			top: 2.75rem;
			right: 1rem;
		}
	}
</style>
