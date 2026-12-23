<!-- A group's daily roll call: one place per signature that is needed. Places
     fill as members sign in, live for everyone on the page, and when the last
     one is taken everybody present is paid. -->
<script lang="ts">
	import { onMount } from "svelte";
	import FluentFire from "~icons/fluent/fire-16-filled";
	import FluentSignature from "~icons/fluent/signature-20-filled";
	import FluentCheckmark from "~icons/fluent/checkmark-20-filled";
	import { CAREER_KINDS, liveTopic, type MusterGroupKind, type MusterView } from "#lib/config/index.js";
	import { onLive } from "#lib/live.svelte.js";
	import { toast } from "#lib/ui/toast.svelte.js";
	import { celebrate } from "#lib/utils/celebrate.js";
	import { feedback } from "#lib/utils/feedback.js";
	import Avatar from "./Avatar.svelte";

	interface Props {
		kind: MusterGroupKind;
		id: number;
		class?: string;
	}
	const { kind, id, class: className = "" }: Props = $props();

	let view = $state.raw<MusterView | null>(null);
	let failed = $state(false);
	let signing = $state(false);
	let root = $state<HTMLElement>();

	const group = $derived(`${kind}:${id}`);
	const missing = $derived(view ? Math.max(0, view.goal - view.present) : 0);
	const extra = $derived(view ? Math.max(0, view.present - view.goal) : 0);

	/** `group` may change while an answer is on its way: a late one is dropped. */
	async function ask(init?: RequestInit): Promise<string | null> {
		const asked = group;
		const res = await fetch(init ? "/api/muster" : `/api/muster?group=${encodeURIComponent(asked)}`, init);
		const answer = await res.json().catch(() => null);
		if (!res.ok) return answer?.error ?? "The roll could not be read.";
		if (asked === group) {
			const wasOpen = view && !view.complete;
			view = answer as MusterView;
			if (wasOpen && view.complete && view.mine) {
				celebrate(root);
				feedback("win");
			}
		}
		return null;
	}

	const read = () =>
		ask().then(
			(problem) => (failed = problem !== null),
			() => (failed = view === null)
		);

	$effect(() => {
		void group;
		view = null;
		void read();
	});
	onLive(
		() => liveTopic.at(`/${kind}/${id}`),
		(event) => {
			if (event.kind === "muster" && !signing) void read();
		}
	);
	// Somebody who left the page open overnight finds today's roll, not yesterday's.
	onMount(() => {
		const onVisible = () => document.visibilityState === "visible" && void read();
		document.addEventListener("visibilitychange", onVisible);
		return () => document.removeEventListener("visibilitychange", onVisible);
	});

	async function sign() {
		signing = true;
		feedback("tap");
		try {
			const problem = await ask({
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ group })
			});
			if (problem) toast.error(problem);
		} catch {
			toast.error("No connection. Try again in a moment.");
		} finally {
			signing = false;
		}
	}
</script>

{#if !failed}
	<section
		bind:this={root}
		class={["panel grid min-h-[7.25rem] items-center rounded-sm p-4 sm:min-h-[5.5rem]", className]}
		aria-label="Daily muster"
		aria-busy={view === null}
	>
		{#if view}
			<div class="flex flex-wrap items-center gap-x-5 gap-y-3">
				<div class="min-w-40 flex-1">
					<h2 class="flex items-center gap-2 text-sm font-semibold text-fg">
						Today's muster
						{#if view.streak > 0}
							<span class="data flex items-center gap-0.5 text-xs text-warning" title="Complete musters in a row">
								<FluentFire class="size-3.5" aria-hidden="true" />{view.streak}
								<span class="sr-only">{view.streak === 1 ? "day" : "days"} in a row</span>
							</span>
						{/if}
					</h2>
					<p class="text-xs text-fg-muted" aria-live="polite">
						{#if view.complete}
							Complete: {view.present} of {view.members} signed in
						{:else if view.member}
							{missing} more to sign, then everyone here gets {CAREER_KINDS.mustered.xp} XP
						{:else}
							{view.present} of {view.goal} signed in so far
						{/if}
					</p>
				</div>

				<ol class="flex flex-wrap items-center gap-1.5" aria-label="Signed in">
					{#each Array.from({ length: view.goal }, (_, i) => view!.faces[i]) as face, i (face?.id ?? `open-${i}`)}
						{#if face}
							<li class="place taken" title={face.name}>
								<Avatar id={face.id} name={face.name} logo={face.logo} class="size-9 text-[11px]" />
								<span class="sr-only">{face.name}</span>
							</li>
						{:else}
							<li class="place size-9 rounded-full border border-dashed border-line/40" aria-hidden="true"></li>
						{/if}
					{/each}
					{#if extra}<li class="data text-xs text-fg-muted">+{extra}</li>{/if}
				</ol>

				{#if view.mine}
					<span class="stamp text-positive-fg text-xs">
						<FluentCheckmark class="inline size-3.5" aria-hidden="true" /> Present
					</span>
				{:else if view.member}
					<button
						type="button"
						class="press-spring flex min-h-11 items-center gap-2 rounded-sm bg-primary px-4 text-sm font-semibold text-primary-content disabled:opacity-60 max-sm:w-full max-sm:justify-center"
						disabled={signing}
						onclick={sign}
					>
						<FluentSignature class="size-5" aria-hidden="true" /> Sign in
					</button>
				{/if}
			</div>
		{:else}
			<div class="flex items-center gap-4" aria-hidden="true">
				<p class="flex-1 text-sm font-semibold text-fg-muted">Today's muster</p>
				<span class="skeleton size-9 rounded-full"></span>
				<span class="skeleton size-9 rounded-full"></span>
			</div>
		{/if}
	</section>
{/if}

<style>
	@media (prefers-reduced-motion: no-preference) {
		.taken {
			animation: take-place 0.45s cubic-bezier(0.2, 1.5, 0.4, 1) both;
		}
	}
	@keyframes take-place {
		from {
			transform: scale(0.4) rotate(-14deg);
			opacity: 0;
		}
	}
</style>
