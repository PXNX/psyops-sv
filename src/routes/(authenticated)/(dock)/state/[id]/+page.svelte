<!-- src/routes/(authenticated)/(dock)/state/[id]/+page.svelte -->
<!-- A nation's dossier: cover with flag and seal, key figures, head of state
     and cabinet, regions, resources, tax schedule and the travel papers the
     viewer holds for this state. -->
<script lang="ts">
	import HoldButton from "#lib/component/ui/HoldButton.svelte";
	import Muster from "#lib/component/live/Muster.svelte";
	import { goodLabel } from "#lib/config/index.js";
	import { toast, toastResult } from "#lib/ui/toast.svelte.js";
	import WarHistory from "#lib/component/WarHistory.svelte";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentHome20Filled from "~icons/fluent/home-20-filled";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentMoney20Filled from "~icons/fluent/money-20-filled";
	import FluentOrganization20Filled from "~icons/fluent/organization-20-filled";
	import FluentVote20Filled from "~icons/fluent/vote-20-filled";
	import FluentLightbulb20Filled from "~icons/fluent/lightbulb-20-filled";
	import FluentWarning20Filled from "~icons/fluent/warning-20-filled";
	import FluentGlobe20Filled from "~icons/fluent/globe-20-filled";
	import FluentBuilding20Filled from "~icons/fluent/building-20-filled";
	import FluentMegaphone20Filled from "~icons/fluent/megaphone-20-filled";
	import FluentReceiptMoney20Filled from "~icons/fluent/receipt-money-20-filled";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import FluentEdit20Filled from "~icons/fluent/edit-20-filled";
	import FluentShieldError20Filled from "~icons/fluent/shield-error-20-filled";
	import FluentBookCompass24Filled from "~icons/fluent/book-compass-24-filled";
	import FluentProhibited20Filled from "~icons/fluent/prohibited-20-filled";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import Logo from "#lib/component/Logo.svelte";
	import ResourceIcon from "#lib/component/ResourceIcon.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import Modal from "#lib/component/Modal.svelte";
	import DossierArt from "./DossierArt.svelte";
	import Button from "#lib/component/ui/Button.svelte";
	import IconButton from "#lib/component/ui/IconButton.svelte";
	import Badge from "#lib/component/ui/Badge.svelte";
	import { formatDate } from "#lib/utils/formatting.js";
	import { celebrate } from "#lib/utils/celebrate.js";
	import { EFFECT_TONE, effectLabel } from "#lib/utils/covert.js";
	import { countdown } from "#lib/utils/military.js";
	import { enhance } from "$app/forms";
	import EditStateSheet from "./EditStateSheet.svelte";
	import { IhlRecord } from "#lib/component/strike/index.js";
	import { STANCE_TONE, stanceLabel } from "#lib/config/index.js";
	import IntelValue from "#lib/component/intel/IntelValue.svelte";
	import IntelPanel from "#lib/component/intel/IntelPanel.svelte";
	import StateDossier from "#lib/component/intel/StateDossier.svelte";
	import type { Estimate } from "#lib/utils/intel-estimate.js";

	const { data } = $props();

	let showWarModal = $state(false);
	let isDeclaringWar = $state(false);
	let showBailoutModal = $state(false);
	let isBailingOut = $state(false);
	let showVisaSheet = $state(false);
	let isApplyingResidence = $state(false);
	let showEditStateSheet = $state(false);
	let papersEl = $state<HTMLElement | null>(null);

	// The dossier is read section by section, like a file with index tabs.
	type DossierSection = "government" | "parliament" | "chronicle" | "papers" | "economy" | "war";
	let activeSection = $state<DossierSection>("government");

	const sections = $derived([
		{ key: "government" as const, label: "Government", count: data.ministers.length + (data.president ? 1 : 0) },
		{ key: "parliament" as const, label: "Parliament", count: data.parliamentMembers.length },
		{ key: "chronicle" as const, label: "Chronicle", count: data.chronicle?.council.length ?? 0 },
		{ key: "papers" as const, label: "Papers", count: null },
		{ key: "economy" as const, label: "Economy", count: data.taxes.length },
		{
			key: "war" as const,
			label: "War record",
			count: (data.activeWars?.length ?? 0) + data.warHistory.length
		}
	]);

	const hasGovernment = $derived(!!data.president || data.ministers.length > 0 || data.parliamentMembers.length > 0);

	const ministryNames: Record<string, string> = {
		economy: "Economy",
		foreign_affairs: "Foreign Affairs",
		defense: "Defence"
	};

	function getTimeRemaining(endDate: string | Date) {
		const diff = new Date(endDate).getTime() - Date.now();
		if (diff <= 0) return null;
		const days = Math.floor(diff / 86_400_000);
		const hours = Math.floor((diff % 86_400_000) / 3_600_000);
		const minutes = Math.floor((diff % 3_600_000) / 60_000);
		if (days > 0) return `${days}d ${hours}h`;
		if (hours > 0) return `${hours}h ${minutes}m`;
		return `${minutes}m`;
	}

	const electionState = $derived.by(() => {
		if (!data.nextElection) return null;
		const now = new Date();
		if (now < new Date(data.nextElection.startDate)) return "scheduled";
		if (now <= new Date(data.nextElection.endDate)) return "active";
		return null;
	});

	const resourceEntries = $derived(
		(["oil", "steel", "chromium", "tungsten", "rubber", "aluminium"] as const)
			.map((name) => ({ name, estimate: data.stats.resources[name] }))
			.filter((r): r is { name: typeof r.name; estimate: Estimate } => !!r.estimate)
	);

	const taxNames: Record<string, string> = {
		mining: "Mining",
		production: "Production",
		market_transaction: "Market sales",
		income: "Income"
	};

	const foreign = $derived(data.intel.relation !== "self");

	const donorStance = $derived(
		data.bailoutDonor ? (data.stancesAbout.find((s) => s.stateId === data.bailoutDonor!.stateId)?.stance ?? 0) : 0
	);
	const stanceTone = (stance: number) => STANCE_TONE[stanceLabel(stance)];
	const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

	type Office = { href: string; label: string; icon: typeof FluentBuilding20Filled; tone: string };
	const offices = $derived.by(() => {
		const list: Office[] = [];
		if (data.parliamentMembers.length > 0 || data.nextElection)
			list.push({
				href: `/state/${data.state.id}/parliament`,
				label: "Parliament",
				icon: FluentOrganization20Filled,
				tone: "text-politics"
			});
		list.push({
			href: `/state/${data.state.id}/construction`,
			label: "Construction",
			icon: FluentBuilding20Filled,
			tone: "text-primary-fg"
		});
		list.push({
			href: `/state/${data.state.id}/budget`,
			label: "Treasury",
			icon: FluentReceiptMoney20Filled,
			tone: "text-positive"
		});
		if (hasGovernment && (data.isPresident || data.isOwnEconomyMinister))
			list.push({
				href: `/state/${data.state.id}/economy`,
				label: "Economy",
				icon: FluentMoney20Filled,
				tone: "text-positive"
			});
		if (hasGovernment && (data.isPresident || data.isOwnForeignMinister))
			list.push({
				href: `/state/${data.state.id}/foreign-affairs`,
				label: "Foreign Affairs",
				icon: FluentGlobe20Filled,
				tone: "text-friendly"
			});
		return list;
	});

	const description = $derived(data.state.description || `State of ${data.state.name} in PsyOps.`);
