<!--
	The court: a human's seat inside the Chronicle world.

	The player is one more oligarch - same estate, purse, popularity and
	influence as the bots. This panel only replaces the bot's *choices* for
	that house (and the council's, while the player holds the seal); every
	number it shows is read from the world the simulation already keeps.
-->
<script lang="ts">
	import CommanderPortrait from "#lib/component/CommanderPortrait.svelte";
	import { Button } from "#lib/component/ui/index.js";
	import {
		COUNCIL_ORDER_DEFS,
		daysUntilCouncilOrder,
		daysUntilHouseAction,
		ESTATE_LABELS,
		factionOf,
		FACTION_LABEL,
		houseAdvice,
		LAW_DEFS,
		LAW_ORDER,
		personById,
		polityById,
		PROCLAIM_DAYS,
		seatByAccount,
		seatOffice,
		seatPerson,
		settlementById,
		temperamentOf,
		TEMPERAMENT_LABEL,
		portraitSeed,
		type ActionResult,
		type Edict,
		type JoinOptions,
		type PlayerAction,
		type World
	} from "#lib/sim";
	import CrownIcon from "~icons/fluent/crown-24-regular";
	import GavelIcon from "~icons/fluent/gavel-24-regular";
	import PeopleIcon from "~icons/fluent/people-team-24-regular";
	import CoinIcon from "~icons/fluent/coin-multiple-24-regular";
	import HandshakeIcon from "~icons/fluent/handshake-24-regular";
	import MegaphoneIcon from "~icons/fluent/megaphone-24-regular";
	import GlobeIcon from "~icons/fluent/globe-24-regular";
	import ColorIcon from "~icons/fluent/color-24-regular";

	interface Props {
		world: World;
		accountId: string | null;
		shared: boolean;
		onJoin: (opts: JoinOptions) => Promise<string | null>;
		onAction: (action: PlayerAction) => Promise<ActionResult | null>;
		onLeave: () => Promise<void>;
	}

	let { world, accountId, shared, onJoin, onAction, onLeave }: Props = $props();

	const seat = $derived(accountId ? seatByAccount(world, accountId) : undefined);
	const person = $derived(seat ? seatPerson(world, seat) : undefined);
	const office = $derived(seat ? seatOffice(world, seat) : "citizen");
	const polity = $derived(seat ? polityById(world, seat.polityId) : undefined);
	const home = $derived(person ? settlementById(world, person.settlementId) : undefined);
	const advice = $derived(seat ? houseAdvice(world, seat) : []);
	const houseWait = $derived(seat ? daysUntilHouseAction(world, seat) : 0);
	const councilWait = $derived(seat ? daysUntilCouncilOrder(world, seat) : 0);
	const canRule = $derived(office === "ruler");

	const OFFICE_LABEL = { ruler: "Ruler", minister: "Minister", magnate: "Magnate", citizen: "Citizen" } as const;
	const factionClass = (faction: ReturnType<typeof factionOf>) =>
		faction === "hearth" ? "text-positive-fg" : faction === "banner" ? "text-primary" : "text-politics-fg";

	const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

	// --- join form ------------------------------------------------------
	let joinMode = $state<"found" | "adopt">("found");
	let joinName = $state("");
	let joinTitle = $state("");
	let joinBio = $state("");
	let joinSettlement = $state("");
	let joinColor = $state("#e0a458");
	let joinPerson = $state("");
	let pending = $state(false);
	let feedback = $state<{ ok: boolean; message: string } | null>(null);

	const adoptable = $derived(
		world.people
			.filter(
				(p) => p.alive && p.isOligarch && !world.players.some((s) => s.alive && s.kind !== "bot" && s.personId === p.id)
			)
			.sort((a, b) => b.influence - a.influence)
			.slice(0, 40)
	);
	/** Seats driven by people (you and anyone else sharing the world). */
	const seatedHumans = $derived(world.players.filter((s) => s.alive && s.kind !== "bot"));
	/** Seats the simulation drives - every other oligarch house. */
	const seatedBots = $derived(
		world.players
			.filter((s) => s.alive && s.kind === "bot")
			.sort((a, b) => (personById(world, b.personId)?.influence ?? 0) - (personById(world, a.personId)?.influence ?? 0))
	);
	const defaultSettlement = $derived(world.settlements[0]?.id ?? "");

	async function submitJoin() {
		pending = true;
		feedback = null;
		const opts: JoinOptions =
			joinMode === "adopt"
				? {
						accountId: accountId ?? "",
						personId: joinPerson || adoptable[0]?.id,
						title: joinTitle,
						bio: joinBio,
						color: joinColor
					}
				: {
						accountId: accountId ?? "",
						settlementId: joinSettlement || defaultSettlement,
						name: joinName,
						title: joinTitle,
						bio: joinBio,
						color: joinColor
					};
		const error = await onJoin(opts);
		pending = false;
		if (error) feedback = { ok: false, message: error };
	}

	async function act(action: PlayerAction) {
		pending = true;
		feedback = null;
		const result = await onAction(action);
		pending = false;
		if (result) feedback = { ok: result.ok, message: result.message };
	}

	// --- council form state --------------------------------------------
	let decreeEdict = $state<Edict>("balanced");
	let lawId = $state(LAW_ORDER[0]);
	let taxRate = $state(0.1);
	let warTarget = $state("");
	let peaceWar = $state("");
	const activeWars = $derived(
		world.wars.filter(
			(w) => w.status === "active" && seat && (w.attackerId === seat.polityId || w.defenderId === seat.polityId)
		)
	);

	// Keep the council controls pointed at the current world as it ticks.
	let syncedPolity = "";
	$effect(() => {
		if (!seat || !polity) return;
		if (syncedPolity !== seat.polityId) {
			syncedPolity = seat.polityId;
			taxRate = Math.round(polity.taxRate * 100) / 100;
			decreeEdict = polity.edict;
			warTarget = world.polities.find((p) => p.id !== seat.polityId)?.id ?? "";
		}
		if (activeWars.length > 0 && !activeWars.some((w) => w.id === peaceWar)) peaceWar = activeWars[0].id;
	});

	// --- roleplay form state -------------------------------------------
	let proclaimText = $state("");
	let styleTitle = $state("");
	let styleBio = $state("");
	let styleColor = $state("#e0a458");
	let styledFor = "";
	$effect(() => {
		if (seat && styledFor !== seat.id) {
			styledFor = seat.id;
			styleTitle = seat.title;
			styleBio = seat.bio;
			styleColor = seat.color;
		}
	});
	const proclaimWait = $derived(seat ? Math.max(0, PROCLAIM_DAYS - (world.tick - seat.lastProclaimTick)) : 0);
</script>

{#snippet chip(label: string, value: string)}
	<div class="panel-muted px-2 py-1">
		<div class="text-[10px] tracking-[0.1em] text-fg-faint uppercase">{label}</div>
		<div class="data2 text-sm text-fg-body">{value}</div>
	</div>
{/snippet}

<section class="mt-4 grid gap-4 lg:grid-cols-12">
	<div class="panel min-w-0 p-4 lg:col-span-8">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<h2 class="section-title"><CrownIcon class="h-4 w-4" aria-hidden="true" /> Your seat at the council</h2>
			<span class="text-xs text-fg-faint">
				{shared ? "shared world - every seat below is a person or a bot" : "solo world - you against the bots"}
			</span>
		</div>

		{#if !accountId}
			<p class="mt-3 text-sm text-fg-muted">Sign in to take a seat in this world.</p>
		{:else if seat && person}
			<!-- ============ The seated player ============ -->
			<div class="mt-3 flex flex-wrap items-start gap-4">
				<span aria-hidden="true" class="shrink-0 overflow-hidden rounded-sm ring-1 ring-line/20">
					<CommanderPortrait seed={portraitSeed(person.id)} alive={person.alive} size={72} />
				</span>
				<div class="min-w-0 flex-1">
					<div class="flex flex-wrap items-baseline gap-2">
						<h3 class="text-xl text-heading">{seat.name}</h3>
						<span
							class="rounded-sm px-1.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase {office === 'ruler'
								? 'bg-primary/15 text-primary'
								: office === 'minister'
									? 'bg-friendly-bg/20 text-friendly-fg'
									: 'bg-surface-3 text-fg-muted'}"
						>
							{OFFICE_LABEL[office]}
						</span>
					</div>
					<p class="text-sm text-fg-muted">{seat.title} · {home?.name ?? "the marches"} · {polity?.name ?? ""}</p>
					{#if seat.bio}<p class="mt-1 max-w-xl text-sm text-fg-body">{seat.bio}</p>{/if}
					<p class="mt-1 text-xs text-fg-faint italic">“{person.lastDecision}”</p>
				</div>
				<div class="grid grid-cols-2 gap-2 text-center sm:grid-cols-3">
					{@render chip("Purse", `${fmt(person.wealth)} coin`)}
					{@render chip("Popularity", `${Math.round(person.popularity * 100)}%`)}
					{@render chip("Influence", person.influence.toFixed(1))}
					{@render chip("Granary", fmt(person.estate?.granary ?? 0))}
					{@render chip("Loyal spears", fmt(person.estate?.loyalMilitia ?? 0))}
					{@render chip("Land", `${Math.round((person.estate?.land ?? 0) * 100)}%`)}
				</div>
			</div>

			{#if feedback}
				<p
					class="mt-3 rounded-sm border px-3 py-2 text-sm {feedback.ok
						? 'border-success/40 bg-success/10 text-success'
						: 'border-error/40 bg-error/10 text-error'}"
					role="status"
				>
					{feedback.message}
				</p>
			{/if}

			<!-- House actions: exactly the bot action menu, chosen by a human -->
			<div class="mt-5">
				<div class="flex flex-wrap items-baseline justify-between gap-2">
					<h3 class="section-title"><CoinIcon class="h-4 w-4" aria-hidden="true" /> Your house acts</h3>
					<span class="text-xs text-fg-faint">
						{houseWait > 0 ? `next action in ${houseWait} days` : "one action a month, like every house"}
					</span>
				</div>
				<p class="mt-1 text-sm text-fg-muted">
					Bots score these from their traits and take the best. You may follow the counsel - or not.
				</p>
				<div class="mt-2 grid gap-2 sm:grid-cols-2">
					{#each advice as entry (entry.action)}
						<button
							type="button"
							class="panel-interactive p-3 text-left disabled:cursor-not-allowed disabled:opacity-50"
							disabled={pending || houseWait > 0}
							id={`estate-${entry.action}`}
							onclick={() => act({ kind: "estate", action: entry.action })}
						>
							<span class="flex items-baseline justify-between gap-2">
								<span class="text-sm font-medium text-fg">{ESTATE_LABELS[entry.action]}</span>
								<span class="data2 text-xs text-fg-faint">bot score {entry.score.toFixed(2)}</span>
							</span>
							<span class="mt-0.5 block text-xs text-fg-muted">{entry.blurb}</span>
						</button>
					{/each}
				</div>
			</div>

			<!-- Council: only while the seal is in the player's hands -->
			<div class="mt-5">
				<div class="flex flex-wrap items-baseline justify-between gap-2">
					<h3 class="section-title"><GavelIcon class="h-4 w-4" aria-hidden="true" /> The council seal</h3>
					<span class="text-xs text-fg-faint">
						{#if canRule}
							{councilWait > 0 ? `next order in ${councilWait} days` : "one order a month"}
						{:else}
							won by influence, like every ruler
						{/if}
					</span>
				</div>
				{#if !canRule}
					<p class="mt-1 text-sm text-fg-muted">
						{polity?.rulerId
							? `${personById(world, polity.rulerId)?.name ?? "Another magnate"} holds the seal of ${polity.name}. Outgrow them in influence and the chamber may hand it to you.`
							: `${polity?.name ?? "The polity"} has no ruler. The next reckoning will choose one.`}
					</p>
				{:else}
					<div class="mt-2 grid gap-3 md:grid-cols-2">
						<div class="panel-muted p-3">
							<label class="field-label" for="court-edict">Edict</label>
							<div class="mt-1 flex flex-wrap gap-2">
								<select
									id="court-edict"
									class="field-control min-h-10 min-w-0 flex-1 px-2 py-1 text-sm"
									bind:value={decreeEdict}
								>
									{#each ["balanced", "release_grain", "raise_taxes", "cut_taxes", "levy_militia", "fortify", "invest", "amnesty"] as edict}
										<option value={edict}>{edict.replace("_", " ")}</option>
									{/each}
								</select>
								<Button
									type="button"
									variant="secondary"
									size="sm"
									class="min-h-10"
									disabled={pending || councilWait > 0}
									id="court-decree"
									onclick={() => act({ kind: "council", order: { kind: "decree", edict: decreeEdict } })}
								>
									Decree
								</Button>
							</div>
						</div>
						<div class="panel-muted p-3">
							<label class="field-label" for="court-law">Law</label>
							<div class="mt-1 flex flex-wrap gap-2">
								<select
									id="court-law"
									class="field-control min-h-10 min-w-0 flex-1 px-2 py-1 text-sm"
									bind:value={lawId}
								>
									{#each LAW_ORDER as id}
										<option value={id}>
											{LAW_DEFS[id].name}{polity?.laws.includes(id) ? " (in force - repeal)" : ""}
										</option>
									{/each}
								</select>
								<Button
									type="button"
									variant="secondary"
									size="sm"
									class="min-h-10"
									disabled={pending || councilWait > 0}
									id="court-law-apply"
									onclick={() => act({ kind: "council", order: { kind: "law", lawId } })}
								>
									Enact
								</Button>
							</div>
						</div>
						<div class="panel-muted p-3">
							<label class="field-label" for="court-tax">Tax rate: {Math.round(taxRate * 100)}%</label>
							<div class="mt-1 flex flex-wrap items-center gap-2">
								<input
									id="court-tax"
									type="range"
									min="0.04"
									max="0.3"
									step="0.01"
									class="range range-xs flex-1"
									bind:value={taxRate}
								/>
								<Button
									type="button"
									variant="secondary"
									size="sm"
									class="min-h-10"
									disabled={pending || councilWait > 0}
									id="court-tax-apply"
									onclick={() => act({ kind: "council", order: { kind: "tax", rate: taxRate } })}
								>
									Set
								</Button>
							</div>
						</div>
						<div class="panel-muted p-3">
							<span class="field-label">The granary</span>
							<Button
								type="button"
								variant="secondary"
								size="sm"
								class="mt-1 min-h-10 w-full"
								disabled={pending || councilWait > 0}
								id="court-levy"
								onclick={() => act({ kind: "council", order: { kind: "levy" } })}
							>
								Requisition grain for the treasury
							</Button>
						</div>
						<div class="panel-muted p-3">
							<label class="field-label" for="court-war">Declare war</label>
							<div class="mt-1 flex flex-wrap gap-2">
								<select
									id="court-war"
									class="field-control min-h-10 min-w-0 flex-1 px-2 py-1 text-sm"
									bind:value={warTarget}
								>
									{#each world.polities.filter((p) => p.id !== seat.polityId) as target}
										<option value={target.id}>{target.name}</option>
									{/each}
								</select>
								<Button
									type="button"
									variant="secondary"
									size="sm"
									class="min-h-10"
									disabled={pending || councilWait > 0 || !warTarget}
									id="court-war-apply"
									onclick={() => act({ kind: "council", order: { kind: "declare_war", polityId: warTarget } })}
								>
									War
								</Button>
							</div>
						</div>
						<div class="panel-muted p-3">
							<label class="field-label" for="court-peace">Sue for peace</label>
							{#if activeWars.length === 0}
								<p class="mt-1 text-xs text-fg-faint">No war of yours burns.</p>
							{:else}
								<div class="mt-1 flex flex-wrap gap-2">
									<select
										id="court-peace"
										class="field-control min-h-10 min-w-0 flex-1 px-2 py-1 text-sm"
										bind:value={peaceWar}
									>
										{#each activeWars as war}
											<option value={war.id}>
												{polityById(world, war.attackerId)?.name} vs {polityById(world, war.defenderId)?.name}
											</option>
										{/each}
									</select>
									<Button
										type="button"
										variant="secondary"
										size="sm"
										class="min-h-10"
										disabled={pending || councilWait > 0}
										id="court-peace-apply"
										onclick={() => act({ kind: "council", order: { kind: "peace", warId: peaceWar } })}
									>
										Peace
									</Button>
								</div>
							{/if}
						</div>
					</div>
				{/if}
			</div>

			<!-- Roleplay: words and style, both recorded -->
			<div class="mt-5 grid gap-3 md:grid-cols-2">
				<div class="panel-muted p-3">
					<h3 class="section-title"><MegaphoneIcon class="h-4 w-4" aria-hidden="true" /> Proclaim</h3>
					<textarea
						class="field-control mt-1 min-h-20 w-full px-2 py-1 text-sm"
						maxlength="280"
						placeholder="A speech, a threat, a toast, a promise…"
						aria-label="Proclamation"
						bind:value={proclaimText}></textarea>
					<div class="mt-1 flex items-center justify-between gap-2">
						<span class="text-xs text-fg-faint"
							>{proclaimWait > 0
								? `again in ${proclaimWait} days`
								: `${280 - proclaimText.length} characters left`}</span
						>
						<Button
							type="button"
							variant="secondary"
							size="sm"
							class="min-h-10"
							disabled={pending || proclaimWait > 0 || proclaimText.trim().length < 3}
							id="court-proclaim"
							onclick={() => act({ kind: "proclaim", text: proclaimText })}
						>
							Speak
						</Button>
					</div>
				</div>
				<div class="panel-muted p-3">
					<h3 class="section-title"><ColorIcon class="h-4 w-4" aria-hidden="true" /> Style</h3>
					<div class="mt-1 grid gap-2">
						<input
							class="field-control min-h-10 px-2 py-1 text-sm"
							maxlength="60"
							placeholder="Honorific"
							aria-label="Honorific"
							bind:value={styleTitle}
						/>
						<textarea
							class="field-control min-h-16 w-full px-2 py-1 text-sm"
							maxlength="400"
							placeholder="Biography"
							aria-label="Biography"
							bind:value={styleBio}></textarea>
						<div class="flex items-center gap-2">
							<input
								type="color"
								class="h-10 w-14 cursor-pointer rounded-sm border border-line/20 bg-surface-2"
								bind:value={styleColor}
								aria-label="Banner colour"
							/>
							<Button
								type="button"
								variant="secondary"
								size="sm"
								class="min-h-10"
								disabled={pending}
								id="court-style-save"
								onclick={() => act({ kind: "style", title: styleTitle, bio: styleBio, color: styleColor })}
							>
								Save style
							</Button>
							<Button
								type="button"
								variant="ghost"
								size="sm"
								class="min-h-10"
								disabled={pending}
								id="court-leave"
								onclick={() => void onLeave()}
							>
								Leave seat
							</Button>
						</div>
					</div>
				</div>
			</div>
		{:else}
			<!-- ============ Not seated yet ============ -->
			<p class="mt-2 max-w-3xl text-sm text-fg-muted">
				Take up a house and play inside the world: the same estate, purse, militia and council succession the bots live
				under. Bots keep every office you do not hold, so the world never waits for you.
			</p>
			{#if feedback}
				<p class="mt-3 rounded-sm border border-error/40 bg-error/10 px-3 py-2 text-sm text-error" role="alert">
					{feedback.message}
				</p>
			{/if}
			<div class="mt-3 flex flex-wrap gap-2">
				<Button
					type="button"
					variant={joinMode === "found" ? "primary" : "secondary"}
					size="sm"
					class="min-h-10"
					aria-pressed={joinMode === "found"}
					id="court-mode-found"
					onclick={() => (joinMode = "found")}
				>
					Found a new house
				</Button>
				<Button
					type="button"
					variant={joinMode === "adopt" ? "primary" : "secondary"}
					size="sm"
					class="min-h-10"
					aria-pressed={joinMode === "adopt"}
					id="court-mode-adopt"
					onclick={() => (joinMode = "adopt")}
					disabled={adoptable.length === 0}
				>
					Take up an existing magnate ({adoptable.length})
				</Button>
			</div>
			<div class="mt-3 grid gap-3 md:grid-cols-2">
				{#if joinMode === "found"}
					<div class="panel-muted p-3">
						<div class="grid gap-2">
							<label class="field-label" for="join-name">
								Name
								<input
									id="join-name"
									class="field-control mt-1 min-h-10 w-full px-2 py-1 text-sm"
									maxlength="40"
									bind:value={joinName}
									placeholder="Mara Vey"
								/>
							</label>
							<label class="field-label" for="join-settlement">
								Home settlement
								<select
									id="join-settlement"
									class="field-control mt-1 min-h-10 w-full px-2 py-1 text-sm"
									bind:value={joinSettlement}
								>
									{#each world.settlements as settlement}
										<option value={settlement.id}>
											{settlement.name} · {polityById(world, settlement.polityId)?.name}
										</option>
									{/each}
								</select>
							</label>
							<label class="field-label" for="join-title">
								Honorific
								<input
									id="join-title"
									class="field-control mt-1 min-h-10 w-full px-2 py-1 text-sm"
									maxlength="60"
									bind:value={joinTitle}
									placeholder="Free Magnate"
								/>
							</label>
						</div>
					</div>
					<div class="panel-muted p-3">
						<div class="grid gap-2">
							<label class="field-label" for="join-bio">
								Biography
								<textarea
									id="join-bio"
									class="field-control mt-1 min-h-20 w-full px-2 py-1 text-sm"
									maxlength="400"
									bind:value={joinBio}
									placeholder="Who are you, and what do you want?"></textarea>
							</label>
							<label class="field-label" for="join-color">
								Banner colour
								<input
									id="join-color"
									type="color"
									class="mt-1 h-10 w-16 cursor-pointer rounded-sm border border-line/20 bg-surface-2"
									bind:value={joinColor}
								/>
							</label>
						</div>
					</div>
				{:else}
					<div class="panel-muted p-3 md:col-span-2">
						<label class="field-label" for="join-person">
							Magnate to speak for
							<select
								id="join-person"
								class="field-control mt-1 min-h-10 w-full px-2 py-1 text-sm"
								bind:value={joinPerson}
							>
								{#each adoptable as candidate}
									{const candidatePolity = $derived(
										polityById(world, settlementById(world, candidate.settlementId)?.polityId ?? "")
									)}
									<option value={candidate.id}>
										{candidate.name} · {settlementById(world, candidate.settlementId)?.name} · influence {candidate.influence.toFixed(
											1
										)} · {Math.round(candidate.wealth)} coin{candidatePolity?.rulerId === candidate.id
											? ` · rules ${candidatePolity.name}`
											: ""}
									</option>
								{/each}
							</select>
						</label>
						<p class="mt-1 text-xs text-fg-faint">
							You inherit their estate, granary, loyal spears, grudges and seat in the succession - the world keeps its
							history.
						</p>
					</div>
				{/if}
			</div>
			<Button
				type="button"
				variant="primary"
				size="sm"
				class="mt-3 min-h-10"
				disabled={pending}
				id="court-join-submit"
				onclick={submitJoin}
			>
				{pending ? "Taking the seat…" : "Take a seat"}
			</Button>
		{/if}
	</div>

	<!-- ============ Roster: every oligarch seat, human or bot ============ -->
	<aside class="panel min-w-0 p-4 lg:col-span-4">
		<h2 class="section-title"><PeopleIcon class="h-4 w-4" aria-hidden="true" /> The seated</h2>
		<p class="mt-1 text-xs text-fg-faint">
			Every oligarch holds a seat. Yours is an account; the rest are bots the world plays for itself.
		</p>
		<ul class="mt-2 space-y-2">
			{#each seatedHumans as other (other.id)}
				{const otherPerson = $derived(personById(world, other.personId))}
				{const otherHome = $derived(otherPerson ? settlementById(world, otherPerson.settlementId) : undefined)}
				{const otherOffice = $derived(seatOffice(world, other))}
				{const otherFaction = $derived(otherPerson ? factionOf(otherPerson) : "ledger")}
				{const otherCompany = $derived(
					world.companies
						.filter((c) => !c.dissolved && c.ownerId === other.personId)
						.map((c) => c.name)
						.join(", ")
				)}
				<li class="flex items-center gap-2.5 rounded-sm border border-line/10 bg-surface-2/40 p-2">
					<span class="shrink-0 overflow-hidden rounded-sm ring-1 ring-line/20">
						<CommanderPortrait seed={portraitSeed(other.personId)} size={36} />
					</span>
					<span class="min-w-0 flex-1">
						<span class="block truncate text-sm font-medium text-fg">
							{other.name}{#if other.accountId === accountId}<span class="text-xs text-primary"> (you)</span>{/if}
						</span>
						<span class="block truncate text-xs text-fg-muted">
							{OFFICE_LABEL[otherOffice]} · {otherHome?.name ?? ""} · {polityById(world, other.polityId)?.name ?? ""}
						</span>
						<span class="block truncate text-[11px] text-fg-faint">
							{#if otherCompany}{otherCompany} ·
							{/if}<span class={factionClass(otherFaction)}>{FACTION_LABEL[otherFaction]}</span>
						</span>
					</span>
				</li>
			{:else}
				<li class="text-sm text-fg-faint">No human seats yet - take one below and this world becomes shared.</li>
			{/each}
		</ul>
		<div class="mt-3 flex items-center justify-between gap-2">
			<span class="text-[10px] tracking-[0.12em] text-fg-faint uppercase">Bot houses</span>
			<span class="data2 text-xs text-fg-faint">{seatedBots.length}</span>
		</div>
		<ul class="mt-1 max-h-64 space-y-1.5 overflow-y-auto pr-1">
			{#each seatedBots as other (other.id)}
				{const otherPerson = $derived(personById(world, other.personId))}
				{const otherHome = $derived(otherPerson ? settlementById(world, otherPerson.settlementId) : undefined)}
				{const otherOffice = $derived(seatOffice(world, other))}
				{const otherMood = $derived(otherPerson ? temperamentOf(otherPerson) : "neutral")}
				{const otherFaction = $derived(otherPerson ? factionOf(otherPerson) : "ledger")}
				{const otherCompany = $derived(
					world.companies
						.filter((c) => !c.dissolved && c.ownerId === other.personId)
						.map((c) => c.name)
						.join(", ")
				)}
				<li class="flex items-center gap-2 rounded-sm border border-line/10 bg-surface-2/40 px-2 py-1.5">
					<span class="shrink-0 overflow-hidden rounded-sm ring-1 ring-line/20">
						<CommanderPortrait seed={portraitSeed(other.personId)} size={32} />
					</span>
					<span class="min-w-0 flex-1">
						<span class="block truncate text-xs font-medium text-fg">{other.name}</span>
						<span class="block truncate text-[11px] text-fg-muted">
							{OFFICE_LABEL[otherOffice]} · {otherHome?.name ?? ""} · {polityById(world, other.polityId)?.name ?? ""}
						</span>
						<span class="block truncate text-[11px] text-fg-faint">
							{#if otherCompany}{otherCompany} ·
							{/if}<span class={factionClass(otherFaction)}>{FACTION_LABEL[otherFaction]}</span>
						</span>
					</span>
					<span class="flex shrink-0 flex-col items-end gap-0.5">
						<span
							class="rounded-sm border border-line/20 bg-surface-3 px-1 py-0.5 text-[9px] tracking-[0.1em] text-fg-faint uppercase"
							>Bot</span
						>
						{#if otherMood !== "neutral"}
							<span
								class="text-[9px] tracking-[0.1em] uppercase {otherMood === 'kind'
									? 'text-positive-fg'
									: 'text-primary'}">{TEMPERAMENT_LABEL[otherMood]}</span
							>
						{/if}
					</span>
				</li>
			{:else}
				<li class="text-sm text-fg-faint">No bot houses - every oligarch is spoken for.</li>
			{/each}
		</ul>
		{#if seat}
			<div class="panel-muted mt-3 p-3 text-xs text-fg-muted">
				<div class="flex items-center justify-between gap-2">
					<span class="flex items-center gap-1"
						><GlobeIcon class="h-3.5 w-3.5" aria-hidden="true" /> {shared ? "Shared world" : "Solo world"}</span
					>
					<span class="data2">tick {world.tick}</span>
				</div>
				<p class="mt-1">
					{shared
						? "The server owns this world: your orders and everyone else's land on the same state, one action at a time."
						: "This world lives in your browser; take a seat and it becomes a shared, server-run world."}
				</p>
			</div>
		{/if}
		<div class="panel-muted mt-3 p-3 text-xs text-fg-muted">
			<div class="flex items-center gap-1 font-medium text-fg-body">
				<HandshakeIcon class="h-3.5 w-3.5" aria-hidden="true" /> How a seat works
			</div>
			<ul class="mt-1 list-disc space-y-1 pl-4">
				<li>You are an oligarch: estate, purse, militia, popularity, influence.</li>
				<li>Bots hold every house you do not - take one over, or hand it back by leaving.</li>
				<li>One house action a month, the same menu bots choose from.</li>
				<li>Hold the council seal and you set edicts, laws, taxes and wars.</li>
				<li>Lose the seal by influence, die of age or war, and the world carries on.</li>
			</ul>
		</div>
	</aside>
</section>
