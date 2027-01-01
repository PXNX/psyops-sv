<!-- Moderation: review reported messages, remove content and close cases. -->
<script lang="ts">
	import { vanish } from "#lib/utils/motion.js";
	import { enhance } from "$app/forms";
	import { confirmSubmit } from "#lib/ui/confirm-submit.js";
	import { REPORT_ACTION_LABELS, humanize } from "#lib/utils/moderation.js";
	import FluentSearch20Filled from "~icons/fluent/search-20-filled";
	import FluentInfo20Filled from "~icons/fluent/info-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentWarning20Filled from "~icons/fluent/warning-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import FluentDelete20Filled from "~icons/fluent/delete-20-filled";
	import UserLink from "#lib/component/UserLink.svelte";
	import FluentImageOff20Filled from "~icons/fluent/image-off-20-filled";
	import FluentEarth20Filled from "~icons/fluent/earth-20-filled";
	import FluentBuildingGovernment20Filled from "~icons/fluent/building-government-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import { formatDateTime } from "#lib/utils/formatting.js";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { Button, Badge } from "#lib/component/ui/index.js";

	const { data, form } = $props();

	let selectedReport = $state<any>(null);
	let dismissNote = $state("");
	let filterStatus = $state<string>("all");
	let filterReason = $state<string>("all");
	let search = $state("");
	let deletionReason = $state<string>("other");
	let deletionNote = $state("");
	let issueWarning = $state(true);

	const violationReasons = [
		{ value: "insult", label: "Insults / Harassment" },
		{ value: "spam", label: "Spam" },
		{ value: "pornography", label: "Pornographic Content" },
		{ value: "hate_speech", label: "Hate Speech / Illegal Symbols" },
		{ value: "graphic_violence", label: "Graphic Violence" },
		{ value: "privacy_violation", label: "Privacy Violation" },
		{ value: "other", label: "Other" }
	];

	function getMessageTypeIcon(type: string) {
		switch (type) {
			case "global":
				return FluentEarth20Filled;
			case "state":
				return FluentBuildingGovernment20Filled;
			case "party":
				return FluentPeople20Filled;
			default:
				return FluentEarth20Filled;
		}
	}

	const filteredReports = $derived(() => {
		const term = search.trim().toLowerCase();
		return data.reports.filter((report) => {
			if (filterStatus !== "all" && report.status !== filterStatus) return false;
			if (filterReason !== "all" && report.violationType !== filterReason) return false;
			if (!term) return true;
			return [report.messageSenderName, report.reporterName, report.messageContent, report.reason, report.violationType]
				.filter(Boolean)
				.join(" ")
				.toLowerCase()
				.includes(term);
		});
	});

	$effect(() => {
		if (form?.success) {
			selectedReport = null;
			deletionNote = "";
			dismissNote = "";
		}
	});

	let detailPanel = $state<HTMLDivElement | null>(null);

	$effect(() => {
		if (!selectedReport) return;
		if (typeof window === "undefined" || !window.matchMedia("(max-width: 1023px)").matches) return;
		const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		detailPanel?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
	});
</script>

