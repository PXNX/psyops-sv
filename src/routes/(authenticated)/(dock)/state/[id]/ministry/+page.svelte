<!-- src/routes/(authenticated)/(dock)/state/[id]/ministry/+page.svelte -->
<!-- The cabinet roster: every ministry, who holds it and the desks it runs. -->
<script lang="ts">
	import type { Component } from "svelte";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentPerson20Filled from "~icons/fluent/person-20-filled";
	import FluentCrown20Filled from "~icons/fluent/crown-20-filled";
	import FluentBriefcase20Filled from "~icons/fluent/briefcase-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentCalendarClock20Filled from "~icons/fluent/calendar-clock-20-filled";
	import FluentHistory20Filled from "~icons/fluent/history-20-filled";
	import FluentLockClosed20Filled from "~icons/fluent/lock-closed-20-filled";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import FluentBeaker20Filled from "~icons/fluent/beaker-20-filled";
	import FluentHeartPulse20Filled from "~icons/fluent/heart-pulse-20-filled";
	import FluentMoney20Filled from "~icons/fluent/money-20-filled";
	import FluentFlash20Filled from "~icons/fluent/flash-20-filled";
	import FluentGlobe20Filled from "~icons/fluent/globe-20-filled";
	import FluentVehicleShip20Filled from "~icons/fluent/vehicle-ship-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentBuildingGovernment20Filled from "~icons/fluent/building-government-20-filled";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import Logo from "#lib/component/Logo.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import { Badge, badgeClass } from "#lib/component/ui/index.js";
	import { formatDate } from "#lib/utils/formatting.js";

	let { data } = $props();

	/** One fluent icon per ministry, so the roster reads the same on every screen. */
	const ministryIcons: Record<string, Component> = {
		science: FluentBeaker20Filled,
		health: FluentHeartPulse20Filled,
		economy: FluentMoney20Filled,
		energy: FluentFlash20Filled,
		foreign_affairs: FluentGlobe20Filled,
		trade: FluentVehicleShip20Filled,
		defense: FluentShield20Filled,
		interior: FluentBuildingGovernment20Filled
	};

	const portfolioIcons: Record<string, Component> = {
		science_health: FluentBeaker20Filled,
		economy_energy: FluentMoney20Filled,
		foreign_trade: FluentGlobe20Filled,
		defence_interior: FluentShield20Filled
	};

	const PORTFOLIO_ORDER = ["science_health", "economy_energy", "foreign_trade", "defence_interior"] as const;

	const groups = $derived(
		PORTFOLIO_ORDER.map((portfolio) => {
			const offices = data.offices.filter((office: any) => office.portfolio === portfolio);
			return { portfolio, label: offices[0]?.portfolioLabel ?? portfolio, offices };
		}).filter((group) => group.offices.length > 0)
	);

	const filled = $derived(data.offices.filter((office: any) => office.holder).length);
	const vacant = $derived(data.offices.length - filled);

	/** Every distinct person in office, president first then ministers. */
	const officials = $derived.by(() => {
		const byId = new Map<string, { id: string; name: string; avatar: string | null }>();
		if (data.president) {
			byId.set(data.president.userId, {
				id: data.president.userId,
				name: data.president.name,
				avatar: data.president.avatar
			});
		}
		for (const office of data.offices) {
			if (office.holder) {
				byId.set(office.holder.id, {
					id: office.holder.id,
					name: office.holder.name,
					avatar: office.holder.avatar
				});
			}
		}
		return [...byId.values()];
	});

	/** President's election and ministerial appointments, newest first. */
	const activity = $derived.by(() => {
		type Entry = { key: string; id: string; name: string; avatar: string | null; label: string; at: string };
		const entries: Entry[] = [];
		if (data.president) {
			entries.push({
				key: `president-${data.president.userId}`,
				id: data.president.userId,
				name: data.president.name,
				avatar: data.president.avatar,
				label: `Elected president · term ${data.president.term}`,
				at: data.president.electedAt
			});
		}
		for (const office of data.offices) {
			if (office.holder) {
				entries.push({
					key: office.ministry,
					id: office.holder.id,
					name: office.holder.name,
					avatar: office.holder.avatar,
					label: `${office.label} minister`,
					at: office.holder.appointedAt
				});
			}
		}
		return entries.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, 6);
	});

	const stats: { label: string; value: string | number; icon: Component; tone: string }[] = $derived([
		{
			label: "Filled",
			value: `${filled}/${data.offices.length}`,
			icon: FluentCheckmark20Filled,
			tone: "text-positive-fg"
		},
		{
			label: "Vacant",
			value: vacant,
			icon: FluentPerson20Filled,
			tone: vacant > 0 ? "text-primary-fg" : "text-fg-muted"
		},
		{ label: "Portfolios", value: groups.length, icon: FluentBriefcase20Filled, tone: "text-fg" }
	]);
