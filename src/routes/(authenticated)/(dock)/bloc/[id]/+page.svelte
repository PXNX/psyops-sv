<!-- src/routes/bloc/[id]/+page.svelte -->
<!-- A bloc as a treaty organisation: the charter with its signatories'
     flags, the leader, ballots on admissions and expulsions, and its wars. -->
<script lang="ts">
	import Muster from "#lib/component/live/Muster.svelte";
	import SearchSelect from "#lib/component/ui/SearchSelect.svelte";
	import { confirmSubmit } from "#lib/ui/confirm-submit.js";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import FluentEdit20Filled from "~icons/fluent/edit-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import FluentPersonAdd20Filled from "~icons/fluent/person-add-20-filled";
	import FluentMegaphone20Filled from "~icons/fluent/megaphone-20-filled";
	import FluentPersonDelete20Filled from "~icons/fluent/person-delete-20-filled";
	import FluentBuildingGovernment20Filled from "~icons/fluent/building-government-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentHistory20Filled from "~icons/fluent/history-20-filled";
	import FluentChat20Filled from "~icons/fluent/chat-20-filled";
	import FluentCheckmarkCircle20Filled from "~icons/fluent/checkmark-circle-20-filled";
	import FluentHourglass20Filled from "~icons/fluent/hourglass-20-filled";
	import FluentInfo20Filled from "~icons/fluent/info-20-filled";
	import type { SubmitFunction } from "$app/forms";
	import { enhance } from "$app/forms";
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import { celebrate } from "#lib/utils/celebrate.js";
	import { vanish } from "#lib/utils/motion.js";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import Logo from "#lib/component/Logo.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import WarHistory from "#lib/component/WarHistory.svelte";
	import { Badge, Button, IconButton } from "#lib/component/ui/index.js";
	import EditBlocSheet from "./EditBlocSheet.svelte";
	import { formatDate, formatDateTime } from "#lib/utils/formatting.js";

	const { data, form } = $props();

	let showEditBlocSheet = $state(false);

	const withToast: SubmitFunction =
		({ formElement }) =>
		async ({ result, update }) => {
			await update();
			toastResult(result);
			if (result.type === "success") celebrate(formElement.closest("[data-ballot]"));
		};

	/** Marks the ballot that was just cast; feedback for errors stays in the banner. */
	const castBallot: SubmitFunction =
		({ formElement }) =>
		async ({ result, update }) => {
			await update();
			if (result.type === "success") celebrate(formElement.closest("[data-ballot]"));
		};

	const pastWars = $derived(data.warHistory.filter((w) => !data.activeWars.some((a) => a.id === w.id)));
</script>

<svelte:head>
	<title>{data.bloc.name} · PsyOps</title>
	<meta name="description" content={data.bloc.description || `The ${data.bloc.name} alliance in PsyOps.`} />
</svelte:head>

