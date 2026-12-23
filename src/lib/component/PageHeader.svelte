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

<div class="space-y-3 {className}">
	{#if backHref}
		<BackLink href={backHref} label={backLabel} class="-ml-3" />
	{/if}
	<div class="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
		<div class="min-w-0">
			{#if kicker}
				<p class="text-[10px] font-bold uppercase tracking-[0.22em] text-fg-faint">{kicker}</p>
			{/if}
			<h1 class="font-serif text-3xl font-bold text-heading flex items-center gap-3 flex-wrap">
				{#if Icon}
					<Icon class="size-7 shrink-0 text-primary {entrance ? 'animate-pop-in' : ''}" />
				{/if}
				<span class="break-words">{title}</span>
			</h1>
			{#if subtitle}
				<p class="text-fg-muted mt-1">{subtitle}</p>
			{/if}
		</div>
		<div class="flex shrink-0 flex-wrap items-center gap-2">
			<!-- Other players looking at the same page; nothing while alone. -->
			<PresenceStack topic={pageTopic(page.url.pathname)} label="here" selfId={page.data.account?.id ?? null} />
			{@render actions?.()}
		</div>
	</div>
	<!-- Brass trim under the title bar; draws itself in on arrival. -->
	<div
		class="h-0.5 bg-gradient-to-r from-primary/80 via-line/30 to-transparent {entrance ? 'animate-trim-draw' : ''}"
	></div>
</div>