</script>

<svelte:head><title>Cabinet · {data.state.name} · PsyOps</title></svelte:head>

<PageContainer maxWidth="5xl">
	<PageHeader
		documentTitle={false}
		title="Ministries"
		subtitle={data.state.name}
		icon={FluentPeople20Filled}
		backHref="/state/{data.state.id}"
		backLabel={data.state.name}
	/>

	<!-- Headline: head of state, the cabinet's arithmetic and everyone in office. -->
	<section class="panel animate-rise-in overflow-hidden rounded-sm">
		<div class="p-4 sm:p-5">
			<div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
				<div class="min-w-0">
					<p class="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.2em] text-fg-muted">
						<FluentCrown20Filled class="size-3.5 text-primary-fg" /> Head of state
					</p>
					{#if data.president}
						<div class="mt-2">
							<UserLink
								id={data.president.userId}
								name={data.president.name}
								avatar={data.president.avatar}
								size="md"
								subtitle="President · term {data.president.term} · since {formatDate(data.president.electedAt)}"
							/>
						</div>
					{:else}
						<p class="mt-2 flex items-center gap-2 text-sm text-fg-faint">
							<FluentPerson20Filled class="size-4" /> No president elected
						</p>
					{/if}
				</div>

				<dl class="grid grid-cols-3 gap-1.5 sm:min-w-64">
					{#each stats as stat (stat.label)}
						{const StatIcon = $derived(stat.icon)}
						<div class="panel-muted rounded-sm px-2.5 py-2">
							<dt class="flex items-center gap-1 text-[9px] uppercase tracking-wide text-fg-muted">
								<StatIcon class="size-3" />
								{stat.label}
							</dt>
							<dd class="mt-0.5 font-mono text-lg font-bold leading-none {stat.tone}">{stat.value}</dd>
						</div>
					{/each}
				</dl>
			</div>

			{#if officials.length}
				<div class="mt-4 flex items-center gap-3 border-t border-line/15 pt-3">
					<div class="flex -space-x-2">
						{#each officials.slice(0, 8) as official (official.id)}
							<a
								href="/user/{official.id}"
								title={official.name}
								class="relative rounded-full ring-2 ring-surface-4 transition-transform hover:z-10 hover:-translate-y-0.5"
							>
								<Logo
									src={official.avatar}
									alt={official.name}
									class="size-8 rounded-full"
									placeholderIcon={FluentPerson20Filled}
									placeholderGradient="from-surface-13 to-surface-6"
								/>
							</a>
						{/each}
						{#if officials.length > 8}
							<span
								class="relative flex size-8 items-center justify-center rounded-full bg-surface-6 text-[10px] font-semibold text-fg-muted ring-2 ring-surface-4"
							>
								+{officials.length - 8}
							</span>
						{/if}
					</div>
					<p class="text-xs text-fg-muted">
						{officials.length}
						{officials.length === 1 ? "official" : "officials"} in office
					</p>
				</div>
			{/if}
		</div>
	</section>

	<!-- Desk shortcuts: the whole cabinet at a glance, locked ones marked in place. -->
	<nav class="flex gap-1.5 overflow-x-auto pb-1" aria-label="Ministry desks">
		{#each data.offices as office (office.ministry)}
			{const Icon = $derived(ministryIcons[office.ministry] ?? FluentBuildingGovernment20Filled)}
			{#if office.canOpen}
				<a
					href="/state/{data.state.id}/ministry/{office.ministry}"
					class={badgeClass({
						tone: "neutral",
						size: "xs",
						class: "tap-target shrink-0 gap-1 hover:border-primary/40 hover:text-primary-fg"
					})}
				>
					<Icon class="size-3" />
					{office.label}
				</a>
			{:else}
				<span
					class={badgeClass({ tone: "neutral", size: "xs", class: "shrink-0 gap-1 opacity-55" })}
					title="Restricted to the president and portfolio minister"
				>
					<Icon class="size-3" />
					{office.label}
					<FluentLockClosed20Filled class="size-2.5" />
				</span>
			{/if}
		{/each}
	</nav>

	<div class="grid gap-4 lg:grid-cols-3">
		<!-- Ministries grouped under the portfolio that owns them. -->
		<div class="space-y-4 lg:col-span-2">
			{#each groups as group, groupIndex (group.portfolio)}
				{const PortfolioIcon = $derived(portfolioIcons[group.portfolio] ?? FluentBriefcase20Filled)}
				{const groupFilled = $derived(group.offices.filter((office: any) => office.holder).length)}
				<section class="animate-rise-in" style="--rise-delay: {groupIndex * 60}ms">
					<div class="mb-2 flex items-center justify-between gap-2">
						<h2 class="section-title">
							<PortfolioIcon class="size-4 text-primary-fg" />
							{group.label}
						</h2>
						<span class="font-mono text-[10px] text-fg-faint">
							{groupFilled}/{group.offices.length} filled
						</span>
					</div>
					<div class="grid gap-2 sm:grid-cols-2">
						{#each group.offices as office (office.ministry)}
							{const Icon = $derived(ministryIcons[office.ministry] ?? FluentBuildingGovernment20Filled)}
							<div
								class="panel flex flex-col rounded-sm p-3 {office.canOpen
									? 'transition-colors hover:border-primary/50'
									: ''}"
							>
								{#if office.canOpen}
									<a href="/state/{data.state.id}/ministry/{office.ministry}" class="group flex items-center gap-2">
										<span
											class="flex size-9 shrink-0 items-center justify-center rounded-sm {office.holder
												? 'bg-surface-6 text-primary-fg'
												: 'border border-dashed border-line/25 text-fg-faint'}"
										>
											<Icon class="size-4" />
										</span>
										<div class="min-w-0 flex-1">
											<h3 class="truncate text-sm font-semibold text-fg transition-colors group-hover:text-primary-fg">
												{office.label}
											</h3>
											<p class="line-clamp-2 text-[11px] leading-snug text-fg-muted">{office.blurb}</p>
										</div>
										<FluentChevronRight20Filled class="size-4 shrink-0 text-fg-muted" />
									</a>
								{:else}
									<div class="flex items-center gap-2">
										<span
											class="flex size-9 shrink-0 items-center justify-center rounded-sm {office.holder
												? 'bg-surface-6 text-primary-fg'
												: 'border border-dashed border-line/25 text-fg-faint'}"
										>
											<Icon class="size-4" />
										</span>
										<div class="min-w-0 flex-1">
											<h3 class="truncate text-sm font-semibold text-fg">{office.label}</h3>
											<p class="line-clamp-2 text-[11px] leading-snug text-fg-muted">{office.blurb}</p>
										</div>
										<FluentLockClosed20Filled class="size-3.5 shrink-0 text-fg-faint" />
									</div>
								{/if}

								<div class="mt-3 flex items-center gap-2 border-t border-line/15 pt-2">
									{#if office.holder}
										<UserLink
											id={office.holder.id}
											name={office.holder.name}
											avatar={office.holder.avatar}
											size="xs"
											subtitle="Since {formatDate(office.holder.appointedAt)}"
											class="min-w-0 flex-1"
										/>
									{:else}
										<span class="flex flex-1 items-center gap-1.5 text-xs text-fg-faint">
											<FluentPerson20Filled class="size-3.5" /> Vacant
										</span>
										<Badge tone="neutral" size="xs">No minister</Badge>
									{/if}
								</div>
							</div>
						{/each}
					</div>
				</section>
			{/each}
		</div>

		<!-- Recent appointments: the only dated events the cabinet exposes. -->
		<aside class="animate-rise-in" style="--rise-delay: 120ms">
			<section class="panel rounded-sm p-4">
				<h2 class="section-title">
					<FluentHistory20Filled class="size-4 text-primary-fg" /> Recent appointments
				</h2>
				{#if activity.length}
					<ol class="mt-3 space-y-3">
						{#each activity as entry (entry.key)}
							<li class="flex items-center gap-2">
								<UserLink
									id={entry.id}
									name={entry.name}
									avatar={entry.avatar}
									size="xs"
									subtitle={entry.label}
									class="min-w-0 flex-1"
								/>
								<time datetime={entry.at} class="shrink-0 font-mono text-[10px] tabular-nums text-fg-faint">
									{formatDate(entry.at)}
								</time>
							</li>
						{/each}
					</ol>
				{:else}
					<p class="mt-3 flex items-center gap-2 text-sm text-fg-muted">
						<FluentCalendarClock20Filled class="size-4 text-fg-faint" />
						Nothing to report yet.
					</p>
				{/if}
			</section>
		</aside>
	</div>
</PageContainer>
