<!-- The player's rank in the top bar. Opens the day's directives over any page,
     floats what was just earned, and reads out a promotion. -->
<script lang="ts">
	import FluentDismiss from "~icons/fluent/dismiss-16-filled";
	import { afterNavigate } from "$app/navigation";
	import { fly, scale } from "svelte/transition";
	import { backOut } from "svelte/easing";
	import { prefersReducedMotion } from "svelte/motion";
	import {
		CAREER,
		CAREER_RANKS,
		type CareerNews,
		type CareerRank,
		type CareerView,
		liveTopic,
		standingFor,
		xpForLevel
	} from "#lib/config/index.js";
	import { onLive, refreshSoon } from "#lib/live.svelte.js";
	import { feedback } from "#lib/utils/feedback.js";
	import Directives from "./Directives.svelte";
	import RankInsignia from "./RankInsignia.svelte";
	import RankRing from "./RankRing.svelte";

	const { career, selfId, name }: { career: CareerView; selfId: string; name: string } = $props();

	// The live line is ahead of the loaded number until the shell reloads.
	let heard = $state(0);
	const standing = $derived(standingFor(Math.max(heard, career.xp)));
	const waiting = $derived(
		career.directives.filter(({ progress, goal, claimed }) => progress >= goal && !claimed).length +
			(career.effort?.complete && !career.effort.claimed && career.effort.share >= CAREER.EFFORT_SHARE ? 1 : 0)
	);

	let floats = $state.raw<{ id: number; xp: number; label: string; ready?: string }[]>([]);
	let nextFloat = 0;
	let promotion = $state.raw<CareerRank | null>(null);
	let promotionTimer: ReturnType<typeof setTimeout> | undefined;

	onLive(
		() => liveTopic.user(selfId),
		(event) => {
			if (event.kind !== "career") return;
			const news = event.data as unknown as CareerNews;
			heard = Math.max(heard, news.total);
			refreshSoon("app:shell");
			if (news.xp > 0) {
				const id = nextFloat++;
				floats = [...floats.slice(-2), { id, xp: news.xp, label: news.label, ready: news.ready }];
				setTimeout(() => (floats = floats.filter((entry) => entry.id !== id)), news.ready ? 4_500 : 2_600);
			}
			if (news.promotedTo) {
				promotion = CAREER_RANKS.find((rank) => rank.label === news.promotedTo) ?? null;
				feedback("win");
				clearTimeout(promotionTimer);
				promotionTimer = setTimeout(() => (promotion = null), 6_000);
			}
		}
	);

	let panel = $state<HTMLElement>();
	const close = () => panel?.hidePopover();
	afterNavigate(close);
	const still = $derived(prefersReducedMotion.current);
</script>

<div class="relative">
	<button
		type="button"
		popovertarget="career-panel"
		class="press-spring flex min-h-10 items-center gap-2 rounded-sm px-1 transition-colors hover:bg-surface-7"
		aria-label="{standing.rank.label}, level {standing.level}{waiting
			? `, ${waiting} to collect`
			: ''}. Open directives"
		title="{standing.rank.label} · level {standing.level}"
	>
		<span class="relative">
			<RankRing {standing} class="size-8" />
			{#if waiting > 0}
				<span
					class="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-primary ring-2 ring-surface-2"
					aria-hidden="true"
				></span>
			{/if}
		</span>
		<span class="hidden text-left leading-tight lg:block">
			<span class="block text-xs font-semibold text-fg">{standing.rank.label}</span>
			<span class="data block text-[10px] text-fg-muted">Level {standing.level}</span>
		</span>
	</button>

	<div
		class="pointer-events-none absolute top-full right-0 z-[70] mt-1 flex w-max flex-col items-end gap-1"
		role="status"
	>
		{#each floats as float (float.id)}
			<span
				class="flex items-center gap-2 rounded-sm border border-primary/40 bg-surface-2 px-2.5 py-1 text-xs shadow-lg"
				in:fly={{ y: still ? 0 : 14, duration: 220, easing: backOut }}
				out:fly={{ y: still ? 0 : -14, duration: 260 }}
			>
				<span class="data font-bold text-primary-fg">+{float.xp} XP</span>
				<span class="text-fg-soft">{float.ready ? `Ready to collect: ${float.ready}` : float.label}</span>
			</span>
		{/each}
	</div>
</div>

<div
	bind:this={panel}
	id="career-panel"
	popover
	class="career-panel panel"
	role="dialog"
	aria-label="Career and directives"
>
	<div class="flex items-center gap-3 border-b border-line/15 bg-surface-2/60 p-4">
		<RankRing {standing} class="size-14" />
		<div class="min-w-0 flex-1">
			<p class="font-serif text-lg leading-tight text-heading">{standing.rank.label}</p>
			<p class="data text-xs text-fg-muted">
				Level {standing.level} · {standing.into.toLocaleString()} / {standing.span.toLocaleString()} XP
			</p>
			{#if standing.next}
				<p class="mt-0.5 text-[11px] text-fg-muted">
					{(xpForLevel(standing.next.from) - standing.xp).toLocaleString()} XP to {standing.next.label}
				</p>
			{/if}
		</div>
		<button type="button" class="tap-target self-start text-fg-muted hover:text-fg" onclick={close} aria-label="Close">
			<FluentDismiss class="size-4" />
		</button>
	</div>
	<div class="p-4">
		<Directives {career} onnavigate={close} />
	</div>
</div>

{#if promotion}
	<div
		class="paper fixed bottom-20 left-1/2 z-[80] w-[min(20rem,calc(100vw-2rem))] -translate-x-1/2 p-4 text-center shadow-2xl md:bottom-12"
		role="status"
		in:fly={{ y: still ? 0 : 60, duration: 420, easing: backOut }}
		out:fly={{ y: still ? 0 : 40, duration: 220 }}
	>
		<button
			type="button"
			class="tap-target absolute top-2 right-2"
			onclick={() => (promotion = null)}
			aria-label="Dismiss the promotion"
		>
			<FluentDismiss class="size-4" />
		</button>
		<p class="font-mono text-[10px] tracking-[0.28em] uppercase opacity-70">Order of promotion</p>
		<div class="mx-auto my-2 w-fit" in:scale={{ start: still ? 1 : 2.2, duration: 380, delay: 260 }}>
			<RankInsignia insignia={promotion.insignia} class="size-12" />
		</div>
		<p class="font-serif text-lg leading-tight">{name} is promoted to {promotion.label}</p>
		<span class="stamp animate-stamp mt-3 inline-block" style="animation-delay: 0.6s">Confirmed</span>
	</div>
{/if}

<style>
	@reference "../../../app.css";

	.career-panel {
		position: fixed;
		inset: 3.25rem 0.75rem auto auto;
		margin: 0;
		width: min(23rem, calc(100vw - 1.5rem));
		max-height: min(80dvh, 40rem);
		overflow-y: auto;
		color: inherit;
		@apply rounded-sm p-0 shadow-2xl;
	}
	@media (prefers-reduced-motion: no-preference) {
		.career-panel {
			opacity: 0;
			translate: 0 -8px;
			transition:
				opacity 0.18s ease-out,
				translate 0.18s ease-out,
				overlay 0.18s allow-discrete,
				display 0.18s allow-discrete;
		}
		.career-panel:popover-open {
			opacity: 1;
			translate: 0 0;
			@starting-style {
				opacity: 0;
				translate: 0 -8px;
			}
		}
	}
</style>
