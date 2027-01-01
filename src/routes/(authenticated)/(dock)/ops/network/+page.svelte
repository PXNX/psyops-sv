<!-- src/routes/(authenticated)/(dock)/ops/network/+page.svelte -->
<!-- Network operations: the hands-on layer under cyber ops and psyops. Pick a
     target, plant assets in it, open its sites one at a time from a grid of
     site cards (probe, tap the cameras, intrude, copy files), cover tracks
     before the heat burns an asset. Side rail: planting and enemy assets at
     home. -->
<script lang="ts">
	import { enhance } from "$app/forms";
	import { goto } from "$app/navigation";
	import { fade, slide } from "svelte/transition";
	import { prefersReducedMotion } from "svelte/motion";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { Badge, Button, IconButton, SearchSelect } from "#lib/component/ui/index.js";
	import ResourceRequirements from "#lib/component/ResourceRequirements.svelte";
	import CameraWall from "#lib/component/infiltration/CameraWall.svelte";
	import IntrusionConsole from "#lib/component/infiltration/IntrusionConsole.svelte";
	import FileSystemExplorer from "#lib/component/infiltration/FileSystemExplorer.svelte";
	import SpyPortrait from "#lib/component/infiltration/SpyPortrait.svelte";
	import {
		ASSET_KINDS,
		COVERT_OPS,
		INFILTRATION,
		INFILTRATION_ACTIONS,
		INFILTRATION_ASSETS,
		INTRUSION,
		NETWORK_ASSET_BONUS,
		SITE_TYPES,
		SPY_TRAITS,
		actionChance,
		networkFootholdCap,
		type AssetKind,
		type InfiltrationActionKind,
		type SiteKind
	} from "#lib/config/index.js";
	import { countdown, dtg } from "#lib/utils/military.js";
	import { celebrate } from "#lib/utils/celebrate.js";
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import { vanish } from "#lib/utils/motion.js";
	import IconLock from "~icons/fluent/document-lock-20-regular";
	import IconCam from "~icons/fluent/video-security-20-regular";
	import IconFactory from "~icons/fluent/building-factory-20-regular";
	import IconPlane from "~icons/fluent/airplane-20-regular";
	import IconServer from "~icons/fluent/server-20-regular";
	import IconNetwork from "~icons/fluent/connected-20-regular";
	import IconPulse from "~icons/fluent/heart-pulse-20-regular";
	import IconShield from "~icons/fluent/shield-20-regular";
	import IconAgent from "~icons/fluent/person-20-regular";
	import IconBug from "~icons/fluent/bug-20-regular";
	import IconKey from "~icons/fluent/key-20-regular";
	import IconFingerprint from "~icons/fluent/fingerprint-20-regular";
	import IconCover from "~icons/fluent/incognito-20-regular";
	import IconOffice from "~icons/fluent/building-20-regular";
	import IconGroup from "~icons/fluent/people-team-20-regular";
	import IconPower from "~icons/fluent/flash-20-regular";
	import IconHistory from "~icons/fluent/history-20-regular";
	import IconAlert from "~icons/fluent/warning-20-regular";
	import IconAdd from "~icons/fluent/person-add-20-regular";
	import IconTarget from "~icons/fluent/target-arrow-20-regular";
	import IconWallet from "~icons/fluent/wallet-20-regular";
	import IconFire from "~icons/fluent/fire-20-regular";
	import IconClose from "~icons/fluent/dismiss-20-regular";
	import IconStar from "~icons/fluent/star-20-filled";
	import IconRegion from "~icons/fluent/location-20-regular";
	import OddsRing from "../OddsRing.svelte";
	import Meter from "../Meter.svelte";
	import type { PageData } from "./$types";

	type Outcome = {
		success: boolean;
		chance: number;
		detail: string;
		heatAfter: number;
		burned: boolean;
		fileId: number | null;
		siteId: string;
		codename: string;
	};
	type Message = { error?: string; planted?: { codename: string }; outcome?: Outcome };

	let { data, form }: { data: any; form: Message | null } = $props();

	let plantKind = $state<AssetKind>("agent");
	let selectedAssetId = $state<number | null>(null);

	/** Planting cost shown from the same config the action charges. */
	const plantCosts = $derived({ currency: INFILTRATION_ASSETS[plantKind].cost });
	const treasury = $derived<number>(data.treasury ?? 0);
	const available = $derived({ currency: treasury });
	let openSiteId = $state<string | null>(null);
	let lastAction = $state<Outcome | null>(null);
	let lastPayload = $state<any>(null);
	let planting = $state(false);
	let acting = $state<string | null>(null);
	let resultEl: HTMLElement | undefined = $state();

	const targetItems = $derived(
		data.targets.map((t: { id: number; name: string; logo: string | null }) => ({
			id: t.id,
			name: t.name,
			logo: t.logo
		}))
	);
	const targetName = $derived<string>(
		data.targets.find((t: any) => t.id === data.selectedTargetId)?.name ?? "the target"
	);
	// Picking a state opens its network straight away.
	let pickedTarget = $state<string | undefined>(undefined);
	$effect(() => {
		pickedTarget = data.selectedTargetId ? String(data.selectedTargetId) : undefined;
	});
	$effect(() => {
		if (pickedTarget && pickedTarget !== String(data.selectedTargetId ?? "")) {
			goto(`/ops/network?target=${pickedTarget}`, { reset: false });
		}
	});

	const activeAssets = $derived(data.assets.filter((a: any) => a.usable));
	const selectedAsset = $derived(
		data.assets.find((a: any) => a.id === selectedAssetId && a.usable) ?? activeAssets[0] ?? null
	);
	const footholds = $derived(Math.min(networkFootholdCap, activeAssets.length));
	const hottest = $derived(activeAssets.reduce((m: number, a: any) => Math.max(m, a.heat), 0));
	const chosenSite = $derived(data.sites.find((s: any) => s.id === openSiteId) ?? null);
	const siteSession = $derived(
		chosenSite && selectedAsset
			? (data.sessions.find((s: any) => s.assetId === selectedAsset.id && s.siteId === chosenSite.id) ?? null)
			: null
	);
	const copiedIds = $derived(
		chosenSite ? data.files.filter((f: any) => f.siteId === chosenSite.id).map((f: any) => f.recordId) : []
	);
	const dossierHref = $derived(data.selectedTargetId ? `/state/${data.selectedTargetId}#dossier-title` : null);
	const atCapacity = $derived(activeAssets.length >= INFILTRATION.MAX_ASSETS_PER_TARGET);

	// ── The network board ───────────────────────────────────────────────────
	// An asset has no region of its own: its station is the target site of its
	// latest intrusion session, or of its latest logged action (both come
	// newest first). Assets with neither sit in the unassigned group at the end
	// of the board.
	type Asset = PageData["assets"][number];
	type Session = PageData["sessions"][number];
	type Site = PageData["sites"][number];
	type ActionEntry = PageData["actions"][number];

	const stationOf = $derived.by(() => {
		const byAsset = new Map<number, { site: Site; stage: string }>();
		for (const s of data.sessions as Session[]) {
			if (byAsset.has(s.assetId)) continue;
			const site = (data.sites as Site[]).find((x) => x.id === s.siteId);
			if (site) byAsset.set(s.assetId, { site, stage: s.stage });
		}
		// No live session: the site of its latest logged action is the best
		// station we know of.
		for (const entry of data.actions as ActionEntry[]) {
			if (byAsset.has(entry.action.assetId)) continue;
			const site = (data.sites as Site[]).find((x) => x.id === entry.action.siteId);
			if (site) byAsset.set(entry.action.assetId, { site, stage: "seen" });
		}
		return byAsset;
	});

	const board = $derived.by(() => {
		const groups = new Map<string, { key: string; region: string; cells: Asset[] }>();
		for (const asset of data.assets as Asset[]) {
			const region = stationOf.get(asset.id)?.site.region ?? "";
			const group = groups.get(region) ?? { key: region, region: region || "No station yet", cells: [] };
			group.cells.push(asset);
			groups.set(region, group);
		}
		// Live cells first inside a group, then the most exposed.
		for (const g of groups.values()) g.cells.sort((a, b) => Number(b.usable) - Number(a.usable) || b.heat - a.heat);
		// Named stations alphabetically, the unassigned group last.
		return [...groups.values()].sort((a, b) =>
			a.key === "" ? 1 : b.key === "" ? -1 : a.region.localeCompare(b.region)
		);
	});

	const exposedCells = $derived(activeAssets.filter((a: Asset) => a.heat >= 75).length);
	const hotCells = $derived(activeAssets.filter((a: Asset) => a.heat >= 45 && a.heat < 75).length);
	const turnedCells = $derived((data.assets as Asset[]).filter((a) => a.compromised).length);
	const burnedCells = $derived((data.assets as Asset[]).filter((a) => a.status === "burned").length);
	const avgHeat = $derived(
		activeAssets.length
			? Math.round(activeAssets.reduce((n: number, a: Asset) => n + a.heat, 0) / activeAssets.length)
			: 0
	);
	const accessScale = $derived(Math.max(3, ...(data.assets as Asset[]).map((a) => a.access)));

	function cellStatus(a: Asset): { label: string; tone: "green" | "amber" | "red" | "neutral" } {
		if (a.compromised) return { label: "Turned", tone: "amber" };
		if (a.status === "burned") return { label: "Burned", tone: "red" };
		if (a.heat >= 75) return { label: "Exposed", tone: "red" };
		if (a.heat >= 45) return { label: "Hot", tone: "amber" };
		return { label: "Active", tone: "green" };
	}
	const heatBg = (heat: number) =>
		heat >= 75 ? "bg-hostile" : heat >= 45 ? "bg-warning" : heat >= 20 ? "bg-primary" : "bg-positive";
	const ago = (iso: string, from: Date) => {
		const ms = Math.max(0, from.getTime() - new Date(iso).getTime());
		const m = Math.floor(ms / 60_000);
		if (m < 1) return "just now";
		if (m < 60) return `${m}m ago`;
		const h = Math.floor(m / 60);
		return h < 48 ? `${h}h ago` : `${Math.floor(h / 24)}d ago`;
	};

	// A ticking clock for the recruitment cooldown and burned-asset timers.
	let clock = $state(new Date());
	$effect(() => {
		const timer = setInterval(() => (clock = new Date()), 30_000);
		return () => clearInterval(timer);
	});
	const plantWait = $derived(data.plantReadyAt ? countdown(data.plantReadyAt, clock) : null);

	const SITE_ICON: Record<SiteKind, typeof IconFactory> = {
		powerplant: IconPower,
		airbase: IconPlane,
		datacenter: IconServer,
		telecom: IconNetwork,
		lab: IconPulse,
		command: IconShield,
		company: IconOffice,
		factory: IconFactory,
		party: IconGroup
	};
	const ASSET_ICON: Record<AssetKind, typeof IconAgent> = {
		relay: IconNetwork,
		agent: IconAgent,
		botnet: IconBug,
		implant: IconFingerprint,
		insider: IconKey
	};

	const heatText = (heat: number) => (heat >= 75 ? "text-hostile-fg" : heat >= 45 ? "text-warning" : "text-fg-soft");
	const cellNo = (id: number) => `C-${String(id).padStart(3, "0")}`;

	function oddsFor(kind: InfiltrationActionKind, site: any): number | null {
		if (!selectedAsset) return null;
		const session = data.sessions.find((s: any) => s.assetId === selectedAsset.id && s.siteId === site.id);
		const bonus = session?.stage === "pivot" && kind !== "cover" ? INTRUSION.PIVOT_ACTION_BONUS : 0;
		return Math.round(
			(actionChance(kind, { access: selectedAsset.access, heat: selectedAsset.heat }, site) + bonus) * 100
		);
	}
	function blockedFor(kind: InfiltrationActionKind, site: any): string | null {
		if (!selectedAsset) return "Choose a live asset first.";
		if (kind !== "cover" && selectedAsset.access < site.accessRequired) return `Needs L${site.accessRequired} access.`;
		const cost = INFILTRATION_ACTIONS[kind].cost;
		if (treasury < cost) return `Needs $${cost.toLocaleString()}.`;
		return null;
	}
	const pct = (n: number) => `${n}%`;
	const heatColor = (heat: number) =>
		heat >= 75
			? "var(--color-hostile)"
			: heat >= 45
				? "var(--color-warning)"
				: heat >= 20
					? "var(--color-primary)"
					: "var(--color-positive)";
	const money = (n: number) =>
		n >= 1_000_000
			? `$${+(n / 1_000_000).toFixed(1)}M`
			: n >= 1000
				? `$${+(n / 1000).toFixed(n % 1000 ? 1 : 0)}k`
				: `$${n}`;
	function focusResult() {
		queueMicrotask(() => resultEl?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
	}

	let flippingId = $state<number | null>(null);

	const plantForm = () => {
		planting = true;
		return async ({ result, update }: any) => {
			planting = false;
			await update({ reset: false });
			toastResult(result);
			if (result.type === "success" && result.data?.planted) {
				const planted = result.data.planted;
				selectedAssetId = planted.assetId ?? selectedAssetId;
				celebrate(document.getElementById("network-title")?.closest("section"));
			}
		};
	};
	// `enhance` calls the outer function on submit; the inner one handles the
	// result. Setting `acting` outside that wrapper disabled the button during
	// render, which made "Cover tracks" (and every site action) look dead.
	const actForm = (kind: InfiltrationActionKind, siteId: string) => () => {
		acting = `${kind}-${siteId}`;
		return async ({ result, update }: any) => {
			acting = null;
			await update({ reset: false });
			toastResult(result);
			if (result.type === "success" && result.data?.outcome) {
				const outcome = result.data.outcome as Outcome;
				lastAction = outcome;
				selectedAssetId = data.assets.find((a: any) => a.codename === outcome.codename)?.id ?? selectedAssetId;
				if (outcome.success && kind === "camera") openSiteId = outcome.siteId;
				focusResult();
			}
		};
	};
</script>

<svelte:head>
	<title>Network operations · PsyOps</title>
</svelte:head>

{#snippet actionResult(a: Outcome)}
	<div
		class="flex items-start gap-2.5 rounded-sm border-l-2 px-3 py-2 text-sm {a.success
			? 'border-positive bg-positive/5'
			: 'border-hostile bg-hostile/5'}"
		bind:this={resultEl}
		in:fade={{ duration: prefersReducedMotion.current ? 0 : 150 }}
	>
		<Badge size="xs" tone={a.success ? "green" : "red"}>{a.success ? "Success" : "Failed"}</Badge>
		<div class="min-w-0">
			<p class="text-fg-body">{a.detail}</p>
			<p class="data mt-0.5 text-[11px] text-fg-muted">
				“{a.codename}” · {a.chance}% · heat {a.heatAfter}{#if a.burned}<span class="text-hostile-fg">
						· burned
					</span>{/if}
			</p>
			{#if a.fileId && dossierHref}
				<a
					href={dossierHref}
					class="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-primary-fg hover:underline"
				>
					<IconLock class="size-3.5" /> Read it in the dossier on {targetName}'s page →
				</a>
			{/if}
		</div>
	</div>
{/snippet}

{#snippet emptyState(Icon: typeof IconLock, text: string)}
	<div class="flex flex-col items-center gap-1.5 py-6 text-center">
		<Icon class="size-7 text-fg-faint" />
		<p class="text-xs text-fg-muted">{text}</p>
	</div>
{/snippet}

<PageContainer maxWidth="6xl">
	<PageHeader
		documentTitle={false}
		kicker="J3 · Access & influence"
		title="Network operations"
		subtitle={data.state ? `${data.state.name}${data.authority ? ` · ${data.authority.roleLabel}` : ""}` : undefined}
		backHref="/ops"
		backLabel="Covert operations"
	>
		{#snippet actions()}
			{#if data.authority && data.targets.length}
				<form method="GET" class="w-full min-w-0 sm:w-72">
					<label class="field-label flex items-center gap-1.5" for="net-target">
						<IconTarget class="size-4 text-fg-muted" /> Target state
					</label>
					<SearchSelect
						id="net-target"
						name="target"
						items={targetItems}
						bind:value={pickedTarget}
						showId
						placeholder="Choose a target…"
						searchPlaceholder="Search states…"
					/>
				</form>
			{/if}
		{/snippet}
	</PageHeader>

	{#if !data.authority}
		<EmptyState
			icon={IconShield}
			title="No network access"
			subtitle="Networks are run by your state's president, defence minister or foreign minister. What your state knows about operations against it is on the operations console."
		>
			{#snippet actions()}
				<Button href="/ops" variant="secondary" icon={IconNetwork}>Operations console</Button>
			{/snippet}
		</EmptyState>
	{:else if !data.targets.length}
		<EmptyState
			icon={IconTarget}
			title="No target states"
			subtitle="There is no state to build a network in yet. Your own state and bloc partners are off limits."
		/>
	{:else}
		<!-- Status tiles -->
		<dl class="grid grid-cols-2 gap-3 lg:grid-cols-4">
			<div class="panel flex items-center gap-3 p-3">
				<span class="grid size-10 shrink-0 place-items-center rounded-full bg-primary/15 text-primary-fg">
					<IconWallet class="size-5" />
				</span>
				<div class="min-w-0">
					<dt class="section-title">Treasury</dt>
					<dd class="data truncate text-lg text-fg">{money(treasury)}</dd>
				</div>
			</div>
			<div class="panel flex items-center gap-3 p-3">
				<OddsRing
					value={activeAssets.length / INFILTRATION.MAX_ASSETS_PER_TARGET}
					segments={INFILTRATION.MAX_ASSETS_PER_TARGET}
					color="var(--color-primary)"
					size={40}
					label="Assets in {targetName}"
				>
					<IconNetwork class="size-4 text-fg-muted" />
				</OddsRing>
				<div class="min-w-0">
					<dt class="section-title truncate">Assets</dt>
					<dd class="data text-lg text-fg">
						{activeAssets.length}<span class="text-sm text-fg-faint">/{INFILTRATION.MAX_ASSETS_PER_TARGET}</span>
					</dd>
					<dd class="text-[11px] text-fg-faint">{footholds}/{networkFootholdCap} footholds</dd>
				</div>
			</div>
			<div class="panel flex items-center gap-3 p-3" title="Heat: how close an asset is to being burned">
				<OddsRing
					value={hottest / 100}
					color={heatColor(hottest)}
					dim={!activeAssets.length}
					size={40}
					label="Hottest asset heat"
				>
					<IconFire class="size-4 {activeAssets.length ? heatText(hottest) : 'text-fg-faint'}" />
				</OddsRing>
				<div class="min-w-0">
					<dt class="section-title">Hottest</dt>
					<dd class="data text-lg {activeAssets.length ? heatText(hottest) : 'text-fg-faint'}">
						{activeAssets.length ? hottest : "—"}<span class="text-sm text-fg-faint">/100</span>
					</dd>
					{#if hottest >= 75}<dd class="text-[11px] text-hostile-fg">Cover tracks now</dd>{/if}
				</div>
			</div>
			<div class="panel flex items-center gap-3 p-3">
				<span
					class="grid size-10 shrink-0 place-items-center rounded-full {data.files.length
						? 'bg-warning/15 text-warning'
						: 'bg-surface-7 text-fg-muted'}"
				>
					<IconLock class="size-5" />
				</span>
				<div class="min-w-0">
					<dt class="section-title">Dossier</dt>
					<dd class="data text-lg text-fg">{data.files.length}</dd>
					<dd class="text-[11px] text-fg-faint">
						files copied{#if dossierHref}
							{" "}· <a href={dossierHref} class="tap-target text-primary-fg hover:underline">read →</a>{/if}
					</dd>
				</div>
			</div>
		</dl>

		{#if form?.error}
			<div
				class="flex items-start gap-2 rounded-sm border border-red-500/30 bg-red-600/10 px-3 py-2 text-sm text-red-300"
				role="alert"
			>
				<IconAlert class="mt-0.5 size-4 shrink-0 text-red-400" />
				<span class="break-words">{form.error}</span>
			</div>
		{/if}

		<div class="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,21rem)]">
			<!-- ── Main: network, sites, dossier link, log ────────────────── -->
			<div class="min-w-0 space-y-6">
				<!-- Our network -->
				<section aria-labelledby="network-title">
					<div class="mb-2 flex flex-wrap items-center gap-2">
						<h2 id="network-title" class="section-title min-w-0 flex-1">
							<IconNetwork class="size-4 shrink-0" /> Network in {targetName}
						</h2>
						<Button
							variant="ghost"
							size="xs"
							href="/ops?target={data.selectedTargetId}"
							disabled={footholds === 0}
							icon={IconTarget}
						>
							Plan an operation
						</Button>
					</div>
					{#if data.assets.length}
						<div class="mb-3 flex flex-wrap items-center gap-1.5">
							<Badge size="xs" tone="green">{activeAssets.length} live</Badge>
							{#if exposedCells}<Badge size="xs" tone="red">{exposedCells} exposed</Badge>{/if}
							{#if hotCells}<Badge size="xs" tone="amber">{hotCells} hot</Badge>{/if}
							{#if turnedCells}<Badge size="xs" tone="orange">{turnedCells} turned</Badge>{/if}
							{#if burnedCells}<Badge size="xs">{burnedCells} burned</Badge>{/if}
							<span class="data ml-auto text-[11px] text-fg-muted">avg exposure {avgHeat}°</span>
						</div>
						<div class="space-y-3">
							{#each board as group (group.key)}
								<div class="grid gap-2 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
									<!-- Station gutter: one row of the cell chart per station -->
									<div
										class="flex items-center gap-1.5 border-line/15 sm:flex-col sm:items-start sm:justify-center sm:border-r sm:pr-2"
									>
										<span
											class="flex items-center gap-1 font-mono text-[9px] tracking-[0.12em] text-fg-faint uppercase"
										>
											<IconRegion class="size-3" /> Station
										</span>
										<span class="min-w-0 flex-1 truncate text-xs font-medium text-fg-soft sm:w-full sm:flex-none">
											{group.region}
										</span>
										<span class="data shrink-0 text-[10px] text-fg-faint">{group.cells.length} cells</span>
									</div>
									<ul class="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
										{#each group.cells as asset (asset.id)}
											{const selected = $derived(selectedAsset?.id === asset.id)}
											{const KindIcon = $derived(ASSET_ICON[asset.kind as AssetKind] ?? IconAgent)}
											{const station = $derived(stationOf.get(asset.id) ?? null)}
											{const status = $derived(cellStatus(asset))}
											<li
												class="flex flex-col rounded-sm border bg-surface-2 transition-colors {selected
													? 'border-primary bg-primary/10'
													: 'border-line/15'} {asset.usable ? '' : 'opacity-70'}"
											>
												<button
													type="button"
													onclick={() => (selectedAssetId = asset.id)}
													disabled={!asset.usable}
													aria-pressed={selected}
													class="flex w-full items-start gap-3 p-3 text-left"
												>
													<OddsRing value={asset.heat / 100} color={heatColor(asset.heat)} size={52} label="Heat">
														<SpyPortrait seed={asset.portrait} alive={asset.status === "active"} size={38} />
													</OddsRing>
													<span class="min-w-0 flex-1">
														<span class="flex items-start justify-between gap-2">
															<span class="min-w-0">
																<span class="flex items-center gap-1.5">
																	<span
																		class="size-1.5 shrink-0 rounded-full {asset.usable
																			? 'bg-positive'
																			: 'bg-fg-faint'}"
																		aria-hidden="true"
																	></span>
																	<span class="font-mono text-[8px] tracking-[0.14em] text-fg-faint uppercase">
																		{cellNo(asset.id)}
																	</span>
																</span>
																<span class="block truncate text-sm font-medium text-fg">“{asset.codename}”</span>
															</span>
															<Badge size="xs" tone={status.tone}>{status.label}</Badge>
														</span>
														<span class="block truncate text-[11px] text-fg-muted">{asset.name}</span>
														<span class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-fg-soft">
															<span class="inline-flex items-center gap-1">
																<KindIcon class="size-3.5" />
																{INFILTRATION_ASSETS[asset.kind as AssetKind]?.label ?? "Asset"}
															</span>
															{#if station}
																<span class="inline-flex min-w-0 items-center gap-1">
																	<IconRegion class="size-3.5 shrink-0" />
																	<span class="truncate">
																		{station.site.region} · <span class="data">{station.site.code}</span>
																	</span>
																	{#if station.stage === "pivot"}<Badge size="xs" tone="green">inside</Badge>{/if}
																</span>
															{:else}
																<span class="text-fg-faint">no station yet</span>
															{/if}
														</span>
													</span>
												</button>
												<div class="space-y-1.5 px-3 pb-2">
													<Meter
														label="Exposure"
														value={asset.heat}
														display="{asset.heat}/100"
														tone={heatBg(asset.heat)}
														title="Heat: how close the asset is to being burned"
													/>
													<div class="flex items-center gap-2">
														<span class="section-title">Access</span>
														<span
															class="flex flex-1 gap-0.5"
															role="meter"
															aria-label="Access level"
															aria-valuemin={0}
															aria-valuemax={accessScale}
															aria-valuenow={asset.access}
														>
															{#each Array.from({ length: accessScale }, (_, i) => i) as l (l)}
																<span
																	class="h-2 flex-1 rounded-[1px] {l < asset.access ? 'bg-primary' : 'bg-surface-8'}"
																></span>
															{/each}
														</span>
														<span class="data text-[10px] text-fg-soft">L{asset.access}</span>
													</div>
												</div>
												{#if asset.traitIds.length}
													<span class="flex flex-wrap gap-1 px-3 pb-2">
														{#each asset.traitIds as traitId (traitId)}
															{const trait = $derived(SPY_TRAITS[traitId as keyof typeof SPY_TRAITS])}
															{#if trait?.rare}
																<span title={trait.description} class="cursor-help">
																	<Badge
																		size="xs"
																		tone="amber"
																		icon={IconStar}
																		class="shadow-[0_0_6px] shadow-warning/45 ring-1 ring-warning/70"
																	>
																		{trait.label}
																	</Badge>
																</span>
															{:else if trait}
																<Badge size="xs" tone="cyan" class="cursor-help">
																	<span title={trait.description}>{trait.label}</span>
																</Badge>
															{/if}
														{/each}
													</span>
												{/if}
												<p class="px-3 pb-2 text-[10px] text-fg-faint">
													Planted {ago(asset.plantedAt, clock)}
													{#if asset.handler}
														· handler {asset.handler}{/if}
													{#if asset.goneAt}
														· leaves in {countdown(asset.goneAt, clock) ?? "soon"}{/if}
												</p>
												{#if asset.usable}
													<form
														method="POST"
														action="?/act"
														class="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line/10 px-3 py-1.5"
														use:enhance={actForm("cover", "")}
													>
														<input type="hidden" name="assetId" value={asset.id} />
														<input type="hidden" name="action" value="cover" />
														<ResourceRequirements
															inline
															title="Cover tracks cost"
															costs={{
																currency: INFILTRATION_ACTIONS.cover.cost,
																heat: INFILTRATION_ACTIONS.cover.heat
															}}
															{available}
														/>
														<Button
															type="submit"
															size="xs"
															variant="ghost"
															icon={IconCover}
															disabled={treasury < INFILTRATION_ACTIONS.cover.cost || acting === `cover-`}
															loading={acting === `cover-`}
														>
															Cover
														</Button>
													</form>
													{#if lastAction && lastAction.siteId === "" && lastAction.codename === asset.codename}
														<div class="px-3 pb-3">{@render actionResult(lastAction)}</div>
													{/if}
												{/if}
											</li>
										{/each}
									</ul>
								</div>
							{/each}
						</div>
					{:else}
						<EmptyState
							icon={IconAgent}
							title="No assets in {targetName} yet"
							subtitle="Plant a first foothold and the board fills with cells, their covers and their exposure."
						>
							{#snippet actions()}
								<Button size="sm" variant="secondary" icon={IconAdd} href="#plant-form">Recruit your first asset</Button
								>
							{/snippet}
						</EmptyState>
					{/if}
				</section>

				<!-- Sites -->
				<section aria-labelledby="sites-title">
					<h2 id="sites-title" class="section-title mb-2 flex-wrap">
						<IconTarget class="size-4 shrink-0" /> Sites in {targetName}
						{#if selectedAsset}
							<span class="ml-auto tracking-normal normal-case">
								Operator <span class="text-fg-soft">“{selectedAsset.codename}”</span>
							</span>
						{/if}
					</h2>
					{#if data.sites.length}
						<ul class="grid grid-cols-2 gap-2 sm:grid-cols-3">
							{#each data.sites as site (site.id)}
								{const Icon = $derived(SITE_ICON[site.kind as SiteKind] ?? IconShield)}
								{const open = $derived(openSiteId === site.id)}
								<li class="min-w-0">
									<button
										type="button"
										onclick={() => {
											openSiteId = open ? null : site.id;
											if (!open)
												setTimeout(
													() =>
														document
															.getElementById("site-workspace")
															?.scrollIntoView({ block: "nearest", behavior: "smooth" }),
													180
												);
										}}
										aria-expanded={open}
										aria-controls="site-workspace"
										class="flex h-full w-full flex-col gap-2 rounded-sm border p-3 text-left transition-colors {open
											? 'border-primary bg-primary/10'
											: 'border-line/15 bg-surface-2 hover:border-line/40 hover:bg-surface-4'}"
									>
										<span class="flex items-start justify-between gap-2">
											<span
												class="grid size-9 shrink-0 place-items-center rounded-sm {open
													? 'bg-primary text-primary-content'
													: 'bg-surface-7 text-fg-soft'}"
											>
												<Icon class="size-5" />
											</span>
											{#if site.known}
												<span class="data text-[11px] text-positive-fg" title="Security level">
													SEC {site.security}
												</span>
											{:else}
												<span class="text-[11px] text-fg-faint">unprobed</span>
											{/if}
										</span>
										<span class="min-w-0">
											<span class="block truncate text-sm font-medium text-fg">{site.name}</span>
											<span class="block truncate text-[11px] text-fg-muted">
												{SITE_TYPES[site.kind as SiteKind]?.label ?? "Site"} · {site.region}
											</span>
										</span>
										<span class="data mt-auto flex items-center gap-2.5 text-[11px] text-fg-muted">
											<span class="flex items-center gap-0.5" title="Access needed">
												<IconKey class="size-3" />L{site.accessRequired}
											</span>
											{#if site.files > 0}
												<span class="flex items-center gap-0.5 text-warning">
													<IconLock class="size-3" />{site.files}
												</span>
											{/if}
											{#if site.cameras > 0}
												<span class="flex items-center gap-0.5 text-primary-fg">
													<IconCam class="size-3" />{site.cameras}
												</span>
											{/if}
										</span>
									</button>
								</li>
							{/each}
						</ul>

						<!-- Site workspace -->
						{#if chosenSite}
							{const site = $derived(chosenSite)}
							{const Icon = $derived(SITE_ICON[site.kind as SiteKind] ?? IconShield)}
							<div
								id="site-workspace"
								class="panel mt-3 overflow-hidden"
								transition:slide={{ duration: prefersReducedMotion.current ? 0 : 160 }}
							>
								<div class="flex items-start gap-3 border-b border-line/15 bg-surface-5/50 p-4">
									<span class="grid size-12 shrink-0 place-items-center rounded-sm bg-primary/15 text-primary-fg">
										<Icon class="size-6" />
									</span>
									<div class="min-w-0 flex-1">
										<p class="section-title">
											{SITE_TYPES[site.kind as SiteKind]?.label ?? "Site"} · {site.region}
											<span class="data tracking-normal text-fg-faint">{site.code}</span>
										</p>
										<h3 class="break-words text-lg leading-tight font-semibold text-fg">{site.name}</h3>
										<p class="mt-1 text-xs text-fg-muted">{site.blurb}</p>
									</div>
									<IconButton
										type="button"
										icon={IconClose}
										label="Close site"
										variant="ghost"
										size="xs"
										shape="square"
										class="shrink-0"
										onclick={() => (openSiteId = null)}
									/>
								</div>

								<div class="space-y-4 p-4">
									<dl class="grid grid-cols-3 gap-2 text-center">
										<div class="rounded-sm bg-surface-3 px-2 py-2">
											<dt class="section-title justify-center">Security</dt>
											<dd class="data mt-0.5 text-sm text-fg">{site.known ? `L${site.security}` : "?"}</dd>
										</div>
										<div class="rounded-sm bg-surface-3 px-2 py-2">
											<dt class="section-title justify-center">Access</dt>
											<dd class="data mt-0.5 text-sm text-fg">L{site.accessRequired}</dd>
										</div>
										<div class="rounded-sm bg-surface-3 px-2 py-2">
											<dt class="section-title justify-center">Seen</dt>
											<dd class="data mt-0.5 truncate text-sm text-fg">
												{site.lastSeen ? dtg(site.lastSeen) : "Never"}
											</dd>
										</div>
									</dl>

									<!-- Quick actions -->
									<div class="grid grid-cols-1 gap-2 sm:grid-cols-3">
										{#each ["probe", "camera", "files"] as const as kind (kind)}
											{const spec = $derived(INFILTRATION_ACTIONS[kind])}
											{const blocked = $derived(blockedFor(kind, site))}
											{const chance = $derived(oddsFor(kind, site))}
											{const ActIcon = $derived(
												kind === "probe" ? IconFingerprint : kind === "camera" ? IconCam : IconLock
											)}
											<form
												method="POST"
												action="?/act"
												use:enhance={actForm(kind, site.id)}
												class="flex flex-col gap-2 rounded-sm border border-line/15 bg-surface-2 p-3"
											>
												<input type="hidden" name="assetId" value={selectedAsset?.id ?? ""} />
												<input type="hidden" name="siteId" value={site.id} />
												<input type="hidden" name="action" value={kind} />
												<span class="flex items-center gap-2.5">
													<OddsRing
														value={(chance ?? 0) / 100}
														dim={chance === null}
														size={36}
														textClass="text-[10px]"
														label="{spec.label} chance"
													>
														{#if chance === null}<ActIcon class="size-4 text-fg-muted" />{:else}{chance}<span
																class="text-[0.7em] text-fg-muted"
															>
																%
															</span>{/if}
													</OddsRing>
													<span class="min-w-0">
														<span class="block text-sm font-medium text-fg" title={spec.blurb}>{spec.label}</span>
														{#if blocked}
															<span class="block text-[11px] text-error">{blocked}</span>
														{:else}
															<ResourceRequirements
																inline
																costs={{ currency: spec.cost, heat: spec.heat }}
																{available}
															/>
														{/if}
													</span>
												</span>
												<Button
													type="submit"
													size="xs"
													variant={kind === "files" ? "primary" : "secondary"}
													block
													disabled={!!blocked}
													loading={acting === `${kind}-${site.id}`}
												>
													Run
												</Button>
											</form>
										{/each}
									</div>

									{#if lastAction && lastAction.siteId === site.id}
										{@render actionResult(lastAction)}
									{/if}

									<div>
										<h4 class="section-title mb-2">Cameras · {site.code}</h4>
										<CameraWall {site} systems={siteSession?.systems} />
									</div>

									{#if selectedAsset}
										<div>
											<h4 class="section-title mb-2">Operator terminal · “{selectedAsset.codename}”</h4>
											<IntrusionConsole
												session={siteSession}
												{site}
												asset={selectedAsset}
												{treasury}
												onResult={(d) => {
													if (d?.payload) {
														lastPayload = d.payload;
														focusResult();
													}
												}}
											/>
										</div>
									{:else}
										<p class="text-sm text-fg-muted">Plant an asset to work this site from the inside.</p>
									{/if}

									{#if lastPayload}
										<div
											class="flex items-start gap-2.5 rounded-sm border-l-2 px-3 py-2 text-sm {lastPayload.succeeded
												? 'border-positive bg-positive/5'
												: 'border-hostile bg-hostile/5'}"
											bind:this={resultEl}
											in:fade={{ duration: prefersReducedMotion.current ? 0 : 150 }}
										>
											<Badge size="xs" tone={lastPayload.succeeded ? "green" : "red"}>
												{lastPayload.succeeded ? "Deployed" : "Blocked"}
											</Badge>
											<p class="text-fg-body">
												{COVERT_OPS[lastPayload.kind as keyof typeof COVERT_OPS]?.label ?? "Payload"} against
												{lastPayload.target}:
												<span class="data">
													success {lastPayload.successChance}% · traced {lastPayload.attributionChance}%
												</span>.
												{#if lastPayload.stolen}
													<span class="data">${lastPayload.stolen.kept.toLocaleString()}</span> reached our treasury.
												{/if}
											</p>
										</div>
									{/if}

									{#if siteSession?.systems?.mapped && siteSession.systems.files !== "open" && selectedAsset}
										<div>
											<h4 class="section-title mb-2">File share · {site.code}</h4>
											<p class="text-sm text-fg-muted">
												{siteSession.systems.files === "none"
													? "This network keeps no file share worth reading."
													: "The files sit on the file share. Hop to it from the terminal (hop files) to browse them."}
											</p>
										</div>
									{/if}

									{#if siteSession?.systems?.files === "open" && selectedAsset}
										<div>
											<h4 class="section-title mb-2">File share · {site.code}</h4>
											{#if siteSession.systems.dataSets.length}
												<p class="mb-2 text-xs text-fg-muted">
													On the share: {siteSession.systems.dataSets.join(", ")}.
												</p>
											{/if}
											<FileSystemExplorer
												{site}
												assetId={selectedAsset.id}
												{targetName}
												{copiedIds}
												cracks={siteSession.deep?.cracks}
												onResult={(d) => {
													if (d?.exfil) focusResult();
												}}
											/>
										</div>
									{/if}
								</div>
							</div>
						{/if}
					{:else}
						<div class="panel">{@render emptyState(IconTarget, `No known sites in ${targetName}.`)}</div>
					{/if}
				</section>

				<!-- Dossier: the copied documents are read on the target's state page. -->
				{#if dossierHref}
					<a
						href={dossierHref}
						class="panel-interactive flex items-center gap-3 rounded-sm p-3 text-sm"
						aria-label="Dossier on {targetName}: open the state page"
					>
						<IconLock class="size-5 shrink-0 text-warning" />
						<span class="min-w-0 flex-1">
							<span class="section-title block">Dossier</span>
							<span class="block truncate text-fg">
								{data.files.length
									? `${data.files.length} file${data.files.length === 1 ? "" : "s"} on ${targetName}`
									: `Nothing copied from ${targetName} yet`}
							</span>
						</span>
						<span class="shrink-0 text-xs font-semibold text-primary-fg">{targetName} page →</span>
					</a>
				{/if}

				<!-- Activity log -->
				<section class="panel p-4" aria-labelledby="log-title">
					<h2 id="log-title" class="section-title mb-3"><IconHistory class="size-4" /> Activity log</h2>
					{#if data.actions.length}
						<ol>
							{#each data.actions as entry, i (entry.action.id)}
								<li class="relative flex gap-3 pb-3 last:pb-0" out:vanish>
									{#if i < data.actions.length - 1}
										<span class="absolute top-7 bottom-0 left-[13px] w-px bg-line/20" aria-hidden="true"></span>
									{/if}
									<span
										class="relative mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border {entry.action
											.success
											? 'border-positive/50 bg-positive/15 text-positive-fg'
											: 'border-line/30 bg-surface-4 text-fg-muted'}"
									>
										{#if entry.action.action === "cover"}<IconCover class="size-3.5" />
										{:else if entry.action.action === "camera"}<IconCam class="size-3.5" />
										{:else if entry.action.action === "files"}<IconLock class="size-3.5" />
										{:else}<IconFingerprint class="size-3.5" />{/if}
									</span>
									<div class="min-w-0 flex-1">
										<p class="flex flex-wrap items-center gap-x-2 text-sm">
											<span class="font-medium text-fg">
												{INFILTRATION_ACTIONS[entry.action.action as InfiltrationActionKind]?.label ??
													entry.action.action}
											</span>
											<span class="text-xs text-fg-muted">“{entry.codename}”</span>
											<span class="data ml-auto text-[11px] {heatText(entry.action.heatAfter)}">
												{entry.action.heatAfter}°
											</span>
										</p>
										<p class="text-xs text-fg-soft">{entry.action.detail}</p>
										<p class="data text-[11px] text-fg-faint">{dtg(entry.action.createdAt)}</p>
									</div>
								</li>
							{/each}
						</ol>
					{:else}
						{@render emptyState(IconHistory, "No network activity yet. Probe a site to start.")}
					{/if}
				</section>
			</div>

			<!-- ── Side rail: planting, enemy assets ─────────────────────── -->
			<div class="min-w-0 space-y-6 self-start lg:sticky lg:top-4">
				<form
					id="plant-form"
					method="POST"
					action="?/plant"
					class="panel scroll-mt-4"
					use:enhance={plantForm}
					aria-labelledby="plant-title"
				>
					<input type="hidden" name="targetStateId" value={data.selectedTargetId} />
					<h2
						id="plant-title"
						class="section-title px-4 pt-3 pb-2"
						title="Each live foothold adds +{Math.round(
							NETWORK_ASSET_BONUS.SUCCESS_PER_ASSET * 100
						)}% success and −{Math.round(
							NETWORK_ASSET_BONUS.ATTRIBUTION_PER_ASSET * 100
						)}% attribution to cyber operations and psyops (max {NETWORK_ASSET_BONUS.CAP})."
					>
						<IconAdd class="size-4" /> Plant an asset
					</h2>
					<fieldset class="grid min-w-0 grid-cols-3 gap-1.5 px-4">
						<legend class="sr-only">Asset type</legend>
						{#each ASSET_KINDS as kind (kind)}
							{const spec = $derived(INFILTRATION_ASSETS[kind])}
							{const Icon = $derived(ASSET_ICON[kind])}
							<label
								title={spec.blurb}
								class={[
									"group flex cursor-pointer flex-col items-center gap-1 rounded-sm border border-line/15 bg-surface-2 px-1 py-2.5 text-center transition-colors hover:border-line/40 has-[:checked]:border-primary has-[:checked]:bg-primary/10 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary/60",
									{ "opacity-60": treasury < spec.cost }
								]}
							>
								<input type="radio" name="kind" value={kind} bind:group={plantKind} class="sr-only" />
								<Icon class="size-5 text-fg-muted group-has-[:checked]:text-primary-fg" />
								<span class="text-xs leading-tight font-medium text-fg">{spec.label}</span>
								<span class="data text-[10px] text-fg-muted">{money(spec.cost)} · L{spec.access}</span>
							</label>
						{/each}
					</fieldset>
					<div class="space-y-3 p-4">
						<p class="text-xs text-fg-muted">{INFILTRATION_ASSETS[plantKind].blurb}</p>
						<ResourceRequirements inline costs={plantCosts} {available} />
						<Button
							type="submit"
							variant="primary"
							block
							loading={planting}
							loadingText="Planting…"
							disabled={atCapacity || !!plantWait || treasury < INFILTRATION_ASSETS[plantKind].cost}
							title={plantWait
								? `Recruiting in one state has a ${INFILTRATION.PLANT_COOLDOWN_HOURS}h cooldown.`
								: undefined}
						>
							{atCapacity
								? `Network full (${INFILTRATION.MAX_ASSETS_PER_TARGET} assets)`
								: plantWait
									? `Recruiters lying low · ${plantWait}`
									: `Plant ${INFILTRATION_ASSETS[plantKind].label.toLowerCase()}`}
						</Button>
						<p class="text-[11px] text-fg-faint">
							One recruitment per {INFILTRATION.PLANT_COOLDOWN_HOURS}h in each state.
						</p>
					</div>
				</form>

				<section class="panel p-4" aria-labelledby="enemy-title">
					<h2
						id="enemy-title"
						class="section-title mb-2"
						title="Turning one is a long shot, but a double agent brings files."
					>
						<IconAlert class="size-4" /> Enemy assets in {data.state.name}
					</h2>
					{#if data.enemyAssets.length}
						<ul class="space-y-2">
							{#each data.enemyAssets as enemy (enemy.id)}
								<li class="flex items-center gap-3 rounded-sm bg-surface-3 p-2">
									<OddsRing value={enemy.heat / 100} color={heatColor(enemy.heat)} size={42} label="Heat">
										<SpyPortrait seed={enemy.portrait} alive={!enemy.doubleAgent} size={30} />
									</OddsRing>
									<div class="min-w-0 flex-1">
										<p class="truncate text-sm font-medium text-fg">“{enemy.codename}”</p>
										<p class="truncate text-[11px] text-fg-muted">
											{INFILTRATION_ASSETS[enemy.kind as AssetKind]?.label ?? "Asset"} · {enemy.owner}
										</p>
									</div>
									{#if enemy.doubleAgent}
										<Badge size="xs" tone="green">Ours now</Badge>
									{:else}
										<form
											method="POST"
											action="?/flip"
											use:enhance={() => {
												flippingId = enemy.id;
												return async ({ result, update }) => {
													flippingId = null;
													await update({ reset: false });
													toastResult(result);
												};
											}}
										>
											<input type="hidden" name="assetId" value={enemy.id} />
											<Button
												type="submit"
												size="xs"
												variant="secondary"
												loading={flippingId === enemy.id}
												disabled={treasury < INFILTRATION.FLIP_COST}
												title="Try to turn this asset into a double agent"
											>
												Turn · <span class="data">{money(INFILTRATION.FLIP_COST)}</span>
											</Button>
										</form>
									{/if}
								</li>
							{/each}
						</ul>
					{:else}
						{@render emptyState(IconShield, "No hostile assets known to be operating here.")}
					{/if}
				</section>
			</div>
		</div>
	{/if}
</PageContainer>