<main id="main-content" class="w-full">
	<PageContainer maxWidth="6xl">
		<PageHeader title="Moderation panel" subtitle="Review and manage reported messages." icon={FluentShield20Filled}>
			{#snippet actions()}
				<Button href="/" variant="ghost">Dashboard</Button>
				{#if data.account?.role === "admin"}
					<Button href="/admin" variant="ghost">Admin panel</Button>
				{/if}
				{#if data.account?.role === "admin" || data.account?.role === "moderator"}
					<Button href="/moderators" variant="ghost">Moderator area</Button>
				{/if}
				<Button href="/chat" variant="secondary">Back to chat</Button>
			{/snippet}
		</PageHeader>

		<div class="flex flex-wrap gap-2" role="group" aria-label="Filter reports by status">
			<Button
				size="sm"
				variant={filterStatus === "all" ? "soft-amber" : "subtle"}
				onclick={() => (filterStatus = "all")}
			>
				All reports ({data.stats.pending + data.stats.resolved + data.stats.dismissed})
			</Button>
			<Button
				size="sm"
				variant={filterStatus === "pending" ? "soft-amber" : "subtle"}
				onclick={() => (filterStatus = "pending")}
			>
				Pending ({data.stats.pending})
			</Button>
			<Button
				size="sm"
				variant={filterStatus === "resolved" ? "soft-amber" : "subtle"}
				onclick={() => (filterStatus = "resolved")}
			>
				Resolved ({data.stats.resolved})
			</Button>
			<Button
				size="sm"
				variant={filterStatus === "dismissed" ? "soft-amber" : "subtle"}
				onclick={() => (filterStatus = "dismissed")}
			>
				Dismissed ({data.stats.dismissed})
			</Button>
		</div>

		<div class="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
			<select
				bind:value={filterReason}
				aria-label="Filter by violation type"
				class="field-control w-full min-w-0 rounded-sm px-3 py-2 text-sm sm:w-64"
			>
				<option value="all">All violation types</option>
				{#each violationReasons as reason}
					<option value={reason.value}>{reason.label}</option>
				{/each}
			</select>
			<div class="relative w-full min-w-0 sm:w-72">
				<FluentSearch20Filled class="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted" />
				<input
					type="search"
					bind:value={search}
					aria-label="Search reports"
					placeholder="Search reports, users, messages…"
					class="field-control w-full rounded-sm py-2 pr-3 pl-9 text-sm"
				/>
			</div>
		</div>

		{#if form?.error}
			<div
				class="flex items-start gap-3 rounded-sm border border-red-500/30 bg-red-600/10 p-4 text-red-300"
				role="alert"
			>
				<FluentWarning20Filled class="mt-0.5 size-5 shrink-0" />
				<p class="min-w-0 break-words">{form.error}</p>
			</div>
		{/if}

		{#if form?.success}
			<div
				class="flex items-start gap-3 rounded-sm border border-positive/30 bg-positive-bg/18 p-4 text-positive-fg"
				role="status"
			>
				<FluentCheckmark20Filled class="mt-0.5 size-5 shrink-0" />
				<p class="min-w-0 break-words">{form.message || "Report updated."}</p>
			</div>
		{/if}

		<div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
			<div class="min-w-0 space-y-3">
				<h2 class="section-title mb-3">Reports ({filteredReports().length})</h2>

				{#if filteredReports().length === 0}
					<EmptyState icon={FluentCheckmark20Filled} title="No reports to show" />
				{:else}
					{#each filteredReports() as report (report.reportId)}
						{const MessageIcon = $derived(getMessageTypeIcon(report.messageType))}
						<button
							type="button"
							out:vanish
							onclick={() => (selectedReport = report)}
							class="panel-interactive w-full min-w-0 rounded-sm p-4 text-left {selectedReport?.reportId ===
							report.reportId
								? 'border-primary/55 ring-1 ring-primary/40'
								: ''}"
						>
							<span class="flex items-start gap-3">
								{#if report.messageSenderLogo}
									<img
										loading="lazy"
										decoding="async"
										src={report.messageSenderLogo}
										alt={report.messageSenderName}
										class="size-10 shrink-0 rounded-full"
									/>
								{:else}
									<span class="grid size-10 shrink-0 place-items-center rounded-full bg-surface-4">
										<FluentImageOff20Filled class="size-5 text-fg-muted" />
									</span>
								{/if}

								<span class="min-w-0 flex-1">
									<span class="mb-1 flex flex-wrap items-center gap-2">
										<MessageIcon class="size-4 shrink-0 text-fg-muted" />
										<span class="min-w-0 text-sm font-semibold text-fg break-words">{report.messageSenderName}</span>
										<Badge
											tone={report.status === "pending"
												? "amber"
												: report.status === "resolved"
													? "green"
													: report.status === "dismissed"
														? "neutral"
														: "blue"}
											class="shrink-0 capitalize"
										>
											{report.status}
										</Badge>
									</span>
									<span class="mb-2 line-clamp-2 block text-sm text-fg-soft break-words">{report.messageContent}</span>
									<span class="block text-xs text-fg-muted break-words">
										Reported by {report.reporterName} • {formatDateTime(report.reportedAt)}
									</span>
								</span>
							</span>
						</button>
					{/each}
				{/if}
			</div>

			<div
				bind:this={detailPanel}
				class="min-w-0 self-start lg:sticky lg:top-6 {selectedReport ? 'order-first lg:order-none' : ''}"
			>
				{#if selectedReport}
					<div class="panel rounded-sm p-5">
						<h2 class="section-title mb-4">Report details</h2>

						<div class="panel-muted mb-6 rounded-sm p-4">
							<UserLink
								id={selectedReport.messageSenderId}
								name={selectedReport.messageSenderName}
								avatar={selectedReport.messageSenderLogo}
								subtitle="{selectedReport.messageType} chat"
								size="md"
								class="mb-3 max-w-full"
							/>
							<p class="text-fg-soft whitespace-pre-wrap break-words">{selectedReport.messageContent}</p>
						</div>

						<div class="mb-6">
							<h3 class="mb-2 text-[10px] tracking-wide text-fg-muted uppercase">Report reason</h3>
							<p class="panel-muted rounded-sm p-3 text-fg-soft break-words">{selectedReport.reason}</p>
							<p class="mt-2 text-xs text-fg-muted break-words">
								Reported by <UserLink
									id={selectedReport.reporterId}
									name={selectedReport.reporterName}
									size="xs"
									plain
								/>
							</p>
						</div>

						<!-- What happened after review -->
						{#if selectedReport.status !== "pending"}
							<div class="mb-6 space-y-2 rounded-sm border border-positive/25 bg-positive-bg/12 p-4">
								<div class="flex items-center gap-2">
									<FluentInfo20Filled class="size-4 shrink-0 text-positive" />
									<h3 class="text-[10px] tracking-wide text-fg-muted uppercase">Review outcome</h3>
								</div>
								{#if selectedReport.actionTaken}
									<p class="text-sm text-fg-soft break-words">
										Action: <span class="font-semibold">
											{REPORT_ACTION_LABELS[selectedReport.actionTaken] ?? humanize(selectedReport.actionTaken)}
										</span>
									</p>
								{/if}
								{#if selectedReport.reviewNote}
									<p class="text-sm whitespace-pre-wrap text-fg-soft break-words">
										Note: {selectedReport.reviewNote}
									</p>
								{/if}
								{#if selectedReport.reviewedBy}
									<p class="text-xs text-fg-muted break-words">
										Reviewed by {selectedReport.reviewerName ?? "a moderator"}
										{#if selectedReport.reviewedAt}
											· {formatDateTime(selectedReport.reviewedAt)}{/if}
									</p>
								{/if}
							</div>
						{/if}

						<!-- Actions -->
						{#if selectedReport.status === "pending"}
							<div class="space-y-4">
								<div>
									<label for="deletionReason" class="field-label">Violation reason</label>
									<select
										id="deletionReason"
										bind:value={deletionReason}
										class="field-control rounded-sm px-3 py-2.5 w-full"
									>
										{#each violationReasons as reason}
											<option value={reason.value}>{reason.label}</option>
										{/each}
									</select>
								</div>

								<div>
									<label for="deletionNote" class="field-label">Note (visible to user)</label>
									<textarea
										id="deletionNote"
										bind:value={deletionNote}
										placeholder="Explain why this message was deleted..."
										rows="3"
										class="field-control rounded-sm px-3 py-2.5 w-full"></textarea>
								</div>

								<label class="flex cursor-pointer items-start gap-3">
									<input
										type="checkbox"
										bind:checked={issueWarning}
										class="checkbox checkbox-warning mt-0.5 shrink-0"
									/>
									<span class="min-w-0 text-sm text-fg-body break-words">
										Issue warning to user (3 warnings = auto-restriction)
									</span>
								</label>

								<form
									method="POST"
									action="?/deleteMessage"
									use:confirmSubmit={{ title: "Remove this message?", confirmLabel: "Remove & resolve", danger: true }}
									use:enhance
								>
									<input type="hidden" name="reportId" value={selectedReport.reportId} />
									<input type="hidden" name="messageId" value={selectedReport.messageId} />
									<input type="hidden" name="reason" value={deletionReason} />
									<input type="hidden" name="note" value={deletionNote} />
									<input type="hidden" name="issueWarning" value={issueWarning.toString()} />
									<Button type="submit" variant="danger" block icon={FluentDelete20Filled}>
										Delete message{issueWarning ? " & issue warning" : ""}
									</Button>
								</form>

								<div class="flex items-center gap-3 text-xs text-fg-muted uppercase tracking-wide">
									<span class="flex-1 border-t border-line/15"></span>
									OR
									<span class="flex-1 border-t border-line/15"></span>
								</div>

								<div>
									<label for="dismissNote" class="field-label">Note (optional)</label>
									<textarea
										id="dismissNote"
										bind:value={dismissNote}
										placeholder="Optional: Add a note explaining why this report is being dismissed..."
										rows="3"
										class="field-control rounded-sm px-3 py-2.5 w-full mb-2"></textarea>
									<form
										method="POST"
										action="?/dismissReport"
										use:confirmSubmit={{
											title: "Dismiss this report?",
											confirmLabel: "Dismiss",
											body: "The reporter will be notified of the outcome."
										}}
										use:enhance
									>
										<input type="hidden" name="reportId" value={selectedReport.reportId} />
										<input type="hidden" name="reviewNote" value={dismissNote} />
										<Button type="submit" variant="secondary" block icon={FluentDismiss20Filled}>Dismiss report</Button>
									</form>
								</div>
							</div>
						{:else}
							<div class="panel-muted rounded-sm p-4 text-center">
								<p class="text-fg-muted capitalize">This report has been {selectedReport.status}</p>
							</div>
						{/if}
					</div>
				{:else}
					<EmptyState icon={FluentShield20Filled} title="Select a report to review" />
				{/if}
			</div>
		</div>
	</PageContainer>
</main>