{#snippet tally(pro: number, contra: number, of: number, proLabel: string, contraLabel: string, proTone: string)}
	<div>
		<div class="flex h-2 overflow-hidden rounded-full bg-surface-4">
			<div class="{proTone} transition-[width] duration-500" style:width="{(pro / Math.max(1, of)) * 100}%"></div>
			<div
				class="ml-auto bg-fg-muted/50 transition-[width] duration-500"
				style:width="{(contra / Math.max(1, of)) * 100}%"
			></div>
		</div>
		<div class="mt-1 flex justify-between text-[11px] text-fg-muted">
			<span><span class="font-mono font-bold text-fg">{pro}</span> {proLabel}</span>
			<span>of {of}</span>
			<span>{contraLabel} <span class="font-mono font-bold text-fg">{contra}</span></span>
		</div>
	</div>
{/snippet}

{#snippet box(marked: boolean)}
	<span
		class="grid size-6 shrink-0 place-items-center rounded-sm border-2 border-line/50 bg-surface-2 font-serif text-base font-black leading-none text-[var(--color-stamp)]"
	>
		{#if marked}<span class="animate-stamp" style="--stamp-tilt: -10deg; --rise-delay: 0ms">✗</span>{/if}
	</span>
{/snippet}

<PageContainer maxWidth="5xl">
	<!-- Charter: the founding treaty, printed as a document -->
	<article class="paper relative overflow-hidden rounded-sm">
		<div class="h-2" style:background-color={data.bloc.color}></div>
		<div class="px-5 py-6 sm:px-10">
			<!-- Margin actions -->
			<div class="flex items-start justify-between gap-3">
				<p class="font-mono text-[9px] uppercase tracking-[0.24em] text-fg-muted">Charter of alliance</p>
				<div class="flex gap-2">
					{#if data.isLeader}
						<IconButton icon={FluentMegaphone20Filled} label="Broadcast" variant="soft-amber" size="sm" href="/inbox" />
						<IconButton
							icon={FluentEdit20Filled}
							label="Edit Bloc"
							variant="secondary"
							size="sm"
							onclick={() => (showEditBlocSheet = true)}
						/>
					{:else if data.isMemberPresident}
						<form
							method="POST"
							action="?/leave"
							use:confirmSubmit={{
								title: `Leave ${data.bloc.name}?`,
								body: "Your state will no longer be part of this bloc.",
								confirmLabel: "Leave bloc",
								danger: true
							}}
							use:enhance
						>
							<IconButton type="submit" icon={FluentDismiss20Filled} label="Leave Bloc" variant="soft-red" size="sm" />
						</form>
					{/if}
				</div>
			</div>

			<!-- Title block -->
			<div class="mt-5 text-center">
				<div
					class="mx-auto mb-3 size-16 overflow-hidden rounded-full border-2 animate-pop-in"
					style="border-color: {data.bloc.color}; background-color: {data.bloc.color}26;"
				>
					{#if data.bloc.logo}
						<img decoding="async" src={data.bloc.logo} alt={data.bloc.name} class="size-full object-cover" />
					{:else}
						<div class="flex size-full items-center justify-center">
							<FluentFlag20Filled class="size-8" style="color: {data.bloc.color}" />
						</div>
					{/if}
				</div>
				<p class="font-mono text-[10px] uppercase tracking-[0.3em] text-fg-muted">Charter</p>
				<h1 class="mx-auto mt-1 max-w-2xl break-words font-serif text-3xl font-black leading-tight text-fg sm:text-4xl">
					{data.bloc.name}
				</h1>
				<p class="mt-1 font-mono text-[10px] uppercase tracking-[0.2em] text-fg-muted">
					Signed {formatDate(data.bloc.createdAt)}
				</p>
				{#if data.activeWars.length}
					<span class="stamp mt-2" style="--stamp-tilt: 4deg">
						{data.activeWars.length} at war
					</span>
				{/if}
			</div>

			<!-- Preamble -->
			{#if data.bloc.description}
				<div class="drop-cap mx-auto mt-5 max-w-xl">
					<p class="font-serif text-sm italic leading-relaxed text-fg-soft sm:text-base">
						{data.bloc.description}
					</p>
				</div>
			{/if}
			<p class="mx-auto mt-5 max-w-xl text-center font-serif text-sm italic text-fg-soft">
				The signatory states, resolved to stand together, have agreed as follows:
			</p>

			<!-- Articles -->
			<ol class="mx-auto mt-5 max-w-2xl space-y-4">
				<li>
					<p class="flex items-baseline gap-3 font-serif text-sm font-bold uppercase tracking-[0.12em] text-fg">
						<span class="font-mono text-[10px] font-normal text-fg-muted">Art. I</span> Membership
					</p>
					<p class="mt-0.5 pl-10 text-sm leading-relaxed text-fg-soft">
						{data.memberCount} state{data.memberCount === 1 ? "" : "s"} sign this charter. A state joins by application, admitted
						on a majority of the member presidents.
					</p>
				</li>
				<li>
					<p class="flex items-baseline gap-3 font-serif text-sm font-bold uppercase tracking-[0.12em] text-fg">
						<span class="font-mono text-[10px] font-normal text-fg-muted">Art. II</span> Travel
					</p>
					<p class="mt-0.5 pl-10 text-sm leading-relaxed text-fg-soft">
						{data.bloc.visaFreeForMembers
							? "Visa-free travel between the signatory states."
							: "Travel between signatory states requires a visa."}
					</p>
				</li>
				<li>
					<p class="flex items-baseline gap-3 font-serif text-sm font-bold uppercase tracking-[0.12em] text-fg">
						<span class="font-mono text-[10px] font-normal text-fg-muted">Art. III</span> Common defence
					</p>
					<p class="mt-0.5 flex items-start gap-2 pl-10 text-sm leading-relaxed text-fg-soft">
						<FluentShield20Filled class="mt-0.5 size-4 shrink-0 text-fg-muted" />
						<span>
							{#if data.bloc.defenceSpendingGuideline != null}
								Each state spends at least <span class="font-semibold text-fg"
									>{data.bloc.defenceSpendingGuideline}%</span
								> of its income on defence, measured over the last 30 days.
							{:else}
								No common defence-spending guideline is set.
							{/if}
						</span>
					</p>
				</li>
				<li>
					<p class="flex items-baseline gap-3 font-serif text-sm font-bold uppercase tracking-[0.12em] text-fg">
						<span class="font-mono text-[10px] font-normal text-fg-muted">Art. IV</span> Government
					</p>
					<p class="mt-0.5 pl-10 text-sm leading-relaxed text-fg-soft">
						A leader elected by the member presidents speaks for the alliance; up to two diplomats are appointed to
						represent it.
					</p>
				</li>
				<li>
					<p class="flex items-baseline gap-3 font-serif text-sm font-bold uppercase tracking-[0.12em] text-fg">
						<span class="font-mono text-[10px] font-normal text-fg-muted">Art. V</span> Amendment
					</p>
					<p class="mt-0.5 pl-10 text-sm leading-relaxed text-fg-soft">
						The leader may amend this charter. Embargoes are declared and lifted in the alliance's name.
					</p>
				</li>
			</ol>

			<p class="mt-6 text-center font-serif text-sm italic text-fg-soft">
				In witness whereof the signatory states have set their hands and seals.
			</p>

			<!-- Signature block: flag, name, accession date -->
			<ul class="mx-auto mt-4 grid max-w-3xl gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
				{#each data.memberStates as state (state.id)}
					<li class="flex items-center gap-2 border-t border-line/30 pt-1.5">
						<Logo
							src={state.logo}
							alt=""
							class="size-5 shrink-0 rounded-sm"
							placeholderIcon={FluentBuildingGovernment20Filled}
						/>
						<span class="min-w-0 flex-1 truncate font-serif text-sm">{state.name}</span>
						<span class="shrink-0 font-mono text-[9px] uppercase tracking-[0.1em] text-fg-muted">
							{formatDate(state.joinedAt)}
						</span>
					</li>
				{:else}
					<li class="font-serif text-sm italic text-fg-muted">No signatories yet.</li>
				{/each}
			</ul>

			<!-- Seal -->
			<div
				class="mt-6 flex flex-col items-center gap-3 border-t border-line/25 pt-6 sm:flex-row sm:items-end sm:justify-between"
			>
				<div
					class="wax-seal relative grid size-20 place-items-center rounded-full animate-pop-in"
					style:--seal={data.bloc.color}
				>
					<span class="absolute inset-1.5 rounded-full border border-dashed border-paper/40"></span>
					{#if data.bloc.logo}
						<img src={data.bloc.logo} alt="" class="size-9 rounded-full object-cover opacity-90" />
					{:else}
						<FluentFlag20Filled class="size-8 text-paper/80" />
					{/if}
				</div>
				<div class="text-center sm:text-right">
					<p class="font-serif text-sm italic text-fg-soft">Done at {data.bloc.name}</p>
					<p class="font-mono text-[9px] uppercase tracking-[0.2em] text-fg-muted">
						{formatDate(data.bloc.createdAt)} · {data.memberCount} signator{data.memberCount === 1 ? "y" : "ies"}
					</p>
				</div>
			</div>
		</div>
	</article>

	<!-- Today's roll call -->
	<Muster kind="bloc" id={data.bloc.id} class="mt-4" />

	<!-- Your state's standing in this alliance -->
	<section class="panel mt-4 rounded-sm p-4 sm:p-5">
		{#if data.userState}
			<div class="flex items-center gap-3">
				<Logo
					src={data.userState.logo}
					alt={data.userState.name}
					class="size-10 rounded-sm"
					placeholderIcon={FluentBuildingGovernment20Filled}
				/>
				<div class="min-w-0 flex-1">
					<p class="text-[10px] tracking-[0.2em] text-fg-muted uppercase">Your state</p>
					<a
						href="/state/{data.userState.id}"
						class="block truncate font-serif text-lg font-bold text-fg hover:text-primary-hover"
					>
						{data.userState.name}
					</a>
				</div>
				{#if data.isMemberPresident}
					<Badge tone="green" icon={FluentCheckmarkCircle20Filled}>Member</Badge>
				{:else if data.myApplication}
					<Badge tone="amber" icon={FluentHourglass20Filled}>Application pending</Badge>
				{:else if data.canJoin}
					<Badge tone="neutral" icon={FluentPersonAdd20Filled}>Not a member</Badge>
				{:else}
					<Badge tone="neutral">No open action</Badge>
				{/if}
			</div>

			{#if data.myApplication}
				<form method="POST" action="?/withdrawApplication" use:enhance class="mt-3 border-t border-line/15 pt-3">
					<div class="flex flex-col sm:flex-row sm:items-center gap-3">
						<div class="flex-1 space-y-2">
							<p class="text-xs text-fg-muted">
								Application open · member states vote · closes
								<span class="font-mono">{formatDateTime(data.myApplication.expiresAt)}</span>
							</p>
							{@render tally(
								data.myApplication.pro,
								data.myApplication.contra,
								data.memberCount,
								"admit",
								"refuse",
								"bg-positive"
							)}
						</div>
						<Button type="submit" variant="soft-red" size="sm" icon={FluentDismiss20Filled}>Withdraw</Button>
					</div>
				</form>
			{:else if data.canJoin}
				<form method="POST" action="?/join" use:enhance class="mt-3 border-t border-line/15 pt-3">
					<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
						<p class="text-xs text-fg-muted">
							Your state is not in a bloc. Applying signs this charter; members vote on admission.
						</p>
						<Button type="submit" variant="primary" icon={FluentPersonAdd20Filled} class="w-full sm:w-auto">
							Apply
						</Button>
					</div>
				</form>
			{:else if data.isMemberPresident}
				<p class="mt-2 text-xs text-fg-muted">
					Your state signed this charter. The leave action sits in the header above.
				</p>
			{:else}
				<p class="mt-2 text-xs text-fg-muted">
					Your state is already in another bloc, or has another application pending.
				</p>
			{/if}
		{:else}
			<div class="flex items-center gap-3 text-sm text-fg-muted">
				<FluentInfo20Filled class="size-5 shrink-0 text-primary-fg" />
				<p>Only state presidents can join or leave a bloc.</p>
			</div>
		{/if}
	</section>

	<!-- Combined weight of the signatories, in the same power units as the state pages. -->
	<section class="panel rounded-sm p-4 sm:p-5 mt-4 space-y-4">
		<div class="flex flex-wrap items-baseline justify-between gap-2">
			<h2 class="section-title">Bloc strength</h2>
			<p class="font-mono text-sm text-fg-muted">
				<a href="/state/{data.strength.topMember?.id}" class="hover:text-primary-fg">
					strongest: {data.strength.topMember?.name ?? "—"}
				</a>
			</p>
		</div>
		<div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
			<div class="panel-muted rounded-sm p-3">
				<p class="text-[10px] uppercase tracking-wide text-fg-muted">Combined power</p>
				<p class="font-mono text-lg font-bold text-positive-fg">{data.strength.power.toLocaleString()}</p>
			</div>
			<div class="panel-muted rounded-sm p-3">
				<p class="text-[10px] uppercase tracking-wide text-fg-muted">Avg. stability</p>
				<p class="font-mono text-lg font-bold text-fg">{data.strength.stability}</p>
			</div>
			<div class="panel-muted rounded-sm p-3">
				<p class="text-[10px] uppercase tracking-wide text-fg-muted">Population</p>
				<p class="font-mono text-lg font-bold text-fg">{data.strength.population.toLocaleString()}</p>
			</div>
			<div class="panel-muted rounded-sm p-3">
				<p class="text-[10px] uppercase tracking-wide text-fg-muted">Regions</p>
				<p class="font-mono text-lg font-bold text-fg">{data.strength.regions.toLocaleString()}</p>
			</div>
		</div>
		{#if data.strength.members.length}
			<ul class="space-y-1.5">
				{#each data.strength.members as member (member.id)}
					<li class="rounded-sm panel-muted px-3 py-2">
						<a href="/state/{member.id}" class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm group">
							<Logo
								src={member.logo}
								alt={member.name}
								class="size-6! rounded-sm! shrink-0"
								placeholderIcon={FluentBuildingGovernment20Filled}
							/>
							<span class="min-w-0 flex-1 truncate group-hover:text-primary-fg">{member.name}</span>
							<span class="font-mono text-xs text-fg-muted">{member.population.toLocaleString()} people</span>
							<span class="font-mono text-xs text-fg-muted">stability {member.stability}</span>
							<span class="w-28 shrink-0 text-right font-mono text-xs text-positive-fg">{member.score} pts</span>
						</a>
						<div class="mt-1 h-1 rounded-full bg-surface-8 overflow-hidden">
							<div
								class="h-full bg-primary/70"
								style="width: {Math.min(100, (member.score / Math.max(1, data.strength.topMember?.score ?? 1)) * 100)}%"
							></div>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<!-- Feedback from plain form posts -->
	{#if form?.error}
		<div class="bg-red-600/10 border border-red-500/30 text-red-300 rounded-sm p-4 flex items-center gap-3 text-sm">
			{form.error}
		</div>
	{/if}
	{#if form?.success}
		<div
			class="bg-positive-bg/18 border border-positive/30 text-positive-fg rounded-sm p-4 flex items-center gap-3 text-sm animate-rise-in"
		>
			{form.message ?? "Bloc membership updated"}
		</div>
	{/if}

	<!-- Leadership -->
	<section class="panel rounded-sm p-5 space-y-4">
		<h2 class="section-title">Leadership</h2>

		<div class="flex flex-wrap items-center gap-x-6 gap-y-3">
			{#if data.leader}
				<UserLink
					size="md"
					id={data.leader.userId}
					name={data.leader.name}
					avatar={data.leader.logo}
					subtitle="Bloc leader · elected {formatDate(data.leader.appointedAt)}"
				/>
			{:else}
				<p class="text-sm text-fg-muted">No leader elected yet.</p>
			{/if}
			{#each data.diplomats as diplomat (diplomat.id)}
				<UserLink size="sm" id={diplomat.userId} name={diplomat.name} avatar={diplomat.logo} subtitle="Diplomat" />
			{:else}
				<p class="panel-muted w-full rounded-sm px-3 py-2.5 text-xs text-fg-muted">
					No diplomats appointed yet — the bloc leader can appoint up to two to represent the alliance.
				</p>
			{/each}
		</div>

		{#if data.election}
			{#if data.election.status === "active"}
				<!-- Ballot paper -->
				<div class="paper relative overflow-hidden rounded-sm p-4 space-y-3">
					<span class="stamp pointer-events-none absolute top-3 right-3" style="--stamp-tilt: 6deg">Ballot</span>
					<div
						class="flex flex-wrap items-baseline justify-between gap-2 border-b-[3px] border-double border-line/50 pb-2 pr-16"
					>
						<p class="font-serif text-base font-bold uppercase tracking-wide text-fg">Bloc leader</p>
						<p class="text-[11px] text-fg-muted">
							<span class="font-mono">{data.blocLeaderVotesCast}</span> cast · closes
							<span class="font-mono">{formatDateTime(data.election.votingEndsAt)}</span>
						</p>
					</div>

					{#if data.candidates.length === 0}
						<p class="text-sm text-fg-muted">No candidates yet. Presidents nominate from a citizen's profile.</p>
					{:else}
						<ul class="divide-y divide-dashed divide-line/15">
							{#each data.candidates as candidate (candidate.userId)}
								{const isMyVote = $derived(data.myBlocLeaderVote === candidate.userId)}
								<li class="flex items-center gap-3 rounded-sm py-2" data-ballot>
									<UserLink
										size="sm"
										id={candidate.userId}
										name={candidate.name}
										avatar={candidate.logo}
										class="flex-1"
									/>
									{#if data.canVoteForBlocLeader}
										<form method="POST" action="?/voteBlocLeader" use:enhance={castBallot}>
											<input type="hidden" name="candidateUserId" value={candidate.userId} />
											<button
												type="submit"
												class="tap-target press-spring flex items-center gap-2 rounded-sm px-1 text-xs text-fg-muted hover:text-primary-fg"
												aria-label="Vote for {candidate.name}"
												aria-pressed={isMyVote}
											>
												{isMyVote ? "Your vote" : "Mark"}
												{@render box(isMyVote)}
											</button>
										</form>
									{:else}
										{@render box(isMyVote)}
									{/if}
								</li>
							{/each}
						</ul>
					{/if}
					<p class="text-[11px] text-fg-muted">
						{data.canVoteForBlocLeader ? "Secret until it closes." : "Member presidents vote."}
					</p>
				</div>
			{:else}
				<p class="text-xs text-fg-muted">
					Next election · nominations open <span class="font-mono">{formatDateTime(data.election.votingStartsAt)}</span>
				</p>
			{/if}
		{/if}
	</section>

	<!-- Membership applications -->
	{#if data.applications.length > 0}
		<section class="space-y-3">
			<h2 class="section-title">Applications</h2>
			<div class="grid gap-3 sm:grid-cols-2">
				{#each data.applications as application (application.id)}
					<article out:vanish class="paper rounded-sm p-4 space-y-3" data-ballot>
						<a href="/state/{application.state.id}" class="group flex items-center gap-3">
							<Logo
								src={application.state.logo}
								alt={application.state.name}
								class="size-11 rounded-sm"
								placeholderIcon={FluentBuildingGovernment20Filled}
							/>
							<div class="min-w-0">
								<p class="text-[10px] uppercase tracking-[0.2em] text-fg-muted">Application for membership</p>
								<p class="truncate font-serif text-lg font-bold text-fg group-hover:underline">
									{application.state.name}
								</p>
							</div>
						</a>
						{@render tally(application.pro, application.contra, data.memberCount, "admit", "refuse", "bg-positive")}
						<p class="text-[11px] text-fg-muted">
							Majority admits · closes <span class="font-mono">{formatDateTime(application.expiresAt)}</span>
						</p>
						{#if data.isMemberPresident}
							<form
								method="POST"
								action="?/voteApplication"
								use:enhance={castBallot}
								class="grid grid-cols-2 gap-2 border-t border-dashed border-line/20 pt-3"
							>
								<input type="hidden" name="applicationId" value={application.id} />
								{#each [["pro", "Admit"], ["contra", "Refuse"]] as [value, label] (value)}
									<button
										type="submit"
										name="vote"
										{value}
										aria-pressed={application.myVote === value}
										class="tap-target press-spring flex items-center gap-2 rounded-sm border px-3 py-2 text-sm transition-colors {application.myVote ===
										value
											? 'border-primary/50 bg-primary/12 text-primary-fg'
											: 'border-line/20 text-fg-soft hover:border-primary/40'}"
									>
										{@render box(application.myVote === value)}
										{label}
									</button>
								{/each}
							</form>
						{/if}
					</article>
				{/each}
			</div>
		</section>
	{/if}

	<!-- Expulsion votes -->
	{#if data.expulsions.length > 0}
		<section class="space-y-3">
			<h2 class="section-title text-red-300">Expulsion votes</h2>
			<div class="grid gap-3 sm:grid-cols-2">
				{#each data.expulsions as expulsion (expulsion.id)}
					{const needed = $derived(Math.floor(expulsion.voters / 2) + 1)}
					<article out:vanish class="paper rounded-sm p-4 space-y-3" data-ballot>
						<a href="/state/{expulsion.state.id}" class="group flex items-center gap-3">
							<Logo
								src={expulsion.state.logo}
								alt={expulsion.state.name}
								class="size-11 rounded-sm grayscale"
								placeholderIcon={FluentBuildingGovernment20Filled}
							/>
							<div class="min-w-0">
								<p class="text-[10px] uppercase tracking-[0.2em] text-[var(--color-stamp)]">Motion to expel</p>
								<p class="truncate font-serif text-lg font-bold text-fg group-hover:underline">
									{expulsion.state.name}
								</p>
							</div>
						</a>
						{#if expulsion.reason}
							<p class="border-l-2 border-red-500/40 pl-2 font-serif text-sm italic text-fg-soft">
								“{expulsion.reason}”
							</p>
						{/if}
						{@render tally(expulsion.pro, expulsion.contra, expulsion.voters, "expel", "keep", "bg-red-400")}
						<p class="text-[11px] text-fg-muted">
							{needed} of {expulsion.voters} needed · closes
							<span class="font-mono">{formatDateTime(expulsion.expiresAt)}</span>
						</p>
						{#if expulsion.canVote}
							<form
								method="POST"
								action="?/voteExpulsion"
								use:enhance={withToast}
								class="grid grid-cols-2 gap-2 border-t border-dashed border-line/20 pt-3"
							>
								<input type="hidden" name="expulsionId" value={expulsion.id} />
								{#each [["pro", "Expel"], ["contra", "Keep"]] as [value, label] (value)}
									<button
										type="submit"
										name="vote"
										{value}
										aria-pressed={expulsion.myVote === value}
										class="tap-target press-spring flex items-center gap-2 rounded-sm border px-3 py-2 text-sm transition-colors {expulsion.myVote ===
										value
											? value === 'pro'
												? 'border-red-500/50 bg-red-600/10 text-[var(--color-stamp)]'
												: 'border-friendly/50 bg-friendly-bg/18 text-fg'
											: 'border-line/20 text-fg-soft hover:border-primary/40'}"
									>
										{@render box(expulsion.myVote === value)}
										{label}
									</button>
								{/each}
							</form>
						{:else if expulsion.isTarget}
							<p class="text-xs text-primary-fg">Your state can't vote on its own expulsion.</p>
						{/if}
					</article>
				{/each}
			</div>
		</section>
	{/if}

	<!-- Active wars -->
	{#if data.activeWars.length > 0}
		<section class="space-y-2">
			<h2 class="section-title">
				Active wars
				<span class="h-px flex-1 bg-line/15"></span>
				<span class="data normal-case tracking-normal text-fg-faint">{data.activeWars.length}</span>
			</h2>
			{#each data.activeWars as war (war.id)}
				<a
					href="/war/{war.id}"
					class="panel-interactive flex items-center gap-3 rounded-sm border-red-500/35 p-3 sm:p-4"
				>
					<Logo
						src={war.attacker.logo}
						alt={war.attacker.name}
						class="size-9 rounded-sm"
						placeholderIcon={FluentBuildingGovernment20Filled}
					/>
					<div class="min-w-0 flex-1 text-center">
						<p class="flex items-center justify-center gap-1.5 text-[10px] uppercase tracking-widest text-red-300">
							<span class="size-1.5 rounded-full bg-red-500 animate-pulse"></span>At war
						</p>
						<p class="truncate text-sm">
							<span class="font-bold text-red-300">{war.attacker.name}</span>
							<span class="mx-1 font-serif italic text-fg-muted">vs</span>
							<span class="font-bold text-friendly-fg">{war.defender.name}</span>
						</p>
						{#if war.activeBattles > 0}
							<p class="text-[10px] text-primary-fg">
								{war.activeBattles}
								{war.activeBattles === 1 ? "battle" : "battles"} on
							</p>
						{/if}
					</div>
					<Logo
						src={war.defender.logo}
						alt={war.defender.name}
						class="size-9 rounded-sm"
						placeholderIcon={FluentBuildingGovernment20Filled}
					/>
				</a>
			{/each}
		</section>
	{/if}

	<!-- Annex: signatories -->
	<section class="paper rounded-sm px-4 py-4 sm:px-6">
		<header
			class="flex flex-wrap items-baseline justify-between gap-2 border-b-[3px] border-double border-line/50 pb-2"
		>
			<div>
				<h2 class="font-serif text-base font-black uppercase tracking-[0.2em]">Annex A · Signatories</h2>
				<p class="font-mono text-[9px] uppercase tracking-[0.16em] text-fg-muted">
					{data.bloc.name} · {data.memberCount} instrument{data.memberCount === 1 ? "" : "s"} of accession
				</p>
			</div>
			<span class="font-mono text-[9px] uppercase tracking-[0.16em] text-fg-muted">
				Signed {formatDate(data.bloc.createdAt)}
			</span>
		</header>

		{#if data.memberStates.length}
			<div class="overflow-x-auto">
				<table class="mt-2 w-full min-w-[38rem] text-sm">
					<thead>
						<tr class="border-b border-line/40 font-mono text-[9px] uppercase tracking-[0.14em] text-fg-muted">
							<th class="py-1 pr-2 text-left font-medium">State</th>
							<th class="px-2 py-1 text-left font-medium">Signatory</th>
							<th class="px-2 py-1 text-right font-medium">Acceded</th>
							<th class="px-2 py-1 text-right font-medium">Population</th>
							<th class="px-2 py-1 text-right font-medium">Defence</th>
							<th class="py-1 pl-2 text-right font-medium"><span class="sr-only">Actions</span></th>
						</tr>
					</thead>
					<tbody>
						{#each data.memberStates as state (state.id)}
							<tr out:vanish class="border-b border-line/20 align-top last:border-0">
								<td class="min-w-0 py-2 pr-2">
									<a
										href="/state/{state.id}"
										class="flex min-w-0 items-center gap-2 font-serif font-bold text-fg hover:underline"
									>
										<Logo
											src={state.logo}
											alt=""
											class="size-6 shrink-0 rounded-sm"
											placeholderIcon={FluentBuildingGovernment20Filled}
										/>
										<span class="truncate">{state.name}</span>
										{#if state.rating}
											<span class="shrink-0 font-mono text-[9px] font-normal text-fg-muted">#{state.rating}</span>
										{/if}
									</a>
								</td>
								<td class="px-2 py-2">
									{#if state.president}
										<UserLink
											size="xs"
											id={state.president.userId}
											name={state.president.name}
											avatar={state.presidentAvatar}
										/>
									{:else}
										<span class="text-xs text-fg-muted">No president</span>
									{/if}
								</td>
								<td class="data px-2 py-2 text-right text-xs">{formatDate(state.joinedAt)}</td>
								<td class="data px-2 py-2 text-right text-xs">{state.population.toLocaleString()}</td>
								<td class="px-2 py-2 text-right">
									{#if data.bloc.defenceSpendingGuideline != null}
										{const guideline = $derived(data.bloc.defenceSpendingGuideline)}
										<Badge
											tone={state.defence.income > 0 && state.defence.percent >= guideline ? "green" : "amber"}
											size="xs"
										>
											{state.defence.income > 0 ? `${state.defence.percent}% / ${guideline}%` : "No data"}
										</Badge>
									{:else}
										<span class="text-xs text-fg-muted">—</span>
									{/if}
								</td>
								<td class="py-2 pl-2 text-right">
									{#if data.expellableStateIds.includes(state.id)}
										<form
											method="POST"
											action="?/proposeExpulsion"
											use:confirmSubmit={{
												title: `Vote on expelling ${state.name}?`,
												body: "The other member states vote for 3 days. Your state's vote counts as in favour.",
												confirmLabel: "Open vote",
												danger: true
											}}
											use:enhance={withToast}
										>
											<input type="hidden" name="stateId" value={state.id} />
											<IconButton
												type="submit"
												icon={FluentPersonDelete20Filled}
												label="Propose expelling {state.name}"
												variant="soft-red"
												size="sm"
											/>
										</form>
									{/if}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else}
			<p class="py-4 text-center text-sm text-fg-muted">No signatories yet.</p>
		{/if}
	</section>

	<!-- Trade embargoes -->
	<section class="panel rounded-sm p-5 space-y-3">
		<h2 class="section-title">Trade embargoes</h2>
		{#if data.embargoes.length}
			<ul class="space-y-2">
				{#each data.embargoes as embargo (embargo.id)}
					<li class="panel-muted flex flex-wrap items-center gap-2 rounded-sm p-3 text-sm">
						<a href="/state/{embargo.targetStateId}" class="font-medium text-fg hover:text-primary-hover">
							{embargo.targetName}
						</a>
						<Badge tone="red" size="xs">embargo</Badge>
						<span class="text-xs text-fg-muted">{embargo.reason}</span>
						{#if data.isLeader}
							<form method="POST" action="?/liftEmbargo" use:enhance={withToast} class="ml-auto">
								<input type="hidden" name="embargoId" value={embargo.id} />
								<Button type="submit" size="xs" variant="ghost">Lift</Button>
							</form>
						{/if}
					</li>
				{/each}
			</ul>
		{:else}
			<p class="text-xs text-fg-muted">No embargoes in force.</p>
		{/if}
		{#if data.isLeader}
			<form
				method="POST"
				action="?/declareEmbargo"
				use:enhance={withToast}
				class="flex flex-wrap items-end gap-2 border-t border-line/20 pt-3"
			>
				<div class="min-w-40 flex-1">
					<label class="field-label" for="embargo-target">Target state</label>
					<div class="mt-1">
						<SearchSelect
							id="embargo-target"
							name="targetStateId"
							items={data.embargoTargets}
							showId
							placeholder="State…"
							searchPlaceholder="Search states…"
						/>
					</div>
				</div>
				<label class="min-w-40 flex-1">
					<span class="field-label">Reason</span>
					<input
						name="reason"
						required
						maxlength="500"
						class="field-control mt-1 w-full rounded-sm px-2 py-1.5 text-sm"
					/>
				</label>
				<Button type="submit" size="sm" variant="secondary">Declare embargo</Button>
			</form>
		{/if}
	</section>

	<!-- War record -->
	{#if pastWars.length}
		<section class="panel rounded-sm p-5 space-y-3">
			<h2 class="section-title">War record</h2>
			<WarHistory wars={pastWars} />
		</section>
	{/if}

	<div class="mt-4 flex flex-wrap gap-2">
		<Button href="/bloc/{data.bloc.id}/history" size="sm" variant="secondary" icon={FluentHistory20Filled}>
			Full history
		</Button>
		<Button href="/chat" size="sm" variant="secondary" icon={FluentChat20Filled}>Chat</Button>
	</div>
</PageContainer>

<!-- Edit Bloc Bottom Sheet -->
{#if data.isLeader && data.editForm}
	<EditBlocSheet bind:open={showEditBlocSheet} editForm={data.editForm} currentLogo={data.bloc.logo} />
{/if}

<style>
	/* Wax seal pressed at the foot of the charter. */
	.wax-seal {
		background: radial-gradient(
			circle at 35% 30%,
			color-mix(in oklab, var(--seal) 65%, white),
			var(--seal) 55%,
			color-mix(in oklab, var(--seal) 65%, black)
		);
		box-shadow:
			inset 0 0 0 2px color-mix(in oklab, var(--seal) 70%, black),
			inset 0 2px 6px rgb(255 255 255 / 0.25),
			0 2px 5px rgb(0 0 0 / 0.35);
	}
</style>