</script>

<svelte:head>
	<title>{data.state.name}</title>
	<meta name="description" content={description} />

	<!-- Open Graph -->
	<meta property="og:type" content="website" />
	<meta property="og:title" content={data.state.name} />
	<meta property="og:description" content={description} />
	{#if data.state.logo}
		<meta property="og:image" content={data.state.logo} />
	{/if}

	<!-- Twitter Card -->
	<meta name="twitter:card" content="summary" />
	<meta name="twitter:title" content={data.state.name} />
	<meta name="twitter:description" content={description} />
	{#if data.state.logo}
		<meta name="twitter:image" content={data.state.logo} />
	{/if}
</svelte:head>

<PageContainer maxWidth="5xl">
	{#if data.firstPresidentDetail}
		<aside
			class="panel rounded-sm p-4 mb-4 border-l-4 border-positive/60 flex items-start gap-3"
			role="note"
			aria-label="Your first presidency"
		>
			<FluentLightbulb20Filled class="size-5 mt-0.5 shrink-0 text-positive" />
			<div class="text-sm text-fg-body space-y-1">
				<p class="font-serif font-bold text-fg">You are President — a field note</p>
				<p>
					You speak for this state: declare war, appoint ministers and governors, and spend the treasury through your
					Economy Minister. Other states' civilians judge those actions — a declaration of war turns them against you,
					while a bailout buys goodwill. This note appears only once.
				</p>
			</div>
		</aside>
	{/if}

	<div class="panel relative mb-4 overflow-hidden rounded-sm">
		<DossierArt class="pointer-events-none absolute inset-x-0 top-0 h-full w-full opacity-70" />
		<div class="relative">
			<!-- Dossier cover -->
			<header
				class="rounded-sm p-5 relative overflow-hidden border-t-4"
				style="border-top-color: {data.state.background || 'var(--color-line)'}"
			>
				{#if data.isPresident}
					<IconButton
						icon={FluentEdit20Filled}
						label="Edit State"
						variant="secondary"
						size="sm"
						class="absolute top-4 right-4"
						onclick={() => (showEditStateSheet = true)}
					/>
				{/if}

				<div class="flex items-start gap-4 pr-12">
					<!-- Flag with the bloc seal pinned to its corner -->
					<div class="relative shrink-0">
						<div
							class="size-20 sm:size-24 rounded-sm overflow-hidden bg-surface-4 border border-line/25 shadow-[0_2px_8px_rgba(0,0,0,0.45)]"
						>
							{#if data.state.logo}
								<img
									loading="lazy"
									decoding="async"
									src={data.state.logo}
									alt={data.state.name}
									class="w-full h-full object-cover"
								/>
							{:else}
								<div class="size-full flex items-center justify-center">
									<FluentFlag20Filled class="size-8 text-fg-muted/60" />
								</div>
							{/if}
						</div>
						{#if data.bloc}
							<a
								href="/bloc/{data.bloc.id}"
								class="animate-stamp absolute -bottom-2 -right-2 size-9 rounded-full overflow-hidden flex items-center justify-center"
								style="background-color: {data.bloc.color}; --stamp-tilt: 8deg"
								title={data.bloc.name}
							>
								{#if data.bloc.logo}
									<img
										loading="lazy"
										decoding="async"
										src={data.bloc.logo}
										alt={data.bloc.name}
										class="w-full h-full object-cover"
									/>
								{:else}
									<FluentFlag20Filled class="size-4 text-fg" />
								{/if}
							</a>
						{/if}
					</div>

					<div class="min-w-0 flex-1">
						<h1 class="font-serif text-3xl sm:text-4xl font-black text-fg break-words leading-tight">
							{data.state.name}
						</h1>
						<p class="mt-1 text-xs text-fg-muted flex flex-wrap gap-x-2 gap-y-0.5">
							<span>Est. {formatDate(data.state.createdAt)}</span>
							{#if data.bloc}
								<span aria-hidden="true">·</span>
								<span class="font-medium" style="color: {data.bloc.color};">{data.bloc.name}</span>
							{/if}
						</p>
					</div>
				</div>

				{#if data.state.description}
					<p class="mt-4 font-serif italic text-sm sm:text-base text-fg-soft max-w-2xl">{data.state.description}</p>
				{/if}

				{#if data.isPresident || data.canDeclareWar || data.isForeignMinister || data.bailoutDonor}
					<div class="mt-4 pt-4 border-t border-line/15 flex flex-wrap gap-2">
						{#if data.bailoutDonor}
							<Button
								type="button"
								variant="soft-amber"
								size="sm"
								icon={FluentMoney20Filled}
								onclick={() => (showBailoutModal = true)}
							>
								Bail Out
							</Button>
						{/if}
						{#if data.isPresident}
							{#if !data.bloc}
								<Button href="/bloc" variant="soft-purple" size="sm" icon={FluentFlag20Filled}>Join Bloc</Button>
							{/if}
							<Button href="/inbox" variant="soft-amber" size="sm" icon={FluentMegaphone20Filled}>Broadcast</Button>
						{/if}
						{#if data.canDeclareWar}
							<Button
								type="button"
								variant="danger"
								size="sm"
								icon={FluentShieldError20Filled}
								onclick={() => (showWarModal = true)}
							>
								Declare War
							</Button>
						{/if}
						{#if data.isForeignMinister}
							<form
								method="POST"
								action="?/sanction"
								use:enhance={() =>
									async ({ result, update }) => {
										await update();
										toastResult(result);
									}}
							>
								<Button type="submit" variant="soft-red" size="sm" icon={FluentProhibited20Filled}>
									Impose Sanction
								</Button>
							</form>
						{/if}
					</div>
				{/if}
			</header>
		</div>
	</div>

	{#if data.state.martialLawUntil && new Date(data.state.martialLawUntil) > new Date()}
		<div class="paper relative mb-4 overflow-hidden rounded-sm px-4 py-3 pr-24 sm:pr-32">
			<span class="stamp animate-stamp absolute top-3 right-3" style="--stamp-tilt: -7deg; --rise-delay: 80ms">
				Martial law
			</span>
			<p class="font-mono text-[9px] uppercase tracking-[0.24em] text-fg-muted">Notice · Office of the President</p>
			<p class="mt-1 font-serif text-sm leading-relaxed text-fg-soft">
				<strong class="font-bold text-fg">Martial law is in force.</strong> Parliamentary elections are suspended until
				<span class="data">{formatDate(data.state.martialLawUntil)}</span>.
			</p>
		</div>
	{/if}

	<!-- Vital statistics: a small set of cards, each opening its own desk -->
	<section aria-label="Key figures">
		{#snippet statCard(
			label: string,
			value: Estimate,
			Icon: typeof FluentPeople20Filled,
			tone: string,
			href: string,
			hint?: string
		)}
			<a
				{href}
				title={value.kind === "exact" ? hint : undefined}
				class="panel-interactive group rounded-sm p-3 sm:p-4 no-underline"
			>
				<span class="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-fg-muted">
					<Icon class="size-3.5 {tone}" />{label}
				</span>
				<IntelValue estimate={value} variant="block" class="mt-1 group-hover:text-primary-hover" />
			</a>
		{/snippet}
		<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
			{@render statCard(
				"Civilians",
				data.stats.civilians,
				FluentPeople20Filled,
				"text-friendly",
				`/state/${data.state.id}/civilians`
			)}
			{@render statCard(
				"Residents",
				data.stats.residents,
				FluentPeople20Filled,
				"text-friendly",
				`/state/${data.state.id}/residents`
			)}
			{@render statCard(
				"Power",
				data.stats.power,
				FluentShield20Filled,
				"text-positive",
				`/state/${data.state.id}/power`,
				"Breakdown and ranking"
			)}
			{@render statCard(
				"State debt",
				data.stats.debt,
				FluentMoney20Filled,
				"text-warning",
				`/state/${data.state.id}/debt`,
				"Lenders and debt-to-GDP"
			)}
		</div>
		<div class="mt-2 flex flex-wrap gap-2">
			<a
				href="/state/{data.state.id}/region"
				class="panel-muted rounded-sm px-2.5 py-1.5 text-xs text-fg-soft hover:text-primary-fg"
			>
				<span class="text-fg-muted">Regions</span> <strong class="font-mono text-fg">{data.regions.length}</strong>
			</a>
			<div class="panel-muted rounded-sm px-2.5 py-1.5 text-xs text-fg-soft">
				<span class="text-fg-muted">GDP (est.)</span>
				<strong class="text-fg"><IntelValue estimate={data.stats.gdp} /></strong>
			</div>
			<a
				href="/state/{data.state.id}/energyusage"
				class="panel-muted rounded-sm px-2.5 py-1.5 text-xs text-fg-soft hover:text-primary-fg"
			>
				<span class="text-fg-muted">Energy</span>
				<strong class="text-fg">
					{#if data.stats.energy}<IntelValue estimate={data.stats.energy.used} /> / <IntelValue
							estimate={data.stats.energy.available}
							unit=" MW"
						/>{:else}<span class="font-mono">0 / 0 MW</span>{/if}
				</strong>
			</a>
		</div>
	</section>

	{#if data.stability !== null}
		<a
			href="/state/{data.state.id}/stability"
			class="panel rounded-sm p-4 sm:p-5 mt-4 flex flex-wrap items-center gap-3 hover:border-primary/40 transition-colors"
			aria-label="Regime stability — see how it is calculated"
		>
			<span class="min-w-0 flex-1">
				<span class="section-title">Regime stability</span>
				<span class="block text-[11px] text-fg-muted">
					{data.stability < 30 ? "At risk of unrest" : data.stability < 60 ? "Uneasy" : "Loyal civilians"} · see how this
					is calculated →
				</span>
			</span>
			<span class="font-mono text-xl font-bold text-fg">
				{data.stability}<span class="text-sm text-fg-muted">/100</span>
			</span>
		</a>
	{/if}

	<!-- Today's roll call -->
	<Muster kind="state" id={data.state.id} class="mt-4" />

	<!-- Document index: the dossier is read by section -->
	<nav class="mt-5 flex items-stretch gap-1 overflow-x-auto border-b border-line/25" aria-label="Dossier sections">
		<span
			class="hidden shrink-0 items-center pr-2 font-mono text-[9px] uppercase tracking-[0.22em] text-fg-faint sm:flex"
		>
			Index
		</span>
		{#each sections as s (s.key)}
			<button
				type="button"
				aria-pressed={activeSection === s.key}
				onclick={() => (activeSection = s.key)}
				class="tap-target flex shrink-0 items-center gap-1.5 rounded-t-sm border border-b-0 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.1em] transition-colors {activeSection ===
				s.key
					? 'border-line/30 bg-surface-2 text-fg'
					: 'border-transparent text-fg-muted hover:text-fg'}"
			>
				{s.label}
				{#if s.count != null}
					<span class="text-[9px] text-fg-muted">{s.count}</span>
				{/if}
			</button>
		{/each}
	</nav>

	{#if activeSection === "chronicle"}
		{#if data.chronicle}
			<section class="panel rounded-sm p-4 sm:p-5 mt-4 space-y-3" aria-label="Chronicle council">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<h2 class="section-title">Chronicle council</h2>
					<span class="text-[11px] text-fg-muted">
						{data.chronicle.polityName} · tick {data.chronicle.tick} · seed {data.chronicle.seed}
					</span>
				</div>
				<div class="flex flex-wrap items-baseline gap-3">
					<span class="font-mono text-xl font-bold text-fg">
						{data.chronicle.mood.score}<span class="text-sm text-fg-muted">/100</span>
					</span>
					<span class="text-sm text-fg-body capitalize">{data.chronicle.mood.label} civilians</span>
					<span class="text-xs text-fg-muted">the mood this council's rule produces</span>
				</div>
				<div class="flex flex-wrap gap-1.5">
					{#each data.chronicle.mood.factors as factor (factor.key)}
						<span
							class="rounded-sm border border-line/15 bg-surface-2/50 px-2 py-0.5 text-[11px] text-fg-muted"
							title={factor.blurb}
						>
							{factor.label}
							<span class="font-mono {factor.value >= 0 ? 'text-positive-fg' : 'text-hostile-fg'}"
								>{factor.value >= 0 ? "+" : ""}{factor.value}</span
							>
						</span>
					{/each}
				</div>
				<ul class="grid gap-2 sm:grid-cols-2">
					{#each data.chronicle.council as member (member.id)}
						<li class="flex items-center gap-2 rounded-sm border border-line/10 bg-surface-2/40 px-2 py-1.5">
							<span class="min-w-0 flex-1">
								<span class="block truncate text-sm text-fg">{member.name}</span>
								<span class="block truncate text-[11px] text-fg-muted">
									{member.office} · {member.company ?? "no charter"} · {member.party} · {member.temperament}
								</span>
							</span>
							<span
								class="shrink-0 rounded-sm border px-1 py-0.5 text-[9px] uppercase tracking-[0.1em] {member.kind ===
								'bot'
									? 'border-line/20 bg-surface-3 text-fg-faint'
									: 'border-primary/30 bg-primary/10 text-primary-fg'}"
							>
								{member.kind === "bot" ? "Bot" : "Player"}
							</span>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	{/if}

	<div class="mt-5 space-y-6">
		<div class="space-y-6">
			<!-- Head of state & cabinet -->
			{#if activeSection === "government"}
				{#if hasGovernment || data.nextElection}
					<section class="panel rounded-sm p-4 sm:p-5 space-y-4">
						<div class="flex flex-wrap items-center justify-between gap-2">
							<h2 class="section-title">Government</h2>
							<a
								href="/state/{data.state.id}/ministry"
								class="text-xs text-fg-muted hover:text-primary-hover transition-colors"
							>
								All ministries →
							</a>
						</div>

						{#if data.president}
							<div class="flex items-center gap-3">
								<UserLink
									id={data.president.userId}
									name={data.president.name}
									avatar={data.president.logo}
									party={{ abbreviation: data.president.partyAbbreviation, color: data.president.partyColor }}
									subtitle="President · Term {data.president.term} · since {formatDate(data.president.electedAt)}"
									size="md"
									class="min-w-0"
								/>
							</div>
						{/if}

						{#if data.ministers.length > 0}
							<ul class="grid sm:grid-cols-2 gap-x-6 gap-y-3 pt-3 border-t border-line/10">
								{#each data.ministers as minister (minister.userId)}
									<li class="min-w-0">
										<UserLink
											id={minister.userId}
											name={minister.name}
											avatar={minister.logo}
											party={{ abbreviation: minister.partyAbbreviation, color: minister.partyColor }}
											subtitle="Minister of {ministryNames[minister.ministry] ?? minister.ministry.replace(/_/g, ' ')}"
										/>
									</li>
								{/each}
							</ul>
						{/if}
					</section>
				{/if}
			{/if}

			<!-- Parliament: seats, the next election and the docket -->
			{#if activeSection === "parliament"}
				<section class="panel rounded-sm p-4 sm:p-5 space-y-4">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<h2 class="section-title">Parliament</h2>
						<a
							href="/state/{data.state.id}/parliament"
							class="text-xs text-fg-muted hover:text-primary-hover transition-colors"
						>
							Enter the chamber →
						</a>
					</div>

					{#if data.parliamentMembers.length > 0}
						<div class="flex items-center gap-3">
							<div class="flex -space-x-2 shrink-0">
								{#each data.parliamentMembers.slice(0, 5) as member (member.userId)}
									<Logo
										src={member.logo}
										alt=""
										class="size-7 rounded-full"
										placeholderGradient="from-surface-13 to-surface-6"
									/>
								{/each}
							</div>
							<span class="flex-1 min-w-0 text-sm text-fg-soft">
								{data.parliamentMembers.length}{data.parliamentMembers.length >= 20 ? "+" : ""} seats in parliament
							</span>
						</div>
					{:else}
						<p class="text-sm text-fg-muted">No seats filled yet.</p>
					{/if}

					{#if data.nextElection && electionState}
						{const isActive = $derived(electionState === "active")}
						<a
							href="/state/{data.state.id}/election/{data.nextElection.id}"
							class="group flex items-center gap-3 rounded-sm p-3 border transition-colors {isActive
								? 'bg-primary/12 border-primary/35 hover:border-primary/60'
								: 'bg-surface-4/60 border-line/15 hover:border-primary/40'}"
						>
							<FluentVote20Filled class="size-5 shrink-0 {isActive ? 'text-primary-fg' : 'text-friendly'}" />
							<div class="flex-1 min-w-0">
								<p class="text-sm font-bold text-fg flex items-center gap-2 flex-wrap">
									{data.nextElection.isInaugural ? "Founding election" : "Parliamentary election"}
									{#if isActive}<Badge tone="amber" size="xs">Polls open</Badge>{/if}
								</p>
								<p class="text-xs text-fg-muted truncate">
									{data.nextElection.totalSeats} seats ·
									{#if isActive}
										closes in {getTimeRemaining(data.nextElection.endDate) ?? "moments"}
									{:else}
										opens in {getTimeRemaining(data.nextElection.startDate) ?? "moments"}
									{/if}
								</p>
							</div>
							{#if isActive}
								<span class="shrink-0 text-xs font-semibold text-primary-fg group-hover:text-primary-soft">Vote →</span>
							{:else}
								<FluentChevronRight20Filled class="size-4 shrink-0 text-fg-muted group-hover:text-primary-hover" />
							{/if}
						</a>
						{#if data.nextElection.isInaugural && !isActive}
							<Button href="/party/create" variant="secondary" size="sm">Found a Party</Button>
						{/if}
					{/if}

					<div class="flex flex-wrap gap-2 border-t border-line/10 pt-3">
						<Button href="/state/{data.state.id}/proposal" variant="secondary" size="sm">Legislative docket</Button>
						<Button href="/state/{data.state.id}/history" variant="secondary" size="sm">State history</Button>
					</div>
				</section>
			{/if}

			<!-- Offices of state -->
			{#if activeSection === "government"}
				<nav class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2" aria-label="State offices">
					{#each offices as office (office.href)}
						<a href={office.href} class="group panel-interactive rounded-sm p-3 flex items-center gap-2 min-w-0">
							<office.icon class="size-5 shrink-0 {office.tone}" />
							<span
								class="text-sm font-semibold leading-tight text-fg-body group-hover:text-primary-hover transition-colors"
							>
								{office.label}
							</span>
						</a>
					{/each}
				</nav>

				{#if data.supply}
					<section class="panel rounded-sm p-4 animate-rise-in space-y-3">
						<div class="flex items-center justify-between gap-3">
							<h2 class="section-title">Supply network</h2>
							<span
								class="data text-sm {data.supply.average >= 0.9
									? 'text-positive-fg'
									: data.supply.average >= 0.7
										? 'text-warning'
										: 'text-hostile-fg'}"
							>
								{Math.round(data.supply.average * 100)}% avg
							</span>
						</div>
						<div class="grid gap-2 text-xs text-fg-muted sm:grid-cols-3">
							<div>Active regions <span class="data text-fg">{data.supply.regions}</span></div>
							<div>
								Worst supply <span class="data {data.supply.worst < 0.7 ? 'text-hostile-fg' : 'text-fg'}">
									{Math.round(data.supply.worst * 100)}%
								</span>
							</div>
							<div>Blockaded <span class="data text-fg">{data.supply.blockaded ? "Yes" : "No"}</span></div>
						</div>
						<p class="text-xs text-fg-muted">
							Bridges, ports and depots keep forces and factories supplied; strikes on them lower it.
						</p>
					</section>
				{/if}
			{/if}

			{#if activeSection === "war"}
				{#if data.warHistory.length > 0}
					<section class="space-y-3">
						<h2 class="section-title">War Record</h2>
						<WarHistory wars={data.warHistory} />
					</section>
					<div class="mt-4">
						<Button href="/state/{data.state.id}/history" size="sm" variant="secondary">Full history →</Button>
					</div>
				{/if}
			{/if}
		</div>
		<div class="space-y-6">
			<!-- Fog of war: what the viewer's state knows here, and its dossier -->
			{#if activeSection === "war"}
				{#if foreign}
					<IntelPanel
						stateId={data.state.id}
						stateName={data.state.name}
						relation={data.intel.relation}
						level={data.intel.level}
						canRunOps={data.intel.canRunOps}
					/>
					{#if data.dossier}
						<StateDossier files={data.dossier} stateId={data.state.id} />
					{/if}
				{/if}

				<!-- Conduct in war: public international humanitarian law record -->
				<IhlRecord record={data.ihl} />

				<!-- At war: front reports -->
				{#if data.activeWars && data.activeWars.length > 0}
					<section class="space-y-2">
						<h2 class="section-title">At War</h2>
						{#each data.activeWars as war (war.id)}
							{const opponent = $derived(war.isAttacker ? war.defender : war.attacker)}
							<a
								href="/war/{war.id}"
								class="group flex items-center gap-3 rounded-sm p-3 sm:p-4 transition-colors {war.isAttacker
									? 'bg-red-600/10 border border-red-500/30 hover:border-red-400/50'
									: 'bg-friendly-bg/18 border border-friendly/30 hover:border-friendly/50'}"
							>
								<Logo
									src={opponent.logo}
									alt={opponent.name}
									class="size-10 shrink-0"
									placeholderIcon={FluentShield20Filled}
									placeholderGradient={war.isAttacker
										? "from-red-600/40 to-red-600/40"
										: "from-friendly-bg/40 to-friendly-bg/40"}
								/>
								<div class="flex-1 min-w-0">
									<p
										class="flex items-center gap-1.5 text-[10px] uppercase tracking-wide {war.isAttacker
											? 'text-red-300/80'
											: 'text-friendly-fg/80'}"
									>
										<span class="size-1.5 rounded-full animate-pulse {war.isAttacker ? 'bg-red-500' : 'bg-friendly'}"
										></span>
										{war.isAttacker ? "Attacking" : "Defending against"}
									</p>
									<p class="text-sm font-bold text-fg line-clamp-2 break-words">{opponent.name}</p>
								</div>
								<FluentChevronRight20Filled class="size-4 shrink-0 text-fg-muted group-hover:text-fg" />
							</a>
						{/each}
					</section>
				{/if}

				<!-- Covert operations: only what the viewer knows (see knownEffects) -->
				{#if data.covertEffects.length > 0}
					<section class="space-y-2">
						<h2 class="section-title">Covert activity</h2>
						<ul class="panel divide-y divide-line/10 rounded-sm">
							{#each data.covertEffects as e (e.id)}
								<li class="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
									<div class="flex min-w-0 flex-wrap items-center gap-2">
										<Badge tone={EFFECT_TONE[e.kind]}>{effectLabel(e.kind, e.magnitude, e.region)}</Badge>
										<span class="text-xs text-fg-muted">
											{#if e.kind === "casus_belli"}
												against {e.source ?? "an unknown state"}
											{:else if e.kind !== "morale_boost"}
												{e.source ? `by ${e.source}` : "origin unknown"}
											{/if}
										</span>
									</div>
									<span class="data text-xs text-fg-soft">{countdown(e.expiresAt) ?? "ending"} left</span>
								</li>
							{/each}
						</ul>
					</section>
				{/if}
			{/if}

			<!-- Travel papers: what the viewer holds for this state -->
			{#if activeSection === "papers"}
				{#if !data.visa.isResident || data.residencePermit.canApply}
					<section bind:this={papersEl} class="paper rounded-sm p-4 space-y-3">
						<h2 class="section-title">Your Papers</h2>

						{#if !data.visa.isResident}
							{const visaStamp = $derived(
								data.visa.blocVisaFree
									? { label: "Visa free", sub: "Bloc member", ink: "#2f6b46" }
									: !data.visa.visaRequired
										? { label: "Open border", sub: "No visa needed", ink: "#2f6b46" }
										: data.visa.hasActiveVisa && data.visa.activeVisa
											? {
													label: "Visa valid",
													sub: `until ${formatDate(data.visa.activeVisa.expiresAt)}`,
													ink: "#1f4f8f"
												}
											: data.visa.blockedReason
												? { label: "Denied", sub: data.visa.blockedReason, ink: "var(--color-stamp)" }
												: null
							)}
							<div class="flex items-center gap-3 flex-wrap">
								<FluentBookCompass24Filled class="size-5 shrink-0 text-fg-muted" />
								<span class="text-sm text-fg-body mr-auto">Travel visa</span>
								{#if visaStamp}
									<span
										class="stamp animate-stamp inline-flex flex-col items-center px-2.5 py-0.5 font-serif uppercase"
										style="--stamp-tilt: -5deg; --color-stamp: {visaStamp.ink}"
									>
										<span class="text-xs font-black tracking-widest">{visaStamp.label}</span>
										<span class="text-[9px] tracking-wide normal-case opacity-80 max-w-48 truncate"
											>{visaStamp.sub}</span
										>
									</span>
									{#if data.visa.hasActiveVisa && data.visa.activeVisa && data.visa.visaRequired && !data.visa.blocVisaFree}
										<Button href="/visas" variant="secondary" size="sm">My Visas</Button>
									{/if}
								{:else}
									<Button
										type="button"
										size="sm"
										variant="secondary"
										icon={FluentBookCompass24Filled}
										onclick={() => (showVisaSheet = true)}
									>
										Request Visa
									</Button>
								{/if}
							</div>
						{/if}

						{#if data.residencePermit.canApply}
							<div
								class="flex items-center gap-3 flex-wrap {!data.visa.isResident
									? 'pt-3 border-t border-dashed border-line/15'
									: ''}"
							>
								<FluentHome20Filled class="size-5 shrink-0 text-fg-muted" />
								<span class="text-sm text-fg-body mr-auto min-w-0">
									Residence permit
									{#if !data.residencePermit.hasPendingApp && data.residencePermit.currentRegionName}
										<span class="block text-xs text-fg-muted">You're in {data.residencePermit.currentRegionName}</span>
									{/if}
								</span>
								{#if data.residencePermit.hasPendingApp}
									<span class="stamp animate-stamp" style="--stamp-tilt: 4deg; --color-stamp: #1f4f8f"> Pending </span>
								{:else}
									<form
										method="POST"
										action="?/applyResidence"
										use:enhance={() => {
											isApplyingResidence = true;
											return async ({ update, result }) => {
												isApplyingResidence = false;
												await update();
												if (result.type === "success") celebrate(papersEl);
												else toastResult(result);
											};
										}}
									>
										<Button
											type="submit"
											variant="secondary"
											size="sm"
											icon={FluentHome20Filled}
											loading={isApplyingResidence}
											loadingText="Applying..."
										>
											Apply
										</Button>
									</form>
								{/if}
							</div>
						{/if}
					</section>
				{/if}
			{/if}

			<!-- Natural resources + tax schedule side by side on wide screens -->
			{#if activeSection === "economy"}
				{#if resourceEntries.length > 0 || data.taxes.length > 0}
					<div class="grid md:grid-cols-2 gap-4">
						{#if resourceEntries.length > 0}
							<section class="panel rounded-sm p-4 sm:p-5">
								<h2 class="section-title mb-3">Natural Resources</h2>
								<ul class="grid grid-cols-2 gap-2">
									{#each resourceEntries as resource (resource.name)}
										<li class="panel-muted rounded-sm px-3 py-2 flex items-center gap-2 min-w-0">
											<ResourceIcon name={resource.name} class="size-5 shrink-0" />
											<span class="text-xs text-fg-muted truncate">{goodLabel(resource.name)}</span>
											<IntelValue estimate={resource.estimate} class="ml-auto text-sm font-bold text-fg" />
										</li>
									{/each}
								</ul>
							</section>
						{/if}

						{#if data.taxes.length > 0}
							<section class="panel rounded-sm p-4 sm:p-5">
								<h2 class="section-title mb-3">Tax Schedule</h2>
								<ul>
									{#each data.taxes as tax (tax.id)}
										<li class="flex items-center gap-2 py-2 border-b border-dashed border-line/15 last:border-0">
											<span class="text-sm text-fg-body">
												{taxNames[tax.taxType] ?? tax.taxType.replace(/_/g, " ")} tax
											</span>
											<span class="flex-1 border-b border-dotted border-line/20 translate-y-1" aria-hidden="true"
											></span>
											<span class="text-sm font-bold font-mono text-primary-fg">{tax.taxRate}%</span>
										</li>
									{/each}
								</ul>
							</section>
						{/if}
					</div>
				{/if}
			{/if}
		</div>
	</div>
</PageContainer>

{#if data.isPresident && data.editForm}
	<EditStateSheet
		bind:open={showEditStateSheet}
		editForm={data.editForm}
		stateName={data.state.name}
		logoUrl={data.state.logo}
		onCooldown={data.editOnCooldown}
		cooldownEndsAt={data.editCooldownEndsAt}
	/>
{/if}

<!-- Bailout: a treasury-to-treasury transfer that buys civilian goodwill -->
{#if data.bailoutDonor}
	<Modal bind:open={showBailoutModal} title="Bail Out {data.state.name}" size="default">
		<div class="space-y-4">
			<p class="text-sm text-fg-body">
				Send money from <strong>{data.bailoutDonor.name}</strong>'s treasury (available:
				<span class="font-mono">{data.bailoutDonor.balance.toLocaleString()}</span>) to this state. The aid clears its
				debt first and its civilians will see {data.bailoutDonor.name} more favourably
				<span class="font-mono {stanceTone(donorStance)}">({signed(donorStance)} today)</span>.
			</p>
			<form
				method="POST"
				action="?/bailout"
				use:enhance={() => {
					isBailingOut = true;
					return async ({ result, update }) => {
						isBailingOut = false;
						await update();
						toastResult(result);
						if (result.type === "success") {
							toast.success(String(result.data?.message ?? "Bailout sent"), { duration: 6000 });
							showBailoutModal = false;
						}
					};
				}}
			>
				<label class="block text-xs uppercase tracking-[0.2em] text-fg-muted mb-2" for="bailout-amount">
					Amount (minimum {data.bailoutMinimum.toLocaleString()})
				</label>
				<input
					id="bailout-amount"
					name="amount"
					type="number"
					min={data.bailoutMinimum}
					step="1000"
					max={data.bailoutDonor.balance}
					required
					class="field-control w-full rounded-sm px-3 py-2.5"
					placeholder={String(data.bailoutMinimum)}
				/>
				<div class="flex gap-3 justify-end pt-4">
					<Button
						type="button"
						variant="secondary"
						size="sm"
						onclick={() => (showBailoutModal = false)}
						disabled={isBailingOut}
					>
						Cancel
					</Button>
					<Button
						type="submit"
						variant="soft-amber"
						size="sm"
						icon={FluentMoney20Filled}
						loading={isBailingOut}
						loadingText="Sending..."
					>
						Send Bailout
					</Button>
				</div>
			</form>
		</div>
	</Modal>
{/if}

<!-- War declaration -->
<Modal bind:open={showWarModal} title="Declare War" size="default">
	<div class="space-y-4">
		<div class="flex items-center gap-3">
			<Logo
				src={data.state.logo}
				alt={data.state.name}
				class="size-12 shrink-0 rounded-sm"
				placeholderIcon={FluentFlag20Filled}
			/>
			<div class="min-w-0">
				<p class="text-[10px] uppercase tracking-[0.2em] text-red-300">Declaration of war against</p>
				<p class="font-serif text-xl font-black text-fg truncate">{data.state.name}</p>
			</div>
		</div>
		<p class="text-sm text-red-300 flex items-start gap-2">
			<FluentWarning20Filled class="size-4 mt-0.5 shrink-0" />
			<span>
				Can't be undone.
				{#if data.bloc}
					Member of <strong>{data.bloc.name}</strong> — the whole bloc may answer.
				{/if}
			</span>
		</p>

		<form
			method="POST"
			action="?/declareWar"
			use:enhance={() => {
				isDeclaringWar = true;
				return async ({ result, update }) => {
					isDeclaringWar = false;
					showWarModal = false;
					await update();
					toastResult(result);
				};
			}}
		>
			<div class="flex gap-3 justify-end pt-2">
				<Button
					type="button"
					variant="secondary"
					size="sm"
					onclick={() => (showWarModal = false)}
					disabled={isDeclaringWar}
				>
					Cancel
				</Button>
				<HoldButton
					variant="danger"
					size="sm"
					holdMs={1_400}
					icon={FluentShieldError20Filled}
					loading={isDeclaringWar}
					loadingText="Declaring..."
				>
					Declare War
				</HoldButton>
			</div>
		</form>
	</div>
</Modal>

<!-- Visa application: a passport page -->
{#if !data.visa.isResident && !data.visa.blocVisaFree && !data.visa.blockedReason && data.visa.visaRequired}
	<Modal bind:open={showVisaSheet} title="Visa Application" size="default">
		<div class="space-y-4">
			<div
				class="panel-muted rounded-sm p-4 border-l-4"
				style="border-left-color: {data.state.background || 'var(--color-politics)'}"
			>
				<div class="flex items-center gap-3">
					<Logo
						src={data.state.logo}
						alt={data.state.name}
						class="size-12 shrink-0 rounded-sm"
						placeholderIcon={FluentFlag20Filled}
					/>
					<div class="min-w-0">
						<p class="text-[10px] uppercase tracking-[0.2em] text-fg-muted">Entry visa · 14 days</p>
						<p class="font-serif text-xl font-black text-fg truncate">{data.state.name}</p>
					</div>
				</div>
				<dl class="mt-4 space-y-1.5 text-sm">
					<div class="flex justify-between gap-3">
						<dt class="text-fg-muted">Fee</dt>
						<dd class="font-mono font-bold text-fg">${data.visa.visaCost.toLocaleString()}</dd>
					</div>
					<div class="flex justify-between gap-3">
						<dt class="text-fg-muted">of which tax ({data.visa.visaTaxRate}%)</dt>
						<dd class="font-mono text-fg-soft">
							${Math.floor((data.visa.visaCost * data.visa.visaTaxRate) / 100).toLocaleString()}
						</dd>
					</div>
					<div class="flex justify-between gap-3 pt-1.5 border-t border-dashed border-line/20">
						<dt class="text-fg-muted">Your wallet</dt>
						<dd class="font-mono {data.walletBalance < data.visa.visaCost ? 'text-red-300' : 'text-positive-fg'}">
							${data.walletBalance.toLocaleString()}
						</dd>
					</div>
				</dl>
			</div>

			<form
				method="POST"
				action="?/purchaseVisa"
				use:enhance={() => {
					return async ({ result, update }) => {
						await update();
						if (result.type === "success") {
							showVisaSheet = false;
							celebrate(papersEl);
						} else toastResult(result);
					};
				}}
			>
				<Button
					type="submit"
					variant="soft-purple"
					block
					icon={FluentBookCompass24Filled}
					disabled={data.walletBalance < data.visa.visaCost}
				>
					{#if data.visa.autoApprove}
						Pay ${data.visa.visaCost.toLocaleString()}
					{:else}
						Apply for Visa
					{/if}
				</Button>
				{#if data.walletBalance < data.visa.visaCost}
					<p class="text-xs text-red-300 text-center mt-2">Not enough money</p>
				{:else if !data.visa.autoApprove}
					<p class="text-xs text-fg-muted text-center mt-2">Reviewed by the Foreign Minister</p>
				{/if}
			</form>
		</div>
	</Modal>
{/if}
