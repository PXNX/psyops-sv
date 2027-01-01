<!-- src/lib/component/infiltration/IntrusionConsole.svelte -->
<!-- A hands-on intrusion into one site. The operator scans the host, chooses
     an exposed service, escalates, pivots into the right segment and only then
     runs cameras/files or deploys a cyber payload. Every step is a form; the
     transcript comes back from the server and is replayed as a terminal. -->
<script lang="ts">
	import { enhance } from "$app/forms";
	import { invalidateAll } from "$app/navigation";
	import {
		ATTACK_VECTORS,
		COVERT_OPS,
		EXPLOIT_TIERS,
		EXPLOIT_TIER_ORDER,
		INTRUSION,
		TRACE,
		coverTracks,
		formatClock,
		readDeep,
		remainingMs,
		traceLevel,
		type ExploitTier,
		type LogLine
	} from "#lib/config/index.js";
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import { fly } from "svelte/transition";
	import { prefersReducedMotion } from "svelte/motion";
	import IconTerminal from "~icons/mdi/console";
	import IconFullscreen from "~icons/mdi/fullscreen";
	import HackTerminal from "./HackTerminal.svelte";

	interface Props {
		session: any | null;
		site: any;
		asset: any;
		treasury: number;
		onResult?: (data: any) => void;
	}
	let { session, site, asset, treasury, onResult }: Props = $props();

	const stepOrder = { scan: 0, access: 1, escalate: 2, pivot: 3 } as const;
	const stage = $derived((session?.stage ?? "scan") as keyof typeof stepOrder);
	const logLines = $derived((session?.log ?? []) as LogLine[]);
	const vectors = $derived.by(() => {
		const ids = new Set<string>();
		for (const p of (session?.ports ?? []) as { vector?: string }[]) if (p.vector) ids.add(p.vector);
		return [...ids].map((id) => ({ id, ...ATTACK_VECTORS[id] })).filter((v) => v.label);
	});
	const payloads = [
		"grid_attack",
		"c2_disruption",
		"comms_intercept",
		"air_defence_spoof",
		"supply_chain",
		"financial_theft"
	] as const;
	let payloadKind = $state<(typeof payloads)[number]>("grid_attack");
	let busy = $state<string | null>(null);
	let terminalOpen = $state(false);
	let tier = $state<ExploitTier>("standard");
	const deep = $derived(readDeep(session?.deep));
	const level = $derived(traceLevel(deep.trace));
	const nextCover = $derived(coverTracks(deep.covers));
	// The countdown inside the network; the server holds the deadline and cuts the line at zero.
	let nowMs = $state(Date.now());
	$effect(() => {
		if (!deep.deadline || deep.traced) return;
		const timer = setInterval(() => (nowMs = Date.now()), 250);
		return () => clearInterval(timer);
	});
	const clockLeft = $derived(deep.traced ? null : remainingMs(deep.deadline, new Date(nowMs)));
	let expiredFor: string | null = null;
	$effect(() => {
		// At zero, reload once: the server cuts the line and the page shows it.
		if (clockLeft !== 0 || expiredFor === deep.deadline) return;
		expiredFor = deep.deadline;
		void invalidateAll();
	});

	// `enhance` invokes the outer function on submit. Setting `busy` when this
	// factory is called would disable every button as soon as the page renders.
	const submit = (key: string) => () => {
		busy = key;
		return async ({ result, update }: any) => {
			busy = null;
			await update({ reset: false });
			toastResult(result);
			if (result.type === "success") onResult?.(result.data);
		};
	};
	const tone: Record<LogLine["tone"], string> = {
		info: "text-[#5fd389]",
		ok: "text-[#b6ffcb]",
		warn: "text-[#ffe27a]",
		bad: "text-[#ff8a7a]"
	};
</script>

<div
	class="mini-crt relative overflow-hidden rounded-md border border-[#1f6f3a] bg-[#010a04] font-mono text-xs text-[#8dffb0]"
