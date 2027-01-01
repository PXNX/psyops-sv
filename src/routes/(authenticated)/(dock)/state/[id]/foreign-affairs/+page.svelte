<!-- src/routes/(authenticated)/(dock)/state/[id]/foreign-affairs/+page.svelte -->
<script lang="ts">
	import { vanish } from "#lib/utils/motion.js";
	import { confirmSubmit } from "#lib/ui/confirm-submit.js";
	import { enhance, type SubmitFunction } from "$app/forms";
	import { toastResult } from "#lib/ui/toast.svelte.js";

	const withToast: SubmitFunction =
		() =>
		async ({ result, update }) => {
			await update();
			toastResult(result);
		};
	import FluentGlobe20Filled from "~icons/fluent/globe-20-filled";
	import FluentWarning20Filled from "~icons/fluent/warning-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import FluentBookCompass24Filled from "~icons/fluent/book-compass-24-filled";
	import FluentClock20Filled from "~icons/fluent/clock-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import { formatDate, getDaysRemaining } from "#lib/utils/formatting.js";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import { Button, Badge, SearchSelect } from "#lib/component/ui/index.js";

	let { data } = $props();

	let selectedStateToSanction = $state("");
	let sanctionReason = $state("");
</script>

<PageContainer maxWidth="6xl">
	<!-- Header with State Info -->
	<PageHeader
		title="Ministry of Foreign Affairs"
		subtitle={data.state.name}
		icon={FluentGlobe20Filled}
		backHref="/state/{data.state.id}"
		backLabel={data.state.name}
	/>

	<!-- The desk at a glance: what is waiting on the minister today. -->
	<dl class="grid grid-cols-2 gap-3 sm:grid-cols-4">
		<div class="panel-muted flex items-center gap-2 rounded-sm p-3">
			<FluentClock20Filled class="size-4 shrink-0 text-primary-fg" />
			<div class="min-w-0">
				<dt class="text-[10px] uppercase tracking-wide text-fg-muted">Pending visas</dt>
				<dd class="font-mono text-sm font-bold text-fg">{data.pendingVisaApplications.length}</dd>
			</div>
		</div>
		<div class="panel-muted flex items-center gap-2 rounded-sm p-3">
			<FluentPeople20Filled class="size-4 shrink-0 text-friendly" />
			<div class="min-w-0">
				<dt class="text-[10px] uppercase tracking-wide text-fg-muted">Residence applications</dt>
				<dd class="font-mono text-sm font-bold text-fg">{data.pendingApplications.length}</dd>
			</div>
		</div>
		<div class="panel-muted flex items-center gap-2 rounded-sm p-3">
			<FluentCheckmark20Filled class="size-4 shrink-0 text-positive" />
			<div class="min-w-0">
				<dt class="text-[10px] uppercase tracking-wide text-fg-muted">Active visas</dt>
				<dd class="font-mono text-sm font-bold text-fg">{data.activeVisas.length}</dd>
			</div>
		</div>
		<div class="panel-muted flex items-center gap-2 rounded-sm p-3">
			<FluentWarning20Filled class="size-4 shrink-0 text-red-400" />
			<div class="min-w-0">
				<dt class="text-[10px] uppercase tracking-wide text-fg-muted">Sanctions imposed</dt>
				<dd class="font-mono text-sm font-bold text-fg">{data.sanctionedStates.length}</dd>
			</div>
		</div>
	</dl>

	<div class="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]">
		<!-- Main column: the visa desk -->
		<div class="min-w-0 space-y-6">
			<!-- Visa Policy Settings -->
			<section class="panel rounded-sm p-4 sm:p-5">
				<h2 class="section-title">
					<FluentBookCompass24Filled class="size-5 shrink-0 text-politics" />
					Visa Policy
				</h2>
				<p class="mt-1 text-sm text-fg-muted">
					Enable visa requirements for foreign visitors. Visas are valid for 2 weeks. Users without regional residency
					need this to work.
				</p>

				{#if data.blocVisaOverride && data.blocInfo}
					<div class="mt-4 rounded-sm border border-positive/30 bg-positive-bg/18 p-4">
						<div class="flex items-start gap-3">
							<FluentFlag20Filled class="mt-0.5 size-5 shrink-0 text-positive" />
							<div>
								<p class="font-semibold text-positive-fg">Bloc Visa-Free Override Active</p>
								<p class="mt-1 text-sm text-positive-fg/70">
									<a href="/bloc/{data.blocInfo.id}" class="underline hover:text-positive-hi">{data.blocInfo.name}</a>
									has visa-free travel enabled for member states. Residents of other member states can travel here without
									a visa, regardless of the visa policy below.
								</p>
							</div>
						</div>
					</div>
				{/if}

				<form method="POST" action="?/updateVisaSettings" use:enhance={withToast} class="mt-4 space-y-4">
					<!-- Visa Required Toggle -->
					<label class="flex cursor-pointer items-center gap-4">
						<input
							type="checkbox"
							name="visaRequired"
							value="true"
							checked={data.visaSettings.visaRequired}
							class="toggle tap-target border-line/25 checked:border-primary checked:bg-primary checked:text-primary-content"
						/>
						<span>
							<span class="block text-sm font-medium text-fg-body">Require Visa for Entry</span>
							{#if data.blocVisaOverride}
								<span class="text-xs text-positive">(overridden for bloc members)</span>
							{/if}
						</span>
					</label>

					<!-- Visa Cost -->
					<div>
						<label class="field-label" for="visaCost">Visa Application Cost</label>
						<div class="relative">
							<span class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-fg-muted">$</span>
							<input
								id="visaCost"
								type="number"
								name="visaCost"
								value={data.visaSettings.visaCost}
								min="0"
								max="1000000"
								step="1000"
								class="field-control w-full rounded-sm py-2.5 pr-3 pl-7 font-mono"
								required
							/>
						</div>
					</div>

					<!-- Auto Approve Toggle -->
					<label class="flex cursor-pointer items-center gap-4">
						<input
							type="checkbox"
							name="autoApprove"
							value="true"
							checked={data.visaSettings.autoApprove}
							class="toggle tap-target border-line/25 checked:border-primary checked:bg-primary checked:text-primary-content"
						/>
						<span class="text-sm font-medium text-fg-body">Auto-Approve Visas</span>
					</label>

					<Button type="submit" variant="primary" block icon={FluentCheckmark20Filled}>Save Visa Policy</Button>
				</form>
			</section>

			<!-- Pending Visa Applications -->
			{#if data.pendingVisaApplications.length > 0}
				<section class="panel rounded-sm p-4 sm:p-5">
					<div class="flex flex-wrap items-center gap-2">
						<h2 class="section-title">
							<FluentClock20Filled class="size-5 shrink-0 text-primary-fg" />
							Pending Visa Applications
						</h2>
						<Badge tone="amber">{data.pendingVisaApplications.length}</Badge>
					</div>
					<p class="mt-1 text-xs text-fg-muted">Review each request before the applicant travels.</p>
					<div class="mt-3 space-y-3">
						{#each data.pendingVisaApplications as application (application.id)}
							<div out:vanish class="panel-muted space-y-3 rounded-sm p-4">
								<div>
									<p class="font-semibold text-fg">{application.user?.profile?.name || "Unknown User"}</p>
									<p class="text-xs text-fg-muted">Applied {formatDate(application.appliedAt)}</p>
									{#if application.purpose}
										<p class="mt-2 text-sm text-fg-soft">{application.purpose}</p>
									{/if}
								</div>

								<form
									method="POST"
									action="?/reviewVisaApplication"
									use:enhance={withToast}
									class="flex flex-wrap gap-2"
								>
									<input type="hidden" name="applicationId" value={application.id} />
									<Button
										type="submit"
										name="decision"
										value="approved"
										variant="soft-emerald"
										size="sm"
										grow
										icon={FluentCheckmark20Filled}
									>
										Approve ${Number(data.visaSettings.visaCost).toLocaleString()}
									</Button>
									<Button
										type="submit"
										name="decision"
										value="rejected"
										variant="soft-red"
										size="sm"
										grow
										icon={FluentDismiss20Filled}
									>
										Reject
									</Button>
								</form>
							</div>
						{/each}
					</div>
				</section>
			{/if}

			<!-- Active Visas -->
			{#if data.activeVisas.length > 0}
				<section class="panel rounded-sm p-4 sm:p-5">
					<div class="flex flex-wrap items-center gap-2">
						<h2 class="section-title">
							<FluentPeople20Filled class="size-5 shrink-0 text-positive" />
							Active Visas
						</h2>
						<Badge tone="green">{data.activeVisas.length}</Badge>
					</div>
					<div class="mt-3 max-h-96 space-y-2 overflow-y-auto pr-1">
						{#each data.activeVisas as visa (visa.id)}
							{const daysLeft = $derived(getDaysRemaining(visa.expiresAt))}
							<div out:vanish class="panel-muted flex flex-wrap items-center justify-between gap-3 rounded-sm p-3">
								<div class="min-w-0">
									<p class="truncate text-sm font-medium text-fg">{visa.user?.profile?.name || "Unknown User"}</p>
									<p class="text-xs text-fg-muted">Expires {formatDate(visa.expiresAt)} ({daysLeft}d left)</p>
								</div>
								<form
									method="POST"
									action="?/revokeVisa"
									use:confirmSubmit={{
										title: "Revoke this visa?",
										body: "The holder loses this visa immediately. The fee they paid is not refunded.",
										confirmLabel: "Revoke",
										danger: true
									}}
									use:enhance={withToast}
								>
									<input type="hidden" name="visaId" value={visa.id} />
									<input type="hidden" name="reason" value="Revoked by foreign minister" />
									<Button type="submit" variant="soft-red" size="sm" icon={FluentDismiss20Filled}>Revoke</Button>
								</form>
							</div>
						{/each}
					</div>
				</section>
			{/if}
		</div>

		<!-- Side rail: sanctions and residence -->
		<div class="min-w-0 space-y-6">
			<!-- Sanctions Management -->
			<section class="panel rounded-sm p-4 sm:p-5">
				<h2 class="section-title">
					<FluentWarning20Filled class="size-5 shrink-0 text-red-400" />
					State Sanctions
				</h2>

				<!-- Sanction Form -->
				<form method="POST" action="?/sanctionState" use:enhance={withToast} class="mt-4 space-y-4">
					<div>
						<label class="field-label" for="targetState">Select State to Sanction</label>
						<SearchSelect
							id="targetState"
							name="targetStateId"
							items={data.otherStates}
							showId
							bind:value={selectedStateToSanction}
							placeholder="Choose a state…"
							searchPlaceholder="Search states…"
							empty="No state by that name."
						/>
					</div>

					<div>
						<label class="field-label" for="reason">Sanction Reason</label>
						<textarea
							id="reason"
							name="reason"
							bind:value={sanctionReason}
							rows="3"
							placeholder="Provide a reason for the sanction..."
							class="field-control w-full rounded-sm px-3 py-2.5"
							required></textarea>
					</div>

					<Button
						type="submit"
						variant="danger"
						block
						icon={FluentWarning20Filled}
						disabled={!selectedStateToSanction || !sanctionReason}
					>
						Impose Sanction
					</Button>
				</form>

				<!-- Currently Sanctioned States -->
				{#if data.sanctionedStates.length > 0}
					<div class="my-5 border-t border-line/10"></div>
					<h3 class="text-[10px] tracking-wide text-fg-muted uppercase">Currently Sanctioned</h3>
					<div class="mt-2 space-y-3">
						{#each data.sanctionedStates as sanction (sanction.id)}
							<div out:vanish class="flex items-start gap-3 rounded-sm border border-red-500/30 bg-red-600/10 p-4">
								<div class="min-w-0 flex-1">
									<p class="font-semibold break-words text-red-300">{sanction.targetState?.name}</p>
									<p class="mt-1 text-xs text-fg-muted">Sanctioned {formatDate(sanction.sanctionedAt)}</p>
									<p class="mt-2 text-sm break-words text-fg-soft">{sanction.reason}</p>
								</div>
								<form method="POST" action="?/liftSanction" use:enhance={withToast} class="shrink-0">
									<input type="hidden" name="sanctionId" value={sanction.id} />
									<Button type="submit" variant="ghost" size="sm" icon={FluentCheckmark20Filled}>Lift</Button>
								</form>
							</div>
						{/each}
					</div>
				{/if}
			</section>

			<!-- Pending Residence Applications -->
			{#if data.pendingApplications.length > 0}
				<section class="panel rounded-sm p-4 sm:p-5">
					<div class="flex flex-wrap items-center gap-2">
						<h2 class="section-title">
							<FluentPeople20Filled class="size-5 shrink-0 text-friendly" />
							Pending Residence Applications
						</h2>
						<Badge tone="blue">{data.pendingApplications.length}</Badge>
					</div>
					<p class="mt-1 text-sm text-fg-muted">
						These users have applied for residence permits (citizenship) in your state.
					</p>
					<div class="mt-3 space-y-3">
						{#each data.pendingApplications as application (application.id)}
							<div out:vanish class="panel-muted space-y-3 rounded-sm p-4">
								<div>
									<p class="font-semibold text-fg">{application.user?.profile?.name || "Unknown User"}</p>
									<p class="text-xs text-fg-muted">Applied {formatDate(application.appliedAt)}</p>
								</div>

								<form method="POST" action="?/approveResidence" use:enhance={withToast} class="flex flex-wrap gap-2">
									<input type="hidden" name="applicationId" value={application.id} />
									<Button type="submit" variant="soft-emerald" size="sm" grow icon={FluentCheckmark20Filled}>
										Approve
									</Button>
									<Button
										type="submit"
										formaction="?/rejectResidence"
										variant="soft-red"
										size="sm"
										grow
										icon={FluentDismiss20Filled}
									>
										Reject
									</Button>
								</form>
							</div>
						{/each}
					</div>
				</section>
			{/if}
		</div>
	</div>
</PageContainer>
