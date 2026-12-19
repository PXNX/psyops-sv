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
	import { Button, IconButton, Badge, DatePicker, badgeClass } from "#lib/component/ui/index.js";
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
	<!-- Header -->
	<PageHeader
		title="Gift Code Management"
		subtitle="Create and manage promotional gift codes"
		icon={FluentGift20Filled}
		backHref="/admin"
		backLabel="Admin Panel"
	>
		{#snippet actions()}
			<Button type="button" variant="primary" icon={FluentAdd20Filled} onclick={() => (showCreateModal = true)}>
				Create Code
			</Button>
		{/snippet}
	</PageHeader>

	<!-- Success/Error Messages -->
	{#if form?.success}
		<div class="bg-positive-bg/18 border border-positive/30 text-positive-fg rounded-sm p-4 flex items-center gap-3">
			<FluentCheckmark20Filled class="size-5 shrink-0" />
			<p class="font-medium">{form.message || "Operation successful"}</p>
		</div>
	{/if}

	{#if form?.error && !showCreateModal}
		<div class="bg-red-600/10 border border-red-500/30 text-red-300 rounded-sm p-4 flex items-center gap-3">
			<FluentDismiss20Filled class="size-5 shrink-0" />
			<p class="font-medium">{form.error}</p>
		</div>
	{/if}

	<!-- Stats: one line; the table below already carries status and redemptions per code -->
	{#if data.giftCodes && data.giftCodes.length > 0}
		<p class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-fg-muted">
			<span><span class="font-semibold text-fg">{data.giftCodes.length}</span> codes</span>
			<span aria-hidden="true">·</span>
			<span><span class="font-semibold text-fg">{activeCodes}</span> active</span>
			<span aria-hidden="true">·</span>
			<span><span class="font-semibold text-fg">{totalRedemptions}</span> redemptions</span>
		</p>
	{/if}

	<!-- Gift Codes Table -->
	<div class="panel rounded-sm overflow-hidden">
		<div class="overflow-x-auto">
			<table class="table w-full">
				<thead class="bg-surface-4/70">
					<tr class="text-fg-soft">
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
					{#each data.giftCodes as code}
						<tr class="hover:bg-surface-9/40 transition-colors">
							<td>
								<code class="text-politics-fg font-mono font-semibold text-xs sm:text-sm">{code.code}</code>
							</td>
							<td>
								<p class="text-sm text-fg-soft max-w-xs truncate" title={code.description || undefined}>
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
										<span class="text-fg-muted text-xs">No rewards</span>
									{/if}
								</div>
							</td>
							<td>
								<div class="text-sm">
									<span class="text-fg font-medium">{code.currentRedemptions}</span>
									<span class="text-fg-muted">
										/ {code.maxRedemptions ? code.maxRedemptions : "∞"}
									</span>
								</div>
							</td>
							<td>
								<div class="text-xs sm:text-sm text-fg-soft whitespace-nowrap">
									{formatDate(code.expiresAt)}
								</div>
							</td>
							<td>
								<form method="POST" action="?/toggle" use:enhance>
									<input type="hidden" name="codeId" value={code.id} />
									<button
										type="submit"
										class="{badgeClass({
											tone: code.isActive ? 'green' : 'neutral'
										})} gap-1.5 transition-colors cursor-pointer hover:opacity-80"
									>
										{#if code.isActive}
											<FluentEye20Filled class="size-3" />
											Active
										{:else}
											<FluentEyeOff20Filled class="size-3" />
											Inactive
										{/if}
									</button>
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
										label="Delete gift code"
										variant="soft-red"
										size="sm"
										shape="square"
									/>
								</form>
							</td>
						</tr>
					{:else}
						<tr>
							<td colspan="7" class="text-center py-8 text-fg-muted">
								No gift codes created yet. Click "Create Code" to get started.
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</div>
</PageContainer>

<!-- Create Modal -->
<svelte:window onkeydown={handleKeydown} />
{#if showCreateModal}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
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
			class="panel bg-surface-6 rounded-sm max-w-2xl w-full max-h-[90vh] overflow-y-auto outline-none"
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
				class="p-6 space-y-5"
			>
				<!-- Header -->
				<div class="flex items-center justify-between border-b border-line/10 pb-4">
					<div class="flex items-center gap-3">
						<div class="bg-politics-bg/15 border border-politics/30 p-2 rounded-sm shrink-0">
							<FluentGift20Filled class="size-6 text-politics" />
						</div>
						<h2 id="create-gift-code-title" class="text-xl sm:text-2xl font-bold text-fg">Create Gift Code</h2>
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
					<div class="bg-red-600/10 border border-red-500/30 text-red-300 rounded-sm p-3 flex items-center gap-3">
						<FluentDismiss20Filled class="size-5 shrink-0" />
						<p class="text-sm font-medium">{form.error}</p>
					</div>
				{/if}

				<!-- Code -->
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
							class="field-control rounded-sm px-3 py-2.5 flex-1 min-w-0 font-mono uppercase"
						/>
						<Button type="button" variant="secondary" onclick={generateRandomCode} disabled={submitting}>
							Generate
						</Button>
					</div>
					<p class="field-hint">Codes are case-insensitive and must be unique</p>
				</div>

				<!-- Description -->
				<div class="space-y-2">
					<label for="description" class="field-label"> Description </label>
					<textarea
						id="description"
						name="description"
						bind:value={newCode.description}
						placeholder="What is this code for?"
						rows="2"
						disabled={submitting}
						class="field-control rounded-sm px-3 py-2.5 w-full"></textarea>
				</div>

				<!-- Currency Amount -->
				<div class="space-y-2">
					<label for="currencyAmount" class="field-label"> Currency Reward </label>
					<input
						type="number"
						id="currencyAmount"
						name="currencyAmount"
						bind:value={newCode.currencyAmount}
						min="0"
						step="100"
						disabled={submitting}
						class="field-control rounded-sm px-3 py-2.5 w-full"
					/>
				</div>

				<!-- Premium Days -->
				<div class="space-y-2">
					<label for="premiumDays" class="field-label"> ⭐ Premium Reward (days) </label>
					<input
						type="number"
						id="premiumDays"
						name="premiumDays"
						bind:value={newCode.premiumDays}
						min="0"
						step="1"
						disabled={submitting}
						class="field-control rounded-sm px-3 py-2.5 w-full"
					/>
					<p class="field-hint">Number of premium days granted on redemption (0 = none)</p>
				</div>

				<!-- Resources -->
				<div class="space-y-3">
					<p class="field-label">Resource Rewards</p>

					<div class="flex gap-2">
						<label for="resourceType" class="sr-only">Resource type</label>
						<select
							id="resourceType"
							bind:value={newResource.type}
							disabled={submitting}
							class="field-control rounded-sm px-3 py-2.5 flex-1 min-w-0"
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
							class="field-control rounded-sm px-3 py-2.5 w-24"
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
						<div class="flex flex-wrap gap-2 mt-2">
							{#each newCode.resources as resource, index}
								<div class="flex items-center gap-2 px-3 py-1.5 rounded-sm bg-friendly-bg/18 border border-friendly/30">
									<span class="flex items-center gap-1 text-sm text-friendly-fg font-medium">
										<ResourceIcon name={resource.type} class="size-3.5" />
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

				<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
					<!-- Max Redemptions -->
					<div class="space-y-2">
						<label for="maxRedemptions" class="field-label"> Max Redemptions </label>
						<input
							type="number"
							id="maxRedemptions"
							name="maxRedemptions"
							bind:value={newCode.maxRedemptions}
							min="1"
							placeholder="Unlimited"
							disabled={submitting}
							class="field-control rounded-sm px-3 py-2.5 w-full"
						/>
						<p class="field-hint">Leave empty for unlimited</p>
					</div>

					<!-- Expires At -->
					<div class="space-y-2">
						<span class="field-label"> Expires At </span>
						<div class="flex gap-2">
							<DatePicker
								id="expiresAtDate"
								bind:value={expiresDate}
								placeholder="No expiration"
								disabled={submitting}
								class="flex-1"
							/>
							<div class="w-32 shrink-0">
								<label for="expiresAtTime" class="sr-only">Expiration time</label>
								<input
									id="expiresAtTime"
									type="time"
									bind:value={expiresTime}
									disabled={submitting || !expiresDate}
									class="field-control rounded-sm px-3 py-2.5 w-full"
								/>
							</div>
						</div>
						<input type="hidden" name="expiresAt" value={expiresAtValue} />
						<p class="field-hint">Leave empty for no expiration</p>
					</div>
				</div>

				<!-- Actions -->
				<div class="flex flex-col sm:flex-row gap-3 pt-4 border-t border-line/10">
					<Button type="button" variant="secondary" grow onclick={resetForm} disabled={submitting}>Cancel</Button>
					<Button
						type="submit"
						variant="primary"
						grow
						icon={FluentCheckmark20Filled}
						loading={submitting}
						loadingText="Creating..."
						disabled={submitting || !newCode.code}
					>
						Create Gift Code
					</Button>
				</div>
			</form>
		</div>
	</div>
{/if}