>
	<div class="flex items-center justify-between gap-2 border-b border-[#1f6f3a]/70 px-3 py-1.5">
		<span class="flex min-w-0 items-center gap-2 tracking-[0.16em] text-[#5fd389] uppercase">
			<IconTerminal class="size-3.5 shrink-0" /> <span class="truncate">Intrusion · {site.code}</span>
		</span>
		<span class="data truncate text-[10px] text-[#5fd389]/70">
			{session ? `${session.host} · ${session.ip}` : "no session"}
		</span>
	</div>

	{#if session}
		<div
			class="flex items-center gap-2 border-b border-[#1f6f3a]/70 px-3 py-1.5 text-[10px] tracking-[0.14em] uppercase {level ===
			'quiet'
				? 'text-[#7dffa0]'
				: level === 'noticed'
					? 'text-[#ffe27a]'
					: 'text-[#ff8a7a]'}"
		>
			<span class="shrink-0">trace</span>
			<div
				class="h-1.5 min-w-0 flex-1 border border-current/50 bg-black/60 {level !== 'quiet' ? 'trace-pulse' : ''}"
				role="meter"
				aria-label="Trace meter"
				aria-valuemin={0}
				aria-valuemax={TRACE.MAX}
				aria-valuenow={deep.trace}
				aria-valuetext="{deep.trace}%, {level}"
			>
				<div class="h-full bg-current" style="width: {deep.trace}%"></div>
			</div>
			<span class="shrink-0 tabular-nums">{deep.trace}% · {level}</span>
			{#if clockLeft != null}
				<span
					class="shrink-0 tabular-nums {clockLeft < 15_000
						? 'text-[#ff8a7a]'
						: clockLeft < 30_000
							? 'text-[#ffe27a]'
							: ''}"
					role="timer"
					aria-label="Time left before you are traced"
				>
					⏱ {formatClock(clockLeft)}
				</span>
			{/if}
		</div>
	{/if}

	<button
		type="button"
		onclick={() => (terminalOpen = true)}
		disabled={!asset.usable}
		class="jack-in flex w-full items-center justify-center gap-2 border-b border-[#1f6f3a]/70 bg-[#06200f] px-3 py-2.5 text-sm tracking-[0.2em] text-[#b6ffcb] uppercase hover:bg-[#0f3a1f] disabled:opacity-40"
	>
		<IconFullscreen class="size-4" /> Jack in · full-screen terminal
	</button>

	{#if logLines.length}
		<div class="max-h-56 space-y-0.5 overflow-y-auto px-3 py-2 leading-relaxed" aria-live="polite">
			{#each logLines as line, i (i)}
				<div
					class="flex gap-2"
					in:fly={{ y: prefersReducedMotion.current ? 0 : 6, duration: prefersReducedMotion.current ? 0 : 180 }}
				>
					<span class="shrink-0 text-[#5fd389]/50">{line.t}</span>
					<span class="min-w-0 flex-1 whitespace-pre-wrap break-all {tone[line.tone] ?? 'text-fg-soft'}">
						{line.line}
					</span>
				</div>
			{/each}
		</div>
	{:else}
		<p class="px-3 py-2 text-[#5fd389]">
			Nothing probed yet. Jack in and type <code>scan</code>, or use the buttons below.
		</p>
	{/if}

	<div class="space-y-2 border-t border-[#1f6f3a]/70 px-3 py-3">
		{#if !session}
			<form method="POST" action="?/intrude" use:enhance={submit("scan")}>
				<input type="hidden" name="assetId" value={asset.id} />
				<input type="hidden" name="siteId" value={site.id} />
				<input type="hidden" name="step" value="scan" />
				<button
					type="submit"
					disabled={!!busy || (treasury ?? 0) < INTRUSION.SCAN_COST || !asset.usable}
					class="w-full rounded-sm border border-[#1f6f3a] bg-black/40 px-2 py-1.5 text-left text-[#d8ffe2] hover:bg-[#0f3a1f] disabled:opacity-40"
				>
					$ nmap -sV {site.code} · ${INTRUSION.SCAN_COST.toLocaleString()}
				</button>
			</form>
		{:else if deep.traced}
			<p class="text-[#ff8a7a]">
				[!] Traced. The target cut the line and {asset.codename} lies low. Reset the session to try again.
			</p>
		{:else if stage === "scan"}
			<div class="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Exploit style">
				<span class="text-[#5fd389]">Style:</span>
				{#each EXPLOIT_TIER_ORDER as t (t)}
					<button
						type="button"
						role="radio"
						aria-checked={tier === t}
						title={EXPLOIT_TIERS[t].blurb}
						onclick={() => (tier = t)}
						class="rounded-sm border border-[#1f6f3a] px-2 py-0.5 text-[10px] uppercase aria-checked:bg-[#1f6f3a] aria-checked:text-black"
					>
						{t}
					</button>
				{/each}
				<span class="text-[10px] text-[#5fd389]/80">
					{EXPLOIT_TIERS[tier].chance >= 0 ? "+" : ""}{Math.round(EXPLOIT_TIERS[tier].chance * 100)}% odds · trace +{EXPLOIT_TIERS[
						tier
					].noise.ok}/+{EXPLOIT_TIERS[tier].noise.fail}
				</span>
			</div>
			<p class="text-[#5fd389]">Pick an exposed service:</p>
			<div class="grid gap-1.5 sm:grid-cols-2">
				{#each vectors as vector (vector.id)}
					<form method="POST" action="?/intrude" use:enhance={submit(vector.id)}>
						<input type="hidden" name="assetId" value={asset.id} />
						<input type="hidden" name="siteId" value={site.id} />
						<input type="hidden" name="step" value="access" />
						<input type="hidden" name="vector" value={vector.id} />
						<input type="hidden" name="tier" value={tier} />
						<button
							type="submit"
							title={vector.blurb}
							disabled={!!busy ||
								asset.access < vector.accessNeeded + EXPLOIT_TIERS[tier].extraAccess ||
								(treasury ?? 0) < INTRUSION.ACCESS_COST}
							class="w-full rounded-sm border border-[#1f6f3a] bg-black/40 px-2 py-1.5 text-left hover:bg-[#0f3a1f] disabled:opacity-40"
						>
							<span class="block truncate text-[#d8ffe2]">{vector.label}</span>
							<span class="block truncate text-[10px] text-[#5fd389]">
								{vector.service} · needs L{vector.accessNeeded + EXPLOIT_TIERS[tier].extraAccess} · ${INTRUSION.ACCESS_COST.toLocaleString()}
							</span>
						</button>
					</form>
				{/each}
			</div>
		{:else if stage === "access"}
			<form method="POST" action="?/intrude" use:enhance={submit("escalate")}>
				<input type="hidden" name="assetId" value={asset.id} />
				<input type="hidden" name="siteId" value={site.id} />
				<input type="hidden" name="step" value="escalate" />
				<button
					type="submit"
					disabled={!!busy || (treasury ?? 0) < INTRUSION.ESCALATE_COST}
					class="w-full rounded-sm border border-[#1f6f3a] bg-black/40 px-2 py-1.5 text-left text-[#d8ffe2] hover:bg-[#0f3a1f] disabled:opacity-40"
				>
					$ sudo -l && exfil vault · ${INTRUSION.ESCALATE_COST.toLocaleString()}
				</button>
			</form>
		{:else if stage === "escalate"}
			<form method="POST" action="?/intrude" use:enhance={submit("pivot")}>
				<input type="hidden" name="assetId" value={asset.id} />
				<input type="hidden" name="siteId" value={site.id} />
				<input type="hidden" name="step" value="pivot" />
				<button
					type="submit"
					disabled={!!busy || (treasury ?? 0) < INTRUSION.PIVOT_COST}
					class="w-full rounded-sm border border-[#1f6f3a] bg-black/40 px-2 py-1.5 text-left text-[#d8ffe2] hover:bg-[#0f3a1f] disabled:opacity-40"
				>
					$ ip route && pivot to segment · ${INTRUSION.PIVOT_COST.toLocaleString()}
				</button>
			</form>
		{:else}
			<p class="text-[#b6ffcb]">
				[+] pivot established · {session.segment ?? "internal segment"} · {session.privileges}
			</p>
			<p class="text-[#5fd389]">Cameras and files are easier now. Deploy a payload against {site.code}:</p>
			<form method="POST" action="?/payload" class="space-y-2" use:enhance={submit("payload")}>
				<input type="hidden" name="assetId" value={asset.id} />
				<input type="hidden" name="siteId" value={site.id} />
				<input type="hidden" name="targetStateId" value={session.targetStateId} />
				<select
					bind:value={payloadKind}
					name="kind"
					class="w-full rounded-sm border border-[#1f6f3a] bg-black px-2 py-1.5 text-xs text-[#b6ffcb]"
				>
					{#each payloads as kind (kind)}
						<option value={kind}>{COVERT_OPS[kind].label} · ${COVERT_OPS[kind].cost.toLocaleString()}</option>
					{/each}
				</select>
				<button
					type="submit"
					disabled={!!busy}
					class="w-full rounded-sm bg-[#1fbf5a] px-2 py-1.5 font-semibold text-black hover:bg-[#7dffa0] disabled:opacity-40"
				>
					Deploy {COVERT_OPS[payloadKind].label.toLowerCase()}
				</button>
			</form>
		{/if}

		{#if session && !deep.traced && deep.trace > 0}
			<form method="POST" action="?/deep" use:enhance={submit("cover")}>
				<input type="hidden" name="assetId" value={asset.id} />
				<input type="hidden" name="siteId" value={site.id} />
				<input type="hidden" name="move" value="cover" />
				<button
					type="submit"
					disabled={!!busy || (treasury ?? 0) < nextCover.cost}
					class="w-full rounded-sm border border-[#1f6f3a] bg-black/40 px-2 py-1.5 text-left text-[#d8ffe2] hover:bg-[#0f3a1f] disabled:opacity-40"
				>
					$ cover tracks · −{nextCover.drop} trace · ${nextCover.cost.toLocaleString()}
				</button>
			</form>
		{/if}

		{#if session}
			<form method="POST" action="?/intrude" use:enhance={submit("reset")}>
				<input type="hidden" name="assetId" value={asset.id} />
				<input type="hidden" name="siteId" value={site.id} />
				<input type="hidden" name="step" value="reset" />
				<button
					type="submit"
					disabled={!!busy}
					class="tap-target rounded-sm px-1.5 py-1 text-xs text-[#5fd389]/70 hover:text-[#ff8a7a]"
				>
					reset session
				</button>
			</form>
		{/if}
	</div>
</div>

{#if terminalOpen}
	<HackTerminal {site} {asset} {session} {treasury} {onResult} onClose={() => (terminalOpen = false)} />
{/if}

<style>
	.mini-crt {
		text-shadow: 0 0 6px rgba(31, 191, 90, 0.35);
		background-image: repeating-linear-gradient(
			to bottom,
			rgba(0, 0, 0, 0) 0 2px,
			rgba(0, 0, 0, 0.25) 3px,
			rgba(0, 0, 0, 0) 4px
		);
	}

	/* A noticed trace should feel noticed — the meter breathes until it cools. */
	.trace-pulse {
		animation: trace-breathe 1.4s ease-in-out infinite;
	}
	@keyframes trace-breathe {
		0%,
		100% {
			box-shadow: 0 0 0 rgba(255, 90, 70, 0);
		}
		50% {
			box-shadow: 0 0 9px rgba(255, 90, 70, 0.55);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.trace-pulse {
			animation: none;
		}
	}
</style>
