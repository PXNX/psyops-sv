<!-- src/routes/party/[id]/member/+page.svelte -->
<script lang="ts">
	import { vanish } from "#lib/utils/motion.js";
	import { toast, toastResult } from "#lib/ui/toast.svelte.js";
	import { enhance } from "$app/forms";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentPersonAdd20Filled from "~icons/fluent/person-add-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import FluentArrowUp20Filled from "~icons/fluent/arrow-up-20-filled";
	import FluentArrowDown20Filled from "~icons/fluent/arrow-down-20-filled";
	import FluentDelete20Filled from "~icons/fluent/delete-20-filled";
	import FluentWarning20Filled from "~icons/fluent/warning-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentSettings20Filled from "~icons/fluent/settings-20-filled";
	import FluentPersonAvailable20Filled from "~icons/fluent/person-available-20-filled";
	import FluentCrown20Filled from "~icons/fluent/crown-20-filled";
	import FluentPerson20Filled from "~icons/fluent/person-20-filled";
	import FluentSearch20Filled from "~icons/fluent/search-20-filled";
	import FluentDismissCircle20Filled from "~icons/fluent/dismiss-circle-20-filled";
	import UserLink from "#lib/component/UserLink.svelte";
	import PartyTag from "#lib/component/PartyTag.svelte";
	import { celebrate } from "#lib/utils/celebrate.js";
	import Modal from "#lib/component/Modal.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { Button, IconButton, Badge } from "#lib/component/ui/index.js";
	import { formatDate } from "#lib/utils/formatting.js";

	const { data } = $props();

	let kickModalOpen = $state(false);
	let disbandModalOpen = $state(false);
	let memberToKick = $state<{ id: string; name: string } | null>(null);
	let kickingMemberId = $state<string | null>(null);
	let promotingMemberId = $state<string | null>(null);
	let demotingMemberId = $state<string | null>(null);
	let disbanding = $state(false);
	let disbandConfirmText = $state("");
	const disbandConfirmed = $derived(disbandConfirmText.trim() === data.party.name);
	let togglingAutoAccept = $state(false);
	let processingApplicationId = $state<number | null>(null);
	let search = $state("");
	let roleFilter = $state<"all" | "officer" | "member">("all");

	const canManageMembers = $derived(data.isLeader || data.isDeputy);
	const isOnlyMember = $derived(data.members.length === 1 && data.isLeader);
	const leaderId = $derived(data.members.find((m) => m.role === "leader")?.userId);
	const officerCount = $derived(data.members.filter((m) => m.role === "leader" || m.role === "deputy").length);

	const query = $derived(search.trim().toLowerCase());
	const matchesQuery = (name: string | null) => !query || (name ?? "Anonymous").toLowerCase().includes(query);
	const matchesFilter = (role: string) =>
		roleFilter === "all" || (roleFilter === "officer" ? role !== "member" : role === "member");
	const narrowed = $derived(!!query || roleFilter !== "all");

	const ROLE_FILTERS = $derived([
		{ value: "all" as const, label: "All", count: data.members.length },
		{ value: "officer" as const, label: "Officers", count: officerCount },
		{ value: "member" as const, label: "Members", count: data.members.length - officerCount }
	]);

	// The roster reads top-down by rank: leader, then deputies, then members.
	const roster = $derived(
		(
			[
				{ role: "leader", label: "Leader", blurb: "heads the party" },
				{ role: "deputy", label: "Deputy", blurb: "runs the party day to day" },
				{ role: "member", label: "Members", blurb: "the floor of the party" }
			] as const
		)
			.map((group) => ({
				...group,
				total: data.members.filter((m) => m.role === group.role).length,
				members: data.members
					.filter((m) => m.role === group.role && matchesQuery(m.user.name) && matchesFilter(m.role))
					.toSorted((a, b) => new Date(a.joinedAt).getTime() - new Date(b.joinedAt).getTime())
			}))
			.filter((group) => group.members.length > 0)
	);
	const shownCount = $derived(roster.reduce((sum, group) => sum + group.members.length, 0));

	function openKickModal(userId: string, name: string) {
		memberToKick = { id: userId, name };
		kickModalOpen = true;
	}
