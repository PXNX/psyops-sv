<!-- src/routes/(authenticated)/(dock)/state/[id]/proposal/create/+page.svelte -->
<!-- Drafting a bill: a legislative form with a subject to tick, the
     provisions for that subject, and the signature line. -->
<script lang="ts">
	import { untrack, type Component } from "svelte";
	import FluentDocument20Filled from "~icons/fluent/document-20-filled";
	import FluentShieldTask20Filled from "~icons/fluent/shield-task-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentMoney20Filled from "~icons/fluent/money-20-filled";
	import FluentWrench20Filled from "~icons/fluent/wrench-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentWallet20Filled from "~icons/fluent/wallet-20-filled";
	import FluentWarning20Filled from "~icons/fluent/warning-20-filled";
	import FluentBuilding20Filled from "~icons/fluent/building-20-filled";
	import FluentBook20Filled from "~icons/fluent/book-20-filled";
	import FluentFlash20Filled from "~icons/fluent/flash-20-filled";
	import FluentRoad20Filled from "~icons/fluent/road-20-filled";
	import FluentShieldCheckmark20Filled from "~icons/fluent/shield-checkmark-20-filled";
	import FluentScan20Filled from "~icons/fluent/scan-20-filled";
	import FluentAirplane20Filled from "~icons/fluent/airplane-20-filled";
	import FluentMegaphone20Filled from "~icons/fluent/megaphone-20-filled";
	import FluentGavel20Filled from "~icons/fluent/gavel-20-filled";
	import FluentInfo20Filled from "~icons/fluent/info-20-filled";
	import { superForm } from "sveltekit-superforms";
	import { valibotClient } from "sveltekit-superforms/adapters/valibot";
	import { createProposalSchema } from "./schema";
	import { formatDateTime, getRegionName, regionCoatUrl } from "#lib/utils/formatting.js";
	import ResourceRequirements from "#lib/component/ResourceRequirements.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import { Button, SearchSelect } from "#lib/component/ui/index.js";
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import { EXPLOITATION_POLICIES, EXPLOITATION_POLICY_KEYS, OFFICIALS_CONFIG } from "#lib/config/index.js";

	const { data } = $props();

	const form = superForm(
		untrack(() => data.form),
		{
			validators: valibotClient(createProposalSchema),
			// Show why the server refused (e.g. the treasury can't pay for it).
			onResult: ({ result }) => {
				if (result.type === "failure" && typeof result.data?.error === "string") toastResult(result);
			}
		}
	);

	const { form: formData, errors, enhance, delayed, submitting } = form;

	// Default quantity to 1. This runs once at component init (not inside an
	// $effect) so it doesn't fight with the user clearing the field to type a
	// new value — an $effect here would re-fire on every transient empty state.
	if (!$formData.quantity) {
		$formData.quantity = 1;
	}

	type ProposalType =
		| "tax"
		| "hospital"
		| "school"
		| "power_plant"
		| "infrastructure"
		| "fortifications"
		| "radar"
		| "airbase"
		| "border_control"
		| "exploitation"
		| "declare_war"
		| "salary"
		| "martial_law";
	type BuildingType = "hospital" | "school" | "power_plant" | "infrastructure" | "fortifications" | "radar" | "airbase";
	const BUILDING_PROPOSALS: string[] = [
		"hospital",
		"school",
		"power_plant",
		"infrastructure",
		"fortifications",
		"radar",
		"airbase"
	];

	type ProposalTypeDef = { type: ProposalType; label: string; desc: string; icon: Component };
	type ProposalGroup = { label: string; hint: string; icon: Component; types: ProposalTypeDef[] };
	const PROPOSAL_GROUPS: ProposalGroup[] = [
		{
			label: "State policy",
			hint: "laws that change how the state is run",
			icon: FluentGavel20Filled,
			types: [
				{
					type: "tax",
					label: "Taxation",
					desc: "Set a levy on mining, production, sales or wages",
					icon: FluentMoney20Filled
				},
				{
					type: "exploitation",
					label: "Resource law",
					desc: "Trade mine output against how fast deposits drain",
					icon: FluentWrench20Filled
				},
				{
					type: "border_control",
					label: "Border control",
					desc: "Open the borders or close them",
					icon: FluentShield20Filled
				},
				{
					type: "salary",
					label: "Official salaries",
					desc: "Set the weekly pay of every office holder",
					icon: FluentWallet20Filled
				},
				{
					type: "martial_law",
					label: "Martial law",
					desc: "Suspend elections for one week",
					icon: FluentWarning20Filled
				}
			]
		},
		{
			label: "Construction laws",
			hint: "drafts for public works, built one level at a time",
			icon: FluentBuilding20Filled,
			types: [
				{
					type: "hospital",
					label: "Hospital",
					desc: "Treat the sick and blunt outbreaks",
					icon: FluentBuilding20Filled
				},
				{ type: "school", label: "School", desc: "Raise education in a region", icon: FluentBook20Filled },
				{ type: "power_plant", label: "Power plant", desc: "Add generating capacity", icon: FluentFlash20Filled },
				{
					type: "infrastructure",
					label: "Infrastructure",
					desc: "Unlock higher levels of other works",
					icon: FluentRoad20Filled
				},
				{
					type: "fortifications",
					label: "Fortifications",
					desc: "Harden a region against attack",
					icon: FluentShieldCheckmark20Filled
				},
				{ type: "radar", label: "Air-defence radar", desc: "See incoming aircraft sooner", icon: FluentScan20Filled },
				{
					type: "airbase",
					label: "Airbase",
					desc: "Project air power; always needs a vote",
					icon: FluentAirplane20Filled
				}
			]
		},
		{
			label: "War and peace",
			hint: "decisions that reach beyond the border",
			icon: FluentMegaphone20Filled,
			types: [
				{
					type: "declare_war",
					label: "Declaration of war",
					desc: "The state goes to war as soon as it passes",
					icon: FluentMegaphone20Filled
				}
			]
		}
	];
	const PROPOSAL_TYPES = PROPOSAL_GROUPS.flatMap((g) => g.types);
	const typeLabel = (t: string | undefined) => PROPOSAL_TYPES.find((p) => p.type === t)?.label ?? "";

	const TAX_TYPES: { type: "mining" | "production" | "market_transaction" | "income"; label: string; hint: string }[] =
		[
			{ type: "mining", label: "Mining", hint: "on mined resources" },
			{ type: "production", label: "Production", hint: "on manufactured goods" },
			{ type: "market_transaction", label: "Market sales", hint: "paid by the seller" },
			{ type: "income", label: "Income", hint: "on wages" }
		];

	/** Current level and buildings still under construction for a region. */
	function regionProgress(regionId: string | undefined, buildingType: string | undefined) {
		const region = data.regions.find((r) => r.id === Number(regionId));
		if (!region || !buildingType || !isValidBuildingType(buildingType)) return null;
		const template = data.buildingTemplates[buildingType];
		return {
			level: region[template.stat] ?? 0,
			pending: data.pendingByRegion[region.id]?.[buildingType] ?? 0,
			max: template.maxLevel,
			infrastructure: region.infrastructure ?? 0,
			infrastructureRequired: template.infrastructureRequired
		};
	}

	// Presidents enact anything directly, ministers their own portfolio.
	const MINISTRY_POWERS: Record<string, string[]> = {
		economy: ["tax", "exploitation", "infrastructure", "school", "hospital", "power_plant", "salary"],
		foreign_affairs: ["border_control", "martial_law"],
		defense: ["fortifications", "radar", "martial_law"]
	};
	// Law-only buildings (the airbase) always go to a parliament vote.
	const autoFor = (type: string) =>
		!(type in data.buildingTemplates && data.buildingTemplates[type as BuildingType].lawOnly) &&
		(data.isPresident || (!!data.userMinistry && (MINISTRY_POWERS[data.userMinistry]?.includes(type) ?? false)));
	const canAutoExecute = $derived(() => !!$formData.proposalType && autoFor($formData.proposalType));

	const isTaxProposal = $derived($formData.proposalType === "tax");
	const isBorderControlProposal = $derived($formData.proposalType === "border_control");
	const isWarProposal = $derived($formData.proposalType === "declare_war");
	const isExploitationProposal = $derived($formData.proposalType === "exploitation");
	const isSalaryProposal = $derived($formData.proposalType === "salary");
	const isMartialLawProposal = $derived($formData.proposalType === "martial_law");
	const isBuildingProposal = $derived(BUILDING_PROPOSALS.includes($formData.proposalType || ""));

	const isValidBuildingType = (type: string | undefined): type is BuildingType => {
		return type !== undefined && BUILDING_PROPOSALS.includes(type);
	};

	const totalCosts = $derived(() => {
		if (!$formData.proposalType || !isBuildingProposal) return null;
		if (!isValidBuildingType($formData.proposalType)) return null;

		const template = data.buildingTemplates[$formData.proposalType];
		if (!template) return null;

		const quantity = 1;
		const costs: Record<string, number> = {};

		for (const [resource, amount] of Object.entries(template.costs)) {
			costs[resource] = (amount as number) * quantity;
		}

		return costs;
	});

	const availableResources = $derived(() => {
		return {
			currency: data.treasury?.balance || 0,
			...data.stateResources
		};
	});

	const canAfford = $derived(() => {
		if (!totalCosts) return true;

		const costs = totalCosts();
		if (!costs) return true;

		if (costs.currency > (data.treasury?.balance || 0)) return false;

		for (const [resource, required] of Object.entries(costs)) {
			if (resource === "currency") continue;
			const available = data.stateResources?.[resource] || 0;
			if (available < required) return false;
		}

		return true;
	});

	const progress = $derived(regionProgress($formData.regionId, $formData.proposalType));
	// Levels are built one at a time, so a region can take an order only when
	// nothing is going up there and it's below the maximum.
	const blocked = $derived(
		!!progress &&
			(progress.pending > 0 ||
				progress.level >= progress.max ||
				progress.infrastructure < progress.infrastructureRequired)
	);

	/** A box on the form: ticked when chosen. */
	const box = (on: boolean) =>
		`size-5 shrink-0 rounded-[2px] border-2 flex items-center justify-center transition-colors ${
			on ? "border-primary bg-primary/20 text-primary-fg" : "border-line/40 text-transparent"
		}`;
	const option = (on: boolean) =>
		`press-spring tap-target w-full flex items-center gap-3 rounded-sm border px-3 py-2.5 text-left transition-colors ${
			on ? "border-primary/60 bg-primary/10" : "border-line/15 bg-surface-4/60 hover:border-primary/40"
		}`;

	// ── Draft preview ────────────────────────────────────────────────────
	// Everything below reads the live form state, so the motion on the right
	// reads back what the clauses above say as they are filled in.
	const selectedType = $derived(PROPOSAL_TYPES.find((t) => t.type === $formData.proposalType) ?? null);
	const taxLabel = $derived(TAX_TYPES.find((t) => t.type === $formData.taxType)?.label ?? null);
	const selectedRegionName = $derived($formData.regionId ? getRegionName(Number($formData.regionId)) : null);
	const warTargetName = $derived(
		$formData.targetStateId
			? (data.warTargets.find((t) => String(t.id) === String($formData.targetStateId))?.name ?? null)
			: null
	);
	const exploitation = $derived(
		$formData.exploitationPolicy
			? EXPLOITATION_POLICIES[$formData.exploitationPolicy as keyof typeof EXPLOITATION_POLICIES]
			: null
	);
	const draftCost = $derived(totalCosts());
	const treasuryBalance = $derived(data.treasury?.balance ?? 0);

	const motionLines = $derived.by((): string[] => {
		if (!$formData.proposalType) return ["Choose a subject under § 1 to begin the motion."];
		switch ($formData.proposalType) {
			case "tax":
				return [`Levies the ${(taxLabel ?? "chosen").toLowerCase()} tax at ${$formData.taxRate || 0}%.`];
			case "border_control":
				return [
					$formData.borderStatus === "open"
						? "Opens the borders: visas are approved automatically."
						: "Closes the borders: every visa is approved by hand."
				];
			case "exploitation":
				return [
					exploitation
						? `Mines work deposits under the ${exploitation.label.toLowerCase()} policy: output ×${exploitation.outputMultiplier}, drain ×${exploitation.depletionMultiplier}.`
						: "Choose how hard mines may work the state's deposits."
				];
			case "salary":
				return [
					`Sets the weekly pay of a parliament member to ${(Number($formData.salaryAmount) || 0).toLocaleString()}.`
				];
			case "martial_law":
				return [`Suspends parliamentary elections for ${OFFICIALS_CONFIG.MARTIAL_LAW_DAYS} days.`];
			case "declare_war":
				return [`Declares war on ${warTargetName ?? "a state not yet chosen"}.`];
			default:
				return [
					isBuildingProposal
						? `${selectedType?.label ?? "Public works"} in ${selectedRegionName ?? "a region not yet chosen"}.`
						: `${selectedType?.label ?? "A bill"} for ${data.state.name}.`
				];
		}
	});

	type Requirement = { label: string; ok: boolean; hint?: string };
	const requirements = $derived.by((): Requirement[] => {
		const list: Requirement[] = [{ label: "A subject is chosen", ok: !!$formData.proposalType }];
		if (isTaxProposal) {
			list.push({ label: "A tax is chosen", ok: !!$formData.taxType });
			list.push({ label: "A rate between 1% and 50%", ok: !!$formData.taxRate });
		}
		if (isBorderControlProposal) list.push({ label: "Open or closed is chosen", ok: !!$formData.borderStatus });
		if (isWarProposal) list.push({ label: "A target state is chosen", ok: !!$formData.targetStateId });
		if (isExploitationProposal) {
			list.push({
				label: "A policy different from the one in force",
				ok: !!$formData.exploitationPolicy && $formData.exploitationPolicy !== data.exploitationPolicy
			});
		}
		if (isSalaryProposal) list.push({ label: "A weekly salary is set", ok: $formData.salaryAmount != null });
		if (isMartialLawProposal) {
			list.push({
				label: "No martial law is in force",
				ok: !data.martialLawUntil || new Date(data.martialLawUntil) <= new Date(),
				hint: data.martialLawUntil ? `In force until ${formatDateTime(data.martialLawUntil)}.` : undefined
			});
		}
		if (isBuildingProposal) {
			list.push({ label: "A region is chosen", ok: !!$formData.regionId });
			if (progress) {
				list.push({
					label: "The region can take the work",
					ok: !blocked,
					hint: blocked
						? progress.pending
							? "A level is still under construction there."
							: progress.level >= progress.max
								? "Already at the maximum level."
								: `Needs infrastructure ${progress.infrastructureRequired} (has ${progress.infrastructure}).`
						: undefined
				});
			}
			if (canAutoExecute()) list.push({ label: "The treasury can pay", ok: canAfford() });
		}
		return list;
	});
	const unmet = $derived(requirements.filter((r) => !r.ok));
	const errorCount = $derived(Object.values($errors).filter((v) => (Array.isArray(v) ? v.length > 0 : !!v)).length);
