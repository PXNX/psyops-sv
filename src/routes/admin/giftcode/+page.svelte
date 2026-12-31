<!-- src/routes/(authenticated)/admin/giftcode/+page.svelte -->
<script lang="ts">
	import { goodLabel } from "#lib/config/index.js";
	import { confirmSubmit } from "#lib/ui/confirm-submit.js";
	import FluentGift20Filled from "~icons/fluent/gift-20-filled";
	import FluentAdd20Filled from "~icons/fluent/add-20-filled";
	import FluentDelete20Filled from "~icons/fluent/delete-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import FluentEye20Filled from "~icons/fluent/eye-20-filled";
	import FluentEyeOff20Filled from "~icons/fluent/eye-off-20-filled";
	import FluentClock20Filled from "~icons/fluent/clock-20-filled";
	import ResourceIcon from "#lib/component/ResourceIcon.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { Button, IconButton, Badge, DatePicker } from "#lib/component/ui/index.js";
	import { enhance } from "$app/forms";
	import { formatDateTime } from "#lib/utils/formatting.js";

	let { data, form } = $props();

	const activeCodes = $derived(data.giftCodes?.filter((c) => c.isActive).length ?? 0);
	const totalRedemptions = $derived(data.giftCodes?.reduce((sum, c) => sum + c.currentRedemptions, 0) ?? 0);

	let showCreateModal = $state(false);
	let newCode = $state({
		code: "",
		description: "",
		currencyAmount: 0,
		premiumDays: 0,
		maxRedemptions: "",
		resources: [] as Array<{ type: string; quantity: number }>
	});

	// Expiration is split into a themed calendar and a time input; the server
	// action parses the combined `YYYY-MM-DDTHH:mm` value with `new Date()`.
	let expiresDate = $state("");
	let expiresTime = $state("");
	const expiresAtValue = $derived(expiresDate ? `${expiresDate}T${expiresTime || "00:00"}` : "");

	let newResource = $state({ type: "iron", quantity: 0 });
	let submitting = $state(false);
	let createPanel = $state<HTMLElement | null>(null);

	function handleKeydown(e: KeyboardEvent) {
		if (showCreateModal && e.key === "Escape" && !submitting) resetForm();
	}

	// While the create dialog is open: focus moves into it, and back to the
	// opener when it closes.
	$effect(() => {
		if (!showCreateModal) return;
		const opener = document.activeElement as HTMLElement | null;
		queueMicrotask(() => createPanel?.focus({ preventScroll: true }));
		return () => opener?.focus?.({ preventScroll: true });
	});

	const resourceTypes = [
		"iron",
		"copper",
		"steel",
		"gunpowder",
		"wood",
		"coal",
		"rifles",
		"ammunition",
		"artillery",
		"vehicles",
		"explosives"
	];

	const resourceIcons: Record<string, string> = {
		iron: "⛏️",
		copper: "🔶",
		steel: "🔩",
		gunpowder: "💥",
		wood: "🪵",
		coal: "⚫",
		rifles: "🔫",
		ammunition: "🔫",
		artillery: "💣",
		vehicles: "🚗",
		explosives: "💥"
	};

	function addResource() {
		if (newResource.quantity > 0) {
			newCode.resources = [...newCode.resources, { type: newResource.type, quantity: newResource.quantity }];
			newResource = { type: "iron", quantity: 0 };
		}
	}

	function removeResource(index: number) {
		newCode.resources = newCode.resources.filter((_, i) => i !== index);
	}

	function resetForm() {
		newCode = {
			code: "",
			description: "",
			currencyAmount: 0,
			premiumDays: 0,
			maxRedemptions: "",
			resources: []
		};
		expiresDate = "";
		expiresTime = "";
		showCreateModal = false;
	}

	function formatDate(date: Date | string | null) {
		if (!date) return "Never";
		return formatDateTime(date);
	}

	function formatNumber(num: number) {
		return new Intl.NumberFormat().format(num);
	}

	function generateRandomCode() {
		const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
		let code = "";
		for (let i = 0; i < 12; i++) {
			if (i > 0 && i % 4 === 0) code += "-";
			code += chars.charAt(Math.floor(Math.random() * chars.length));
		}
		newCode.code = code;
	}

	$effect(() => {
		if (form?.success) {
			resetForm();
		}
	});
