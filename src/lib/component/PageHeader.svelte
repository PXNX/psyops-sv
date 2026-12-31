<script lang="ts">
	import { untrack } from "svelte";
	import { get } from "svelte/store";
	import type { Snippet, Component } from "svelte";
	import { page } from "$app/state";
	import PresenceStack from "./live/PresenceStack.svelte";
	import { pageTopic } from "#lib/config/game/live.config.js";
	import BackLink from "./ui/BackLink.svelte";
	import { viewTransitionActive } from "#lib/utils/motion.js";

	interface Props {
		title: string;
		subtitle?: string;
		/** Small uppercase eyebrow above the title, e.g. the section name. */
		kicker?: string;
		icon?: Component;
		/** Renders a "← label" link above the title (e.g. back to the parent entity). */
		backHref?: string;
		backLabel?: string;
		actions?: Snippet;
		class?: string;
		/** Skip the entrance animations (already inside a view transition, or testing). */
		animate?: boolean;
		/** Browser tab title. Defaults to `title`; pass false when the page sets its own <title>. */
		documentTitle?: string | false;
	}

	let {
		title,
		subtitle,
		kicker,
		icon: Icon,
		backHref,
		backLabel = "Back",
		actions,
		class: className = "",
		animate = true,
		documentTitle
	}: Props = $props();

	const tabTitle = $derived(documentTitle === false ? null : `${documentTitle ?? title} · PsyOps`);

	// Read once at mount: entrance animations must not run inside a view
	// transition snapshot (see lib/utils/motion.ts).
	const entrance = untrack(() => animate) && !get(viewTransitionActive);
</script>

<svelte:head>
	{#if tabTitle}
		<title>{tabTitle}</title>
	{/if}
</svelte:head>

<header class="space-y-3 {className}">
	{#if backHref}
		<BackLink href={backHref} label={backLabel} class="-ml-3" />
	{/if}
	<div class="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
		<div class="min-w-0">
			{#if kicker}
				<p
					class="flex items-center gap-2 font-mono text-[10px] font-semibold tracking-[0.22em] text-fg-faint uppercase"
				>
					<span class="h-px w-5 bg-primary/70" aria-hidden="true"></span>
					{kicker}
				</p>
			{/if}
			<div class="mt-1.5 flex items-start gap-3">
				{#if Icon}
					<span
						class="mt-0.5 grid size-10 shrink-0 place-items-center rounded-sm border border-primary/25 bg-primary/10 {entrance
							? 'animate-pop-in'
							: ''}"
					>
						<Icon class="size-6 text-primary-fg" />
					</span>
				{/if}
				<div class="min-w-0">
					<h1 class="font-serif text-3xl leading-tight font-bold text-heading sm:text-4xl">
						<span class="break-words">{title}</span>
					</h1>
					{#if subtitle}
						<p class="mt-1.5 max-w-2xl text-sm text-fg-muted sm:text-[15px]">{subtitle}</p>
					{/if}
				</div>
			</div>
		</div>
		<div class="flex shrink-0 flex-wrap items-center gap-2 lg:justify-end">
			<!-- Other players looking at the same page; nothing while alone. -->
			<PresenceStack topic={pageTopic(page.url.pathname)} label="here" selfId={page.data.account?.id ?? null} />
			{@render actions?.()}
		</div>
	</div>
	<!-- A rule under the masthead; the signal segment draws itself in on arrival. -->
	<div class="h-px w-full overflow-hidden bg-line/15" aria-hidden="true">
		<div
			class="h-full w-1/2 bg-gradient-to-r from-primary via-primary/50 to-transparent {entrance
				? 'animate-trim-draw'
				: ''}"
		></div>
	</div>
</header>