</script>

<PageContainer maxWidth="5xl">
	<!-- Header -->
	<PageHeader
		title="Roster"
		subtitle="{data.members.length} {data.members.length === 1
			? 'member'
			: 'members'} · {officerCount} {officerCount === 1 ? 'officer' : 'officers'}"
		icon={FluentPeople20Filled}
		backHref="/party/{data.party.id}"
		backLabel={data.party.name}
	/>

	<div class="space-y-4 sm:space-y-5">
		<!-- Auto-Accept Settings -->
		{#if data.isLeader}
			<div class="panel rounded-sm p-4">
				<div class="flex items-center justify-between gap-3">
					<div class="flex items-center gap-3">
						<FluentSettings20Filled class="size-4 text-friendly shrink-0" />
						<div>
							<span class="text-sm font-bold text-fg">Auto-accept</span>
							<p class="text-xs text-fg-muted mt-0.5">
								{data.party.autoAcceptMembers ? "Members join instantly" : "Requires approval"}
							</p>
						</div>
					</div>
					<form
						method="POST"
						action="?/toggleAutoAccept"
						use:enhance={() => {
							togglingAutoAccept = true;
							return async ({ update }) => {
								await update();
								togglingAutoAccept = false;
							};
						}}
					>
						<input
							type="checkbox"
							aria-label="Auto-accept new members"
							class="toggle toggle-sm tap-target border-line/25 checked:border-positive/50 checked:bg-positive-bg checked:text-positive-fg"
							checked={data.party.autoAcceptMembers}
							disabled={togglingAutoAccept}
							onchange={(e) => e.currentTarget.form?.requestSubmit()}
						/>
					</form>
				</div>
			</div>
		{/if}

		<!-- Pending Applications -->
		{#if canManageMembers && data.pendingApplications.length > 0}
			<div class="panel rounded-sm p-5 space-y-3 border-primary/35">
				<div class="flex items-center justify-between">
					<h2 class="section-title">
						<FluentPersonAvailable20Filled class="size-5 text-primary-fg" />
						Applications
					</h2>
					<Badge tone="amber">{data.pendingApplications.length}</Badge>
				</div>
				<div class="space-y-2">
					{#each data.pendingApplications as application (application.id)}
						<div out:vanish class="flex items-center gap-3 panel-muted rounded-sm p-3">
							<UserLink
								size="sm"
								id={application.userId}
								name={application.user.name}
								avatar={application.user.logo}
								subtitle="Applied {formatDate(application.appliedAt)}"
								class="flex-1"
							/>
							<div class="flex items-center gap-1.5">
								<form
									method="POST"
									action="?/acceptApplication"
									use:enhance={() => {
										processingApplicationId = application.id;
										return async ({ result, update }) => {
											await update();
											processingApplicationId = null;
											if (result.type === "success") celebrate(document.getElementById("party-roster"));
										};
									}}
								>
									<input type="hidden" name="applicationId" value={application.id} />
									<IconButton
										type="submit"
										icon={FluentCheckmark20Filled}
										label="Accept"
										variant="soft-emerald"
										size="sm"
										shape="square"
										disabled={processingApplicationId === application.id}
									/>
								</form>
								<form
									method="POST"
									action="?/rejectApplication"
									use:enhance={() => {
										processingApplicationId = application.id;
										return async ({ update }) => {
											await update();
											processingApplicationId = null;
										};
									}}
								>
									<input type="hidden" name="applicationId" value={application.id} />
									<IconButton
										type="submit"
										icon={FluentDismiss20Filled}
										label="Reject"
										variant="soft-red"
										size="sm"
										shape="square"
										disabled={processingApplicationId === application.id}
									/>
								</form>
							</div>
						</div>
					{/each}
				</div>
			</div>
		{/if}

		<!-- Disband Warning -->
		{#if isOnlyMember}
			<div class="bg-red-600/10 border border-red-500/30 text-red-300 rounded-sm p-4 flex items-start gap-3">
				<FluentWarning20Filled class="size-5 text-red-400 shrink-0 mt-0.5" />
				<div class="flex-1">
					<span class="text-sm font-bold">Only member — party can be disbanded</span>
					{#if data.isOnlyPartyInState}
						<p class="text-xs text-red-300/80 mt-1">
							This will abolish {data.party.state.name} and make all regions independent.
						</p>
					{/if}
				</div>
				<Button
					variant="soft-red"
					size="sm"
					icon={FluentDelete20Filled}
					class="shrink-0"
					onclick={() => (disbandModalOpen = true)}
				>
					Disband
				</Button>
			</div>
		{/if}

		<!-- Roster: grouped by rank, searchable, one row per member -->
		<section id="party-roster" class="space-y-3">
			<div class="flex items-center gap-2">
				<h2 class="section-title">
					<FluentPeople20Filled class="size-5" style="color: {data.party.color}" />
					Roster by rank
				</h2>
				<PartyTag abbreviation={data.party.abbreviation} color={data.party.color} />
				<span class="h-px flex-1 bg-line/15"></span>
				<a href="/party/{data.party.id}" class="shrink-0" aria-label={data.party.name} title={data.party.name}>
					<span
						class="grid size-8 place-items-center overflow-hidden rounded-sm border border-line/15"
						style="background-color: {data.party.color}"
					>
						{#if data.party.logoUrl}
							<img loading="lazy" decoding="async" src={data.party.logoUrl} alt="" class="size-6 object-contain" />
						{:else}
							<FluentShield20Filled class="size-5 text-fg" />
						{/if}
					</span>
				</a>
				<span class="data text-xs text-fg-faint">{data.members.length}</span>
			</div>

			<!-- Search and role filters -->
			<div class="panel-muted space-y-2 rounded-sm p-3">
				<div class="relative">
					<FluentSearch20Filled
						class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted"
					/>
					<input
						type="search"
						bind:value={search}
						placeholder="Search the roster…"
						aria-label="Search members by name"
						class="field-control w-full rounded-sm py-2 pr-9 pl-9 text-sm"
					/>
					{#if search}
						<button
							type="button"
							class="tap-target absolute top-1/2 right-2 -translate-y-1/2 rounded-full text-fg-muted transition-colors hover:text-fg"
							onclick={() => (search = "")}
							aria-label="Clear search"
							title="Clear search"
						>
							<FluentDismissCircle20Filled class="size-5" />
						</button>
					{/if}
				</div>
				<div class="flex flex-wrap gap-1.5" role="group" aria-label="Filter by role">
					{#each ROLE_FILTERS as filter (filter.value)}
						<button
							type="button"
							class="tap-target rounded-full border px-3 py-1.5 text-xs transition-colors {roleFilter === filter.value
								? 'border-primary bg-primary/12 text-primary-fg'
								: 'border-line/20 text-fg-muted hover:border-primary/40'}"
							aria-pressed={roleFilter === filter.value}
							onclick={() => (roleFilter = filter.value)}
						>
							{filter.label}<span class="ml-1.5 text-[10px] opacity-70">{filter.count}</span>
						</button>
					{/each}
				</div>
			</div>

			{#if roster.length === 0}
				<EmptyState
					icon={FluentPeople20Filled}
					title={query
						? `No member matches “${search.trim()}”.`
						: roleFilter !== "all"
							? "Nobody in this group yet."
							: "This party has no members yet."}
					class="p-8"
				>
					{#snippet actions()}
						{#if narrowed}
							<Button
								variant="ghost"
								size="xs"
								onclick={() => {
									search = "";
									roleFilter = "all";
								}}
							>
								Clear the filters
							</Button>
						{/if}
					{/snippet}
				</EmptyState>
			{:else}
				{#each roster as group (group.role)}
					<div class="space-y-2">
						<div class="flex items-center gap-2 px-1">
							{#if group.role === "leader"}
								<FluentCrown20Filled class="size-4 text-primary" />
							{:else if group.role === "deputy"}
								<FluentShield20Filled class="size-4 text-friendly-fg" />
							{:else}
								<FluentPerson20Filled class="size-4 text-fg-muted" />
							{/if}
							<h3 class="section-title">{group.label}</h3>
							<span class="text-[10px] text-fg-faint">{group.blurb}</span>
							<span class="h-px flex-1 bg-line/10"></span>
							<Badge tone={group.role === "leader" ? "amber" : group.role === "deputy" ? "blue" : "neutral"} size="xs">
								{narrowed ? `${group.members.length}/${group.total}` : group.total}
							</Badge>
						</div>
						<ul class="space-y-2">
							{#each group.members as member (member.userId)}
								<li out:vanish class="panel rounded-sm">
									<div class="flex flex-wrap items-center gap-x-3 gap-y-2 p-3">
										<UserLink
											size="md"
											id={member.userId}
											name={member.user.name || "Anonymous"}
											avatar={member.user.logo}
											subtitle="Since {formatDate(member.joinedAt)}{member.acceptedByName
												? ` · by ${member.acceptedByName}`
												: ''}"
											class="min-w-40 flex-1"
										/>
										<div class="ml-auto flex items-center gap-1.5">
											{#if member.userId === data.currentUserId}
												<Badge tone="blue" size="xs">You</Badge>
											{/if}
											{#if member.role === "leader" || member.role === "deputy"}
												<span
													class="animate-stamp shrink-0 rounded-sm border-2 px-1.5 py-0.5 font-serif text-[10px] font-black tracking-widest uppercase"
													style="border-color: {data.party.color}; color: {data.party.color}; --stamp-tilt: -8deg"
												>
													{member.role === "leader" ? "Leader" : "Deputy"}
												</span>
											{/if}
											{#if canManageMembers && member.userId !== leaderId}
												{#if data.isLeader && member.role !== "leader"}
													{#if member.role === "member"}
														<form
															method="POST"
															action="?/promote"
															use:enhance={() => {
																promotingMemberId = member.userId;
																return async ({ update }) => {
																	await update();
																	promotingMemberId = null;
																};
															}}
														>
															<input type="hidden" name="userId" value={member.userId} />
															<IconButton
																type="submit"
																icon={FluentArrowUp20Filled}
																label="Promote to deputy"
																variant="soft-emerald"
																size="sm"
																shape="square"
																disabled={promotingMemberId === member.userId}
															/>
														</form>
													{:else if member.role === "deputy"}
														<form
															method="POST"
															action="?/demote"
															use:enhance={() => {
																demotingMemberId = member.userId;
																return async ({ update }) => {
																	await update();
																	demotingMemberId = null;
																};
															}}
														>
															<input type="hidden" name="userId" value={member.userId} />
															<IconButton
																type="submit"
																icon={FluentArrowDown20Filled}
																label="Demote to member"
																variant="soft-amber"
																size="sm"
																shape="square"
																disabled={demotingMemberId === member.userId}
															/>
														</form>
													{/if}
												{/if}

												{#if (data.isLeader && member.userId !== leaderId) || (data.isDeputy && member.role === "member")}
													<IconButton
														icon={FluentDismiss20Filled}
														label="Kick"
														variant="soft-red"
														size="sm"
														shape="square"
														onclick={() => openKickModal(member.userId, member.user.name || "this member")}
													/>
												{/if}
											{/if}
										</div>
									</div>
								</li>
							{/each}
						</ul>
					</div>
				{/each}
				{#if narrowed}
					<p class="px-1 text-xs text-fg-muted">Showing {shownCount} of {data.members.length} members.</p>
				{/if}
			{/if}
		</section>

		<!-- Join CTA -->
		{#if data.canJoin && !data.isMember}
			<div class="panel rounded-sm p-4 sm:p-5 overflow-hidden relative" style="background-color: {data.party.color}0d;">
				<form
					method="POST"
					action="/party/{data.party.id}?/join"
					use:enhance={() => {
						return async ({ result, update }) => {
							// The action lives on the parent /party/[id] route; stay on this
							// member list page instead of navigating there after joining.
							await update({ navigate: false });
							if (result.type === "success") celebrate(document.getElementById("party-roster"));
						};
					}}
				>
					<div class="flex flex-col sm:flex-row items-center justify-between gap-3">
						<div class="text-center sm:text-left">
							<span class="text-sm font-bold text-fg">Join {data.party.name}</span>
							<p class="text-xs text-fg-muted mt-0.5">
								{data.party.autoAcceptMembers ? "Instant membership" : "Leadership approves"}
							</p>
						</div>
						<Button type="submit" variant="primary" icon={FluentPersonAdd20Filled} class="w-full sm:w-auto">
							{data.party.autoAcceptMembers ? "Join" : "Apply"}
						</Button>
					</div>
				</form>
			</div>
		{:else if data.hasApplied}
			<div
				class="bg-primary/12 border border-primary/35 text-primary-fg rounded-sm p-4 flex items-center justify-center gap-3"
			>
				<span class="text-sm">Application pending review</span>
			</div>
		{/if}
	</div>
</PageContainer>

<!-- Kick Modal -->
<Modal bind:open={kickModalOpen} title="Kick Member" size="default">
	{#if memberToKick}
		<div class="space-y-4">
			<div class="bg-red-600/10 border border-red-500/30 text-red-300 rounded-sm p-4 flex items-center gap-3">
				<p class="text-sm">
					Kick <strong>{memberToKick.name}</strong> from the party? This cannot be undone.
				</p>
			</div>
			<div class="flex gap-3 justify-end">
				<Button
					type="button"
					variant="secondary"
					size="sm"
					onclick={() => {
						kickModalOpen = false;
						memberToKick = null;
					}}
				>
					Cancel
				</Button>
				<form
					method="POST"
					action="?/kick"
					use:enhance={() => {
						kickingMemberId = memberToKick?.id || null;
						return async ({ update }) => {
							await update();
							kickingMemberId = null;
							kickModalOpen = false;
							memberToKick = null;
						};
					}}
				>
					<input type="hidden" name="userId" value={memberToKick.id} />
					<Button
						type="submit"
						variant="danger"
						size="sm"
						icon={FluentDismiss20Filled}
						disabled={kickingMemberId === memberToKick.id}
					>
						{kickingMemberId === memberToKick.id ? "Kicking..." : "Kick"}
					</Button>
				</form>
			</div>
		</div>
	{/if}
</Modal>

<!-- Disband Modal -->
<Modal bind:open={disbandModalOpen} title="Disband Party" size="default">
	<div class="space-y-4">
		<div class="bg-red-600/10 border border-red-500/30 text-red-300 rounded-sm p-4">
			<p class="text-sm font-bold mb-1">This is permanent.</p>
			{#if data.isOnlyPartyInState}
				<p class="text-xs text-red-300/80">
					This will abolish {data.party.state.name}, make {data.stateRegionCount} regions independent, and affect {data.statePopulation}
					citizens.
				</p>
			{:else}
				<p class="text-xs text-red-300/80">This will permanently delete {data.party.name}.</p>
			{/if}
		</div>

		<div>
			<label class="field-label" for="confirm-text">
				Type <strong class="text-red-400">{data.party.name}</strong> to confirm
			</label>
			<input
				id="confirm-text"
				name="confirmName"
				form="disband-form"
				type="text"
				autocomplete="off"
				bind:value={disbandConfirmText}
				class="field-control rounded-sm px-3 py-2.5 w-full text-sm"
				placeholder="Party name"
			/>
		</div>

		<div class="flex gap-3 justify-end">
			<Button type="button" variant="secondary" size="sm" onclick={() => (disbandModalOpen = false)}>Cancel</Button>
			<form
				id="disband-form"
				method="POST"
				action="?/disband"
				use:enhance={({ cancel }) => {
					// The button is disabled until the name matches; this is the backstop
					// (returning early without cancel() would still submit the form).
					if (!disbandConfirmed) {
						toast.error("Type the party name exactly to confirm.");
						cancel();
						return;
					}
					disbanding = true;
					return async ({ result, update }) => {
						await update();
						toastResult(result);
						disbanding = false;
					};
				}}
			>
				<Button
					type="submit"
					variant="danger"
					size="sm"
					icon={FluentDelete20Filled}
					disabled={!disbandConfirmed}
					loading={disbanding}
					loadingText="Disbanding..."
				>
					Disband
				</Button>
			</form>
		</div>
	</div>
</Modal>