</script>

<PageContainer maxWidth="4xl">
	<PageHeader
		title={canAutoExecute() ? "Decree" : "Draft a Bill"}
		subtitle={canAutoExecute() ? "Takes effect on signing" : "1 day of voting · 60% to pass"}
		icon={canAutoExecute() ? FluentShieldTask20Filled : FluentDocument20Filled}
		backHref="/state/{data.state.id}/parliament"
		backLabel="Parliament"
	/>

	<form method="POST" action="?/createProposal" use:enhance class="panel rounded-sm overflow-hidden">
		<!-- Paper heading -->
		<div class="px-5 pt-5 pb-4 text-center border-b-2 border-double border-line/30">
			<p class="text-[10px] uppercase tracking-[0.3em] text-fg-muted">Parliament of {data.state.name}</p>
			<h2 class="mt-1 font-serif text-2xl font-black text-fg">
				{#if $formData.proposalType}
					{#key $formData.proposalType}
						<span class="inline-block animate-pop-in">{typeLabel($formData.proposalType)} Bill</span>
					{/key}
				{:else}
					A Bill
				{/if}
			</h2>
		</div>

		<div class="grid lg:grid-cols-[minmax(0,1fr)_20rem]">
			<div class="min-w-0 space-y-6 p-5">
				<!-- Clause 1: subject -->
				<fieldset>
					<legend class="field-label">
						<span class="font-serif text-fg-muted mr-1">§ 1</span> Subject <span class="text-red-400">*</span>
					</legend>
					<div class="space-y-4">
						{#each PROPOSAL_GROUPS as group (group.label)}
							{@const GroupIcon = group.icon}
							<div>
								<div class="mb-1.5 flex flex-wrap items-baseline gap-x-2">
									<h3
										class="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-fg-soft"
									>
										<GroupIcon class="size-3.5 text-fg-muted" />
										{group.label}
									</h3>
									<span class="text-[10px] text-fg-faint">{group.hint}</span>
								</div>
								<div class="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
									{#each group.types as def (def.type)}
										{@const on = $formData.proposalType === def.type}
										{@const TypeIcon = def.icon}
										<button
											type="button"
											class={option(on)}
											onclick={() => ($formData.proposalType = def.type)}
											disabled={$submitting}
											aria-pressed={on}
										>
											<span
												class="grid size-8 shrink-0 place-items-center rounded-sm {on
													? 'bg-primary/20 text-primary-fg'
													: 'bg-surface-4 text-fg-muted'}"
											>
												<TypeIcon class="size-4" />
											</span>
											<span class="min-w-0 flex-1">
												<span
													class="block truncate text-sm font-semibold {def.type === 'declare_war'
														? 'text-red-300'
														: 'text-fg'}"
												>
													{def.label}
												</span>
												<span class="block truncate text-[11px] text-fg-muted">{def.desc}</span>
											</span>
											{#if autoFor(def.type)}
												<span class="shrink-0 text-[10px] uppercase tracking-wide text-positive-fg">Decree</span>
											{/if}
										</button>
									{/each}
								</div>
							</div>
						{/each}
					</div>
					<input type="hidden" name="proposalType" value={$formData.proposalType} />
					{#if $errors.proposalType}
						<p class="field-error">{$errors.proposalType}</p>
					{/if}
				</fieldset>

				<!-- Clause 2: provisions -->
				{#if isTaxProposal}
					<div class="pt-6 border-t border-dashed border-line/20 space-y-5 animate-rise-in">
						<fieldset>
							<legend class="field-label">
								<span class="font-serif text-fg-muted mr-1">§ 2</span> Tax <span class="text-red-400">*</span>
							</legend>
							<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
								{#each TAX_TYPES as tax (tax.type)}
									{@const on = $formData.taxType === tax.type}
									<button
										type="button"
										class={option(on)}
										onclick={() => ($formData.taxType = tax.type)}
										disabled={$submitting}
										aria-pressed={on}
									>
										<span class={box(on)}><FluentCheckmark20Filled class="size-4" /></span>
										<span class="min-w-0">
											<span class="block text-sm font-semibold text-fg">{tax.label}</span>
											<span class="block text-xs text-fg-muted">{tax.hint}</span>
										</span>
									</button>
								{/each}
							</div>
							<input type="hidden" name="taxType" value={$formData.taxType} />
							{#if $errors.taxType}
								<p class="field-error">{$errors.taxType}</p>
							{/if}
						</fieldset>

						<div>
							<label for="taxRate" class="field-label flex items-baseline justify-between">
								<span><span class="font-serif text-fg-muted mr-1">§ 3</span> Rate</span>
								{#key $formData.taxRate}
									<span class="animate-tick font-mono text-lg font-bold text-primary-fg">
										{$formData.taxRate || 0}%<span class="ml-1 text-xs font-normal text-fg-muted">/ 50%</span>
									</span>
								{/key}
							</label>
							<input
								type="range"
								id="taxRate"
								name="taxRate"
								min="1"
								max="50"
								bind:value={$formData.taxRate}
								class="range range-sm w-full text-primary"
								disabled={$submitting}
							/>
							<div class="flex justify-between text-[10px] font-mono text-fg-muted px-1 mt-1">
								<span>1%</span>
								<span>25%</span>
								<span>50%</span>
							</div>
							{#if $errors.taxRate}
								<p class="field-error">{$errors.taxRate}</p>
							{/if}
						</div>
					</div>
				{/if}

				{#if isWarProposal}
					<div class="pt-6 border-t border-dashed border-red-500/30 space-y-2 animate-rise-in">
						<label for="targetStateId" class="field-label">
							<span class="font-serif text-fg-muted mr-1">§ 2</span> War is declared on
							<span class="text-red-400">*</span>
						</label>
						{#if data.warTargets.length}
							<SearchSelect
								id="targetStateId"
								name="targetStateId"
								items={data.warTargets}
								bind:value={$formData.targetStateId}
								placeholder="Choose a state…"
								searchPlaceholder="Search states…"
								empty="No state by that name."
								disabled={$submitting}
							/>
							{#if $errors.targetStateId}
								<p class="field-error">{$errors.targetStateId}</p>
							{/if}
						{:else}
							<p class="text-sm text-fg-muted">No state you could declare war on.</p>
						{/if}
					</div>
				{/if}

				{#if isBorderControlProposal}
					<fieldset class="pt-6 border-t border-dashed border-line/20 animate-rise-in">
						<legend class="field-label">
							<span class="font-serif text-fg-muted mr-1">§ 2</span> The borders shall be
							<span class="text-red-400">*</span>
						</legend>
						<div class="grid grid-cols-2 gap-2">
							{#each [{ v: "open" as const, label: "Open", hint: "Visas approved automatically" }, { v: "closed" as const, label: "Closed", hint: `$${data.borderMaintenanceCost.toLocaleString()}/day` }] as opt (opt.v)}
								{@const on = $formData.borderStatus === opt.v}
								<button
									type="button"
									class={option(on)}
									onclick={() => ($formData.borderStatus = opt.v)}
									disabled={$submitting}
									aria-pressed={on}
								>
									<span class={box(on)}><FluentCheckmark20Filled class="size-4" /></span>
									<span class="min-w-0">
										<span class="block text-sm font-semibold text-fg">
											{opt.label}
											{#if data.border?.status === opt.v}
												<span class="text-[10px] font-normal uppercase tracking-wide text-fg-muted"> · now</span>
											{/if}
										</span>
										<span class="block text-xs text-fg-muted truncate">{opt.hint}</span>
									</span>
								</button>
							{/each}
						</div>
						<input type="hidden" name="borderStatus" value={$formData.borderStatus} />
						{#if $errors.borderStatus}
							<p class="field-error">{$errors.borderStatus}</p>
						{/if}
					</fieldset>
				{/if}

				{#if isExploitationProposal}
					<fieldset class="pt-6 border-t border-dashed border-line/20 animate-rise-in">
						<legend class="field-label">
							<span class="font-serif text-fg-muted mr-1">§ 2</span> Mines may work deposits under
							<span class="text-red-400">*</span>
						</legend>
						<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
							{#each EXPLOITATION_POLICY_KEYS as key (key)}
								{@const policy = EXPLOITATION_POLICIES[key]}
								{@const on = $formData.exploitationPolicy === key}
								<button
									type="button"
									class={option(on)}
									onclick={() => ($formData.exploitationPolicy = key)}
									disabled={$submitting}
									aria-pressed={on}
								>
									<span class={box(on)}><FluentCheckmark20Filled class="size-4" /></span>
									<span class="min-w-0 flex-1">
										<span class="block text-sm font-semibold text-fg">
											{policy.label}
											{#if data.exploitationPolicy === key}
												<span class="text-[10px] font-normal uppercase tracking-wide text-fg-muted"> · in force</span>
											{/if}
										</span>
										<span class="block text-xs font-mono">
											<span class="text-positive-fg">output ×{policy.outputMultiplier}</span>
											<span class="text-primary-fg ml-2">drain ×{policy.depletionMultiplier}</span>
										</span>
									</span>
								</button>
							{/each}
						</div>
						<input type="hidden" name="exploitationPolicy" value={$formData.exploitationPolicy ?? ""} />
						{#if $errors.exploitationPolicy}
							<p class="field-error">{$errors.exploitationPolicy}</p>
						{/if}
					</fieldset>
				{/if}

				{#if isSalaryProposal}
					<fieldset class="pt-6 border-t border-dashed border-line/20 animate-rise-in">
						<legend class="field-label">
							<span class="font-serif text-fg-muted mr-1">§ 3</span> Weekly pay for public office
						</legend>
						<p class="mb-3 text-xs text-fg-muted">
							This is what a parliament member earns each week. A minister earns
							{OFFICIALS_CONFIG.MINISTER_MULTIPLIER}× and the president {OFFICIALS_CONFIG.PRESIDENT_MULTIPLIER}×. The
							treasury pays every office holder at the start of each week.
						</p>
						<div class="flex flex-wrap items-center gap-3">
							<input
								class="field-control w-40 font-mono"
								type="number"
								name="salaryAmount"
								min="0"
								max={OFFICIALS_CONFIG.MAX_MP_SALARY}
								bind:value={$formData.salaryAmount}
								aria-label="Weekly salary per member"
							/>
							<span class="text-sm text-fg-muted">credits / member / week</span>
							<span class="data ml-auto text-[11px] text-fg-faint">
								{(Number($formData.salaryAmount) || 0).toLocaleString()} / {OFFICIALS_CONFIG.MAX_MP_SALARY.toLocaleString()}
							</span>
						</div>
						{#if $errors.salaryAmount}<p class="field-error">{$errors.salaryAmount}</p>{/if}
						<div class="mt-3 grid gap-1 text-xs sm:grid-cols-3">
							<p class="text-fg-muted">
								Parliament member <span class="font-mono text-fg">
									{(Number($formData.salaryAmount) || 0).toLocaleString()}
								</span>
							</p>
							<p class="text-fg-muted">
								Minister <span class="font-mono text-fg">
									{(Number($formData.salaryAmount) * OFFICIALS_CONFIG.MINISTER_MULTIPLIER || 0).toLocaleString()}
								</span>
							</p>
							<p class="text-fg-muted">
								President <span class="font-mono text-fg">
									{(Number($formData.salaryAmount) * OFFICIALS_CONFIG.PRESIDENT_MULTIPLIER || 0).toLocaleString()}
								</span>
							</p>
						</div>
						<p class="mt-2 text-xs text-fg-muted">
							Currently in force: <span class="font-mono">{data.officialSalary.toLocaleString()}</span> per member.
						</p>
					</fieldset>
				{/if}

				{#if isMartialLawProposal}
					<fieldset class="pt-6 border-t border-dashed border-line/20 animate-rise-in">
						<legend class="field-label">
							<span class="font-serif text-fg-muted mr-1">§ 4</span> Suspension of elections
						</legend>
						<div class="rounded-sm border border-red-500/30 bg-red-500/5 p-4 text-sm text-fg-body">
							<p class="font-semibold text-red-300">Martial law for one week</p>
							<p class="mt-1">
								Parliamentary elections cannot start and no citizen can cast a vote while martial law is in force. It
								expires automatically after {OFFICIALS_CONFIG.MARTIAL_LAW_DAYS} days. Any election already scheduled begins
								once the week is over.
							</p>
							{#if data.martialLawUntil && new Date(data.martialLawUntil) > new Date()}
								<p class="mt-2 text-xs text-warning">
									Martial law is already in force until {formatDateTime(data.martialLawUntil)}.
								</p>
							{/if}
						</div>
					</fieldset>
				{/if}

				{#if isBuildingProposal}
					<div class="pt-6 border-t border-dashed border-line/20 space-y-5 animate-rise-in">
						<fieldset>
							<legend class="field-label">
								<span class="font-serif text-fg-muted mr-1">§ 2</span> To be built in
								<span class="text-red-400">*</span>
							</legend>
							<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
								{#each data.regions as region (region.id)}
									{@const p = regionProgress(region.id.toString(), $formData.proposalType)}
									{@const on = $formData.regionId === region.id.toString()}
									<button
										type="button"
										class={option(on)}
										onclick={() => ($formData.regionId = region.id.toString())}
										disabled={$submitting}
										aria-pressed={on}
									>
										<span class={box(on)}><FluentCheckmark20Filled class="size-4" /></span>
										<img
											loading="lazy"
											decoding="async"
											src={regionCoatUrl(region.id)}
											alt=""
											class="size-8 rounded-sm shrink-0"
										/>
										<span class="min-w-0">
											<span class="block text-sm font-semibold text-fg truncate">{getRegionName(region.id)}</span>
											<span class="block text-xs text-fg-muted truncate">
												Infra {region.infrastructure ?? 0}{#if p && $formData.proposalType !== "infrastructure"}
													· level {p.level}/{p.max}{/if}{#if p && p.infrastructure < p.infrastructureRequired}
													<span class="text-red-300"> · needs infra {p.infrastructureRequired}</span>{/if}
											</span>
										</span>
									</button>
								{/each}
							</div>
							<input type="hidden" name="regionId" value={$formData.regionId} />
							{#if $errors.regionId}
								<p class="field-error">{$errors.regionId}</p>
							{/if}
						</fieldset>

						{#if progress}
							{@const statLabel = data.buildingTemplates[$formData.proposalType as BuildingType].statLabel}
							<div class="panel-muted rounded-sm p-3 space-y-2">
								<div class="flex items-center justify-between gap-3">
									<span class="text-[10px] text-fg-muted uppercase tracking-wide">{statLabel}</span>
									<span class="font-mono text-sm text-fg">
										Level {progress.level}
										{#if !blocked}<span class="text-positive"> → {progress.level + 1}</span>{/if}
										<span class="text-fg-muted">/ {progress.max}</span>
									</span>
								</div>
								<div class="flex gap-0.5" aria-hidden="true">
									{#each Array(progress.max) as _, i (i)}
										<div
											class="h-2 flex-1 rounded-full {i < progress.level
												? 'bg-positive'
												: i === progress.level && !blocked
													? 'bg-primary animate-pulse'
													: 'bg-surface-4'}"
										></div>
									{/each}
								</div>
								{#if progress.pending}
									<p class="text-xs text-primary-fg">Level {progress.level + 1} is still under construction.</p>
								{:else if progress.infrastructure < progress.infrastructureRequired}
									<p class="text-xs text-red-300">
										Needs infrastructure {progress.infrastructureRequired} (has {progress.infrastructure}).
									</p>
								{:else if progress.level >= progress.max}
									<p class="text-xs text-red-300">Already at the maximum level.</p>
								{/if}
							</div>
						{/if}

						<input type="hidden" name="quantity" value="1" />

						{#if totalCosts()}
							{@const costs = totalCosts()}
							{#if costs}
								<ResourceRequirements {costs} available={availableResources()} />
							{/if}
						{/if}

						{#if $formData.proposalType && isValidBuildingType($formData.proposalType)}
							{@const template = data.buildingTemplates[$formData.proposalType]}
							{#if template}
								<dl class="grid grid-cols-3 gap-2 text-xs">
									<div class="panel-muted rounded-sm p-2.5">
										<dt class="text-[10px] uppercase tracking-wide text-fg-muted">Build time</dt>
										<dd class="font-mono text-fg">{template.constructionTime} days</dd>
									</div>
									<div class="panel-muted rounded-sm p-2.5">
										<dt class="text-[10px] uppercase tracking-wide text-fg-muted">Infra needed</dt>
										<dd class="font-mono text-fg">{template.infrastructureRequired}</dd>
									</div>
									<div class="panel-muted rounded-sm p-2.5 min-w-0">
										<dt class="text-[10px] uppercase tracking-wide text-fg-muted">Adds</dt>
										<dd class="text-fg truncate">+1 {template.statLabel.toLowerCase()}</dd>
									</div>
								</dl>
							{/if}
						{/if}
					</div>
				{/if}
			</div>

			<!-- Draft preview: the motion as it reads, and what still blocks it -->
			<aside
				class="space-y-5 border-t border-dashed border-line/20 p-5 lg:border-t-0 lg:border-l"
				aria-label="Draft preview"
			>
				<section>
					<p class="section-title"><FluentDocument20Filled class="size-4" /> The motion</p>
					<div class="mt-2 rounded-sm border border-line/15 bg-surface-1 p-3">
						<p class="font-serif text-[10px] uppercase tracking-[0.2em] text-fg-muted">
							Parliament of {data.state.name}
						</p>
						<h3 class="mt-1 font-serif text-lg font-black text-fg">
							{selectedType ? `${selectedType.label} Bill` : "A Bill"}
						</h3>
						<ol class="mt-2 space-y-1.5 text-sm text-fg-body">
							{#each motionLines as line, i (i)}
								<li class="flex gap-2">
									<span class="shrink-0 font-serif font-bold text-fg-muted">§ {i + 1}</span>
									<span class="min-w-0">{line}</span>
								</li>
							{/each}
						</ol>
						<p class="mt-3 border-t border-dashed border-line/20 pt-2 text-[11px] text-fg-muted">
							{#if canAutoExecute()}
								Decree · signed by the executive, effective at once.
							{:else}
								Bill · open to a one-day vote, 60% of the ayes and noes to pass.
							{/if}
						</p>
					</div>
				</section>

				<section>
					<p class="section-title">
						<FluentCheckmark20Filled class="size-4" /> Requirements
						{#if unmet.length}
							<span class="ml-auto rounded-full bg-primary/15 px-1.5 text-[10px] text-primary-fg">
								{unmet.length} open
							</span>
						{:else}
							<span class="ml-auto rounded-full bg-positive/15 px-1.5 text-[10px] text-positive-fg">ready</span>
						{/if}
					</p>
					<ul class="mt-2 space-y-1.5 text-xs">
						{#each requirements as req, i (i)}
							<li class="flex items-start gap-2 {req.ok ? 'text-fg-soft' : 'text-fg-muted'}">
								<span
									class="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full {req.ok
										? 'bg-positive/20 text-positive-fg'
										: 'border border-line/40 text-transparent'}"
								>
									<FluentCheckmark20Filled class="size-3" />
								</span>
								<span class="min-w-0">
									{req.label}
									{#if !req.ok && req.hint}
										<span class="block text-[11px] text-fg-faint">{req.hint}</span>
									{/if}
								</span>
							</li>
						{/each}
					</ul>
				</section>

				{#if isBuildingProposal && draftCost}
					<section class="panel-muted rounded-sm p-3">
						<p class="section-title"><FluentMoney20Filled class="size-4" /> Treasury check</p>
						<dl class="mt-2 space-y-1 text-xs">
							<div class="flex items-center justify-between gap-2">
								<dt class="text-fg-muted">In the treasury</dt>
								<dd class="font-mono text-fg">${treasuryBalance.toLocaleString()}</dd>
							</div>
							<div class="flex items-center justify-between gap-2">
								<dt class="text-fg-muted">This bill costs</dt>
								<dd class="font-mono {canAfford() ? 'text-fg' : 'text-hostile-fg'}">
									${(draftCost?.currency ?? 0).toLocaleString()}
								</dd>
							</div>
							{#if canAutoExecute()}
								<div class="flex items-center justify-between gap-2 border-t border-line/10 pt-1">
									<dt class="text-fg-muted">After signing</dt>
									<dd
										class="font-mono {treasuryBalance - (draftCost?.currency ?? 0) >= 0
											? 'text-positive-fg'
											: 'text-hostile-fg'}"
									>
										${(treasuryBalance - (draftCost?.currency ?? 0)).toLocaleString()}
									</dd>
								</div>
							{/if}
						</dl>
						{#if !canAfford()}
							<p class="mt-2 flex items-start gap-1 text-[11px] text-hostile-fg">
								<FluentWarning20Filled class="mt-0.5 size-3.5 shrink-0" />
								The treasury or the state's stockpile is short for this one.
							</p>
						{/if}
					</section>
				{/if}

				{#if errorCount}
					<section class="rounded-sm border border-red-500/30 bg-red-600/10 p-3">
						<p class="flex items-center gap-1.5 text-xs font-semibold text-red-300">
							<FluentWarning20Filled class="size-4" />
							{errorCount} field{errorCount === 1 ? "" : "s"} need attention
						</p>
						<ul class="mt-1 space-y-0.5 text-[11px] text-red-300/80">
							{#each Object.entries($errors) as [field, message] (field)}
								{#if message && (Array.isArray(message) ? message.length : true)}
									<li class="truncate">
										{field}: {Array.isArray(message) ? message.join(", ") : (message ?? "")}
									</li>
								{/if}
							{/each}
						</ul>
					</section>
				{/if}
			</aside>
		</div>

		<!-- Signature line -->
		<div class="space-y-3 border-t-2 border-double border-line/30 bg-surface-4/50 px-5 py-4">
			<p class="flex items-start gap-2 text-xs text-fg-muted">
				<FluentInfo20Filled class="mt-0.5 size-4 shrink-0 {unmet.length ? 'text-primary-fg' : 'text-positive-fg'}" />
				<span>
					{#if canAutoExecute()}
						Signed into law the moment you submit - no vote needed.
					{:else}
						Tabled on the floor for one day of voting; 60% of the ayes and noes must agree.
					{/if}
					{#if unmet.length}
						<span class="block text-primary-fg">
							Still to do: {unmet[0].label}{unmet.length > 1 ? ` (+${unmet.length - 1} more)` : ""}.
						</span>
					{:else if errorCount}
						<span class="block text-red-300">
							{errorCount} field{errorCount === 1 ? "" : "s"} need attention.
						</span>
					{/if}
				</span>
			</p>
			<div class="flex flex-col-reverse gap-3 sm:flex-row">
				<Button href="/state/{data.state.id}/parliament" variant="secondary" grow>Cancel</Button>
				<Button
					type="submit"
					variant="primary"
					grow
					icon={canAutoExecute() ? FluentShieldTask20Filled : FluentDocument20Filled}
					loading={$delayed}
					loadingText={canAutoExecute() ? "Signing..." : "Tabling..."}
					disabled={$submitting ||
						(isTaxProposal && (!$formData.taxType || !$formData.taxRate)) ||
						(isBorderControlProposal && !$formData.borderStatus) ||
						(isWarProposal && !$formData.targetStateId) ||
						(isExploitationProposal &&
							(!$formData.exploitationPolicy || $formData.exploitationPolicy === data.exploitationPolicy)) ||
						(isSalaryProposal && $formData.salaryAmount == null) ||
						(isMartialLawProposal && !!data.martialLawUntil && new Date(data.martialLawUntil) > new Date()) ||
						(isBuildingProposal && (!$formData.regionId || blocked || (canAutoExecute() && !canAfford())))}
				>
					{canAutoExecute() ? "Sign into Law" : "Table the Bill"}
				</Button>
			</div>
		</div>
	</form>
</PageContainer>