</script>

<PageContainer maxWidth="6xl">
	<PageHeader title="Gift codes" subtitle="Create and manage promotional gift codes." icon={FluentGift20Filled}>
		{#snippet actions()}
			<Button type="button" variant="primary" icon={FluentAdd20Filled} onclick={() => (showCreateModal = true)}>
				Create code
			</Button>
		{/snippet}
	</PageHeader>

	{#if form?.success}
		<div
			class="flex items-start gap-3 rounded-sm border border-positive/30 bg-positive-bg/18 p-4 text-positive-fg"
			role="status"
		>
			<FluentCheckmark20Filled class="mt-0.5 size-5 shrink-0" />
			<p class="min-w-0 font-medium break-words">{form.message || "Operation successful"}</p>
		</div>
	{/if}

	{#if form?.error && !showCreateModal}
		<div class="flex items-start gap-3 rounded-sm border border-red-500/30 bg-red-600/10 p-4 text-red-300" role="alert">
			<FluentDismiss20Filled class="mt-0.5 size-5 shrink-0" />
			<p class="min-w-0 font-medium break-words">{form.error}</p>
		</div>
	{/if}

	{#if data.giftCodes && data.giftCodes.length > 0}
		<p class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-muted">
			<span><span class="data font-semibold text-fg">{data.giftCodes.length}</span> codes</span>
			<span aria-hidden="true">·</span>
			<span><span class="data font-semibold text-fg">{activeCodes}</span> active</span>
			<span aria-hidden="true">·</span>
			<span><span class="data font-semibold text-fg">{totalRedemptions}</span> redemptions</span>
		</p>

		<div class="panel overflow-hidden rounded-sm">
			<div class="overflow-x-auto">
				<table class="table w-full min-w-[52rem]">
					<thead class="bg-surface-4/70">
						<tr class="text-left text-fg-soft">
							<th class="font-semibold">Code</th>
							<th class="font-semibold">Description</th>
							<th class="font-semibold">Rewards</th>
							<th class="font-semibold">Usage</th>
							<th class="font-semibold">Expires</th>
							<th class="font-semibold">Status</th>
							<th class="font-semibold">Actions</th>
						</tr>
					</thead>
					<tbody>
						{#each data.giftCodes as code (code.id)}
							<tr class="transition-colors hover:bg-surface-9/40">
								<td>
									<code class="font-mono text-xs font-semibold break-all text-politics-fg sm:text-sm">{code.code}</code>
								</td>
								<td>
									<p class="max-w-[16rem] text-sm text-fg-soft break-words">
										{code.description || "—"}
									</p>
								</td>
								<td>
									<div class="flex flex-wrap gap-1.5">
										{#if code.currencyAmount > 0}
											<Badge tone="amber">💰 {formatNumber(code.currencyAmount)}</Badge>
										{/if}
										{#if code.premiumDays > 0}
											<Badge tone="amber">⭐ {formatNumber(code.premiumDays)}d premium</Badge>
										{/if}
										{#each code.resources as resource}
											<Badge tone="blue">
												<ResourceIcon name={resource.resourceType} class="size-3.5" />
												{formatNumber(resource.quantity)}
											</Badge>
										{/each}
										{#if code.currencyAmount === 0 && code.premiumDays === 0 && code.resources.length === 0}
											<span class="text-xs text-fg-muted">No rewards</span>
										{/if}
									</div>
								</td>
								<td>
									<div class="data text-sm">
										<span class="font-medium text-fg">{code.currentRedemptions}</span>
										<span class="text-fg-muted">
											/ {code.maxRedemptions ? code.maxRedemptions : "∞"}
										</span>
									</div>
								</td>
								<td>
									<div class="text-xs whitespace-nowrap text-fg-soft sm:text-sm">
										{formatDate(code.expiresAt)}
									</div>
								</td>
								<td>
									<form method="POST" action="?/toggle" use:enhance>
										<input type="hidden" name="codeId" value={code.id} />
										<Button
											type="submit"
											size="xs"
											variant={code.isActive ? "soft-emerald" : "subtle"}
											icon={code.isActive ? FluentEye20Filled : FluentEyeOff20Filled}
										>
											{code.isActive ? "Active" : "Inactive"}
										</Button>
									</form>
								</td>
								<td>
									<form
										method="POST"
										action="?/delete"
										use:confirmSubmit={{
											title: `Delete gift code "${code.code}"?`,
											confirmLabel: "Delete",
											danger: true
										}}
										use:enhance
									>
										<input type="hidden" name="codeId" value={code.id} />
										<IconButton
											type="submit"
											icon={FluentDelete20Filled}
											label={`Delete gift code ${code.code}`}
											variant="soft-red"
											size="sm"
											shape="square"
										/>
									</form>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</div>
	{:else}
		<EmptyState
			icon={FluentGift20Filled}
			title="No gift codes yet"
			subtitle="Create a code to reward players with currency, premium days or resources."
		>
			{#snippet actions()}
				<Button type="button" variant="primary" icon={FluentAdd20Filled} onclick={() => (showCreateModal = true)}>
					Create code
				</Button>
			{/snippet}
		</EmptyState>
	{/if}
</PageContainer>

<!-- Create Modal -->
<svelte:window onkeydown={handleKeydown} />
{#if showCreateModal}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-surface-0/80 p-4 backdrop-blur-sm"
		role="presentation"
		onclick={(e) => {
			if (e.target === e.currentTarget && !submitting) resetForm();
		}}
	>
		<div
			bind:this={createPanel}
			tabindex="-1"
			role="dialog"
			aria-modal="true"
			aria-labelledby="create-gift-code-title"
			class="panel max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-sm bg-surface-6 outline-none"
		>
			<form
				method="POST"
				action="?/create"
				use:enhance={() => {
					submitting = true;
					return async ({ update }) => {
						await update();
						submitting = false;
					};
				}}
				class="space-y-5 p-4 sm:p-6"
			>
				<div class="flex items-center justify-between gap-3 border-b border-line/10 pb-4">
					<div class="flex min-w-0 items-center gap-3">
						<div class="shrink-0 rounded-sm border border-politics/30 bg-politics-bg/15 p-2">
							<FluentGift20Filled class="size-6 text-politics" />
						</div>
						<h2 id="create-gift-code-title" class="text-xl font-bold text-fg sm:text-2xl">Create gift code</h2>
					</div>
					<IconButton
						type="button"
						icon={FluentDismiss20Filled}
						label="Close"
						size="sm"
						onclick={resetForm}
						disabled={submitting}
					/>
				</div>

				{#if form?.error}
					<div
						class="flex items-start gap-3 rounded-sm border border-red-500/30 bg-red-600/10 p-3 text-red-300"
						role="alert"
					>
						<FluentDismiss20Filled class="mt-0.5 size-5 shrink-0" />
						<p class="min-w-0 text-sm font-medium break-words">{form.error}</p>
					</div>
				{/if}

				<div class="space-y-2">
					<label for="code" class="field-label">
						Code <span class="text-red-400">*</span>
					</label>
					<div class="flex gap-2">
						<input
							type="text"
							id="code"
							name="code"
							bind:value={newCode.code}
							placeholder="e.g., WELCOME2025"
							required
							disabled={submitting}
							class="field-control min-w-0 flex-1 rounded-sm px-3 py-2.5 font-mono uppercase"
						/>
						<Button
							type="button"
							variant="secondary"
							class="shrink-0"
							onclick={generateRandomCode}
							disabled={submitting}
						>
							Generate
						</Button>
					</div>
					<p class="field-hint">Codes are case-insensitive and must be unique</p>
				</div>

				<div class="space-y-2">
					<label for="description" class="field-label">Description</label>
					<textarea
						id="description"
						name="description"
						bind:value={newCode.description}
						placeholder="What is this code for?"
						rows="2"
						disabled={submitting}
						class="field-control w-full rounded-sm px-3 py-2.5"></textarea>
				</div>

				<div class="space-y-2">
					<label for="currencyAmount" class="field-label">Currency reward</label>
					<input
						type="number"
						id="currencyAmount"
						name="currencyAmount"
						bind:value={newCode.currencyAmount}
						min="0"
						step="100"
						disabled={submitting}
						class="field-control w-full rounded-sm px-3 py-2.5"
					/>
				</div>

				<div class="space-y-2">
					<label for="premiumDays" class="field-label">⭐ Premium reward (days)</label>
					<input
						type="number"
						id="premiumDays"
						name="premiumDays"
						bind:value={newCode.premiumDays}
						min="0"
						step="1"
						disabled={submitting}
						class="field-control w-full rounded-sm px-3 py-2.5"
					/>
					<p class="field-hint">Number of premium days granted on redemption (0 = none)</p>
				</div>

				<div class="space-y-3">
					<p class="field-label">Resource rewards</p>

					<div class="grid grid-cols-[minmax(0,1fr)_5rem_auto] gap-2">
						<label for="resourceType" class="sr-only">Resource type</label>
						<select
							id="resourceType"
							bind:value={newResource.type}
							disabled={submitting}
							class="field-control min-w-0 rounded-sm px-3 py-2.5"
						>
							{#each resourceTypes as type}
								<option value={type}>
									{resourceIcons[type] || "📦"}
									{goodLabel(type)}
								</option>
							{/each}
						</select>
						<label for="resourceQuantity" class="sr-only">Quantity</label>
						<input
							id="resourceQuantity"
							type="number"
							bind:value={newResource.quantity}
							min="1"
							placeholder="Qty"
							disabled={submitting}
							class="field-control w-full rounded-sm px-3 py-2.5"
						/>
						<IconButton
							type="button"
							icon={FluentAdd20Filled}
							label="Add resource"
							variant="soft-purple"
							shape="square"
							onclick={addResource}
							disabled={submitting || newResource.quantity <= 0}
						/>
					</div>

					{#if newCode.resources.length > 0}
						<div class="mt-2 flex flex-wrap gap-2">
							{#each newCode.resources as resource, index}
								<div
									class="flex min-w-0 items-center gap-2 rounded-sm border border-friendly/30 bg-friendly-bg/18 px-3 py-1.5"
								>
									<span class="flex min-w-0 items-center gap-1 text-sm font-medium text-friendly-fg break-words">
										<ResourceIcon name={resource.type} class="size-3.5 shrink-0" />
										{formatNumber(resource.quantity)}
										{resource.type}
									</span>
									<IconButton
										type="button"
										icon={FluentDismiss20Filled}
										label="Remove resource"
										size="xs"
										onclick={() => removeResource(index)}
										disabled={submitting}
									/>
								</div>
							{/each}
						</div>
					{/if}

					<input type="hidden" name="resources" value={JSON.stringify(newCode.resources)} />
				</div>

				<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<div class="space-y-2">
						<label for="maxRedemptions" class="field-label">Max redemptions</label>
						<input
							type="number"
							id="maxRedemptions"
							name="maxRedemptions"
							bind:value={newCode.maxRedemptions}
							min="1"
							placeholder="Unlimited"
							disabled={submitting}
							class="field-control w-full rounded-sm px-3 py-2.5"
						/>
						<p class="field-hint">Leave empty for unlimited</p>
					</div>

					<div class="space-y-2">
						<span class="field-label">Expires at</span>
						<div class="flex gap-2">
							<DatePicker
								id="expiresAtDate"
								bind:value={expiresDate}
								placeholder="No expiration"
								disabled={submitting}
								class="min-w-0 flex-1"
							/>
							<div class="w-32 shrink-0">
								<label for="expiresAtTime" class="sr-only">Expiration time</label>
								<input
									id="expiresAtTime"
									type="time"
									bind:value={expiresTime}
									disabled={submitting || !expiresDate}
									class="field-control w-full rounded-sm px-3 py-2.5"
								/>
							</div>
						</div>
						<input type="hidden" name="expiresAt" value={expiresAtValue} />
						<p class="field-hint">Leave empty for no expiration</p>
					</div>
				</div>

				<div class="flex flex-col gap-3 border-t border-line/10 pt-4 sm:flex-row">
					<Button type="button" variant="secondary" class="w-full sm:flex-1" onclick={resetForm} disabled={submitting}>
						Cancel
					</Button>
					<Button
						type="submit"
						variant="primary"
						class="w-full sm:flex-1"
						icon={FluentCheckmark20Filled}
						loading={submitting}
						loadingText="Creating..."
						disabled={submitting || !newCode.code}
					>
						Create gift code
					</Button>
				</div>
			</form>
		</div>
	</div>
{/if}
