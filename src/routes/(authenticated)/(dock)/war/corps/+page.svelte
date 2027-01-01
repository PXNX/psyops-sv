<!-- src/routes/(authenticated)/(dock)/war/corps/+page.svelte -->
<!-- The officer corps and its formations: every commander with level, traits,
     wounds and post, the formations with their strength, organisation and
     readiness, the academy queue, and (for the president or defence minister)
     postings. -->
<script lang="ts">
	import { enhance } from "$app/forms";
	import type { SubmitFunction } from "$app/forms";
	import { onMount } from "svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import CommanderPortrait from "#lib/component/CommanderPortrait.svelte";
	import CommanderRankBadge from "#lib/component/CommanderRankBadge.svelte";
	import ResourceRequirements from "#lib/component/ResourceRequirements.svelte";
	import { Badge, Button, SearchSelect } from "#lib/component/ui/index.js";
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import { formatDate, getRegionName } from "#lib/utils/formatting.js";
	import {
		COMMANDER_MAX_LEVEL,
		COMMANDER_MEDALS,
		COMMANDER_MEDAL_RULES,
		commanderMedalRibbon,
		type CommanderMedalId
	} from "#lib/config/index.js";
	import FluentRibbonStar20Filled from "~icons/fluent/ribbon-star-20-filled";
	import FluentHatGraduation20Regular from "~icons/fluent/hat-graduation-20-regular";
	import FluentPerson20Filled from "~icons/fluent/person-20-filled";
	import FluentHeart20Filled from "~icons/fluent/heart-20-filled";
	import FluentTarget20Regular from "~icons/fluent/target-20-regular";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentDismiss12Filled from "~icons/fluent/dismiss-12-filled";
	import FluentMap20Filled from "~icons/fluent/map-20-filled";
	import FluentGrid20Filled from "~icons/fluent/grid-20-filled";
	import FluentAirplane20Filled from "~icons/fluent/airplane-20-filled";
	import FluentVehicleShip20Filled from "~icons/fluent/vehicle-ship-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";

	const { data } = $props();

	type Formation = (typeof data.formations)[number];

	let now = $state(Date.now());
	onMount(() => {
		const timer = setInterval(() => (now = Date.now()), 60_000);
		return () => clearInterval(timer);
	});

	let trainingBusy = $state(false);
	let assignBusy = $state(false);
	let commendBusy = $state(false);
	let target = $state("");
	let commanderId = $state("");

	const medalInfo = (id: string) => COMMANDER_MEDALS[id as CommanderMedalId] ?? null;
	const medalCount = $derived(data.officers.reduce((sum, officer) => sum + officer.medals.length, 0));

	function act(setBusy: (busy: boolean) => void, after?: () => void): SubmitFunction {
		return () => {
			setBusy(true);
			return async ({ update, result }) => {
				await update();
				setBusy(false);
				if (result.type === "success") after?.();
				else toastResult(result);
			};
		};
	}

	const commanderItems = $derived(
		data.officers
			.filter((officer) => officer.alive)
			.map((officer) => ({
				id: officer.id,
				name: officer.name,
				hint: `Level ${officer.progress.level}${
					officer.posts.length ? ` · ${officer.posts.map((post) => post.name).join(", ")}` : " · unassigned"
				}`
			}))
	);
	const targetItems = $derived(
		data.targets.map((post) => ({
			id: post.id,
			name: post.name,
			hint: `${post.hint} · ${post.commanderId ? "commanded" : "vacant"}`
		}))
	);

	const commanderName = (id: number | null) =>
		id == null ? null : (data.officers.find((officer) => officer.id === id)?.name ?? "Unknown");

	function courseProgress(course: { createdAt: Date | string; completesAt: Date | string }): number {
		const start = new Date(course.createdAt).getTime();
		const end = new Date(course.completesAt).getTime();
		if (end <= start) return 100;
		return Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100));
	}

	function timeLeft(end: Date | string | null): string {
		if (!end) return "";
		const diff = new Date(end).getTime() - now;
		if (diff <= 0) return "Ready";
		const hours = Math.floor(diff / 3_600_000);
		const minutes = Math.floor((diff % 3_600_000) / 60_000);
		return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
	}

	// Readiness colour ramp shared by the formation cards and the posting list.
	const readinessBar = (value: number) => (value >= 70 ? "bg-positive" : value >= 40 ? "bg-primary" : "bg-hostile");
	const readinessTone = (value: number) =>
		value >= 70 ? "progress-success" : value >= 40 ? "progress-primary" : "progress-error";
	const readinessText = (value: number) =>
		value >= 70 ? "text-positive-fg" : value >= 40 ? "text-primary-fg" : "text-hostile-fg";

	/** Where a formation is: the regions of its units, or a fleet's sea sectors. */
	function stationLabel(formation: Formation): string {
		if (formation.regionIds.length) {
			const names = formation.regionIds.slice(0, 2).map((id) => getRegionName(id));
			return `${names.join(", ")}${formation.regionIds.length > 2 ? ` +${formation.regionIds.length - 2}` : ""}`;
		}
		if (formation.sectors.length) return `Sector ${formation.sectors.join(", ")}`;
		return formation.kind === "fleet" ? "Open sea" : "No region";
	}
</script>

<PageContainer maxWidth="5xl">
	<PageHeader
		title="Officer corps"
		subtitle={data.hasState
			? `${data.stateName} · ${data.stats.alive} ${data.stats.alive === 1 ? "officer" : "officers"} on strength`
			: "No state"}
		icon={FluentHatGraduation20Regular}
		backHref="/war"
		backLabel="War room"
	>
		{#snippet actions()}
			<Button href="/training" variant="secondary" icon={FluentPerson20Filled}>Forces</Button>
		{/snippet}
	</PageHeader>

	{#if !data.hasState}
		<EmptyState
			icon={FluentMap20Filled}
			title="No state, no corps"
			subtitle="An officer corps belongs to a state. Head to the map and join or found one first."
		>
			{#snippet actions()}
				<Button href="/map" variant="primary" icon={FluentMap20Filled}>Open the map</Button>
			{/snippet}
		</EmptyState>
	{:else}
		<section class="panel overflow-hidden rounded-sm" aria-label="Corps status">
			<div
				class="flex items-center justify-between gap-2 border-b border-line/15 bg-surface-5/50 px-3 py-1.5 font-mono text-[9px] tracking-[0.2em] text-fg-faint uppercase"
			>
				<span>Corps board · J3</span>
				<span class="data">
					{data.stats.alive} officers · {data.formationStats.formations} formations
				</span>
			</div>
			<dl class="grid grid-cols-2 gap-px bg-line/12 sm:grid-cols-4 [&>*]:bg-surface-4">
				<div class="px-3 py-2.5">
					<dt class="text-[10px] font-semibold tracking-[0.12em] text-fg-muted uppercase">Officers</dt>
					<dd class="data mt-1 text-2xl leading-none font-bold text-fg">
						{data.stats.alive}<span class="text-sm font-normal text-fg-faint"> / {data.stats.total}</span>
					</dd>
				</div>
				<div class="px-3 py-2.5">
					<dt class="text-[10px] font-semibold tracking-[0.12em] text-fg-muted uppercase">Average level</dt>
					<dd class="data mt-1 text-2xl leading-none font-bold text-fg">{data.stats.averageLevel}</dd>
				</div>
				<div class="px-3 py-2.5">
					<dt class="text-[10px] font-semibold tracking-[0.12em] text-fg-muted uppercase">Assigned</dt>
					<dd class="data mt-1 text-2xl leading-none font-bold {data.stats.assigned ? 'text-friendly-fg' : 'text-fg'}">
						{data.stats.assigned}
						<span class="text-sm font-normal text-fg-faint"> · {data.stats.unassigned} free</span>
					</dd>
				</div>
				<div class="px-3 py-2.5">
					<dt class="text-[10px] font-semibold tracking-[0.12em] text-fg-muted uppercase">Wounded</dt>
					<dd class="data mt-1 text-2xl leading-none font-bold {data.stats.wounded ? 'text-hostile-fg' : 'text-fg'}">
						{data.stats.wounded}
						{#if data.stats.killed}<span class="text-sm font-normal text-fg-faint">
								· {data.stats.killed} lost</span
							>{/if}
					</dd>
				</div>
				<div class="px-3 py-2.5">
					<dt class="text-[10px] font-semibold tracking-[0.12em] text-fg-muted uppercase">Formations</dt>
					<dd class="data mt-1 text-2xl leading-none font-bold text-fg">{data.formationStats.formations}</dd>
				</div>
				<div class="px-3 py-2.5">
					<dt class="text-[10px] font-semibold tracking-[0.12em] text-fg-muted uppercase">Under command</dt>
					<dd class="data mt-1 text-2xl leading-none font-bold text-fg">
						{data.formationStats.commanded}<span class="text-sm font-normal text-fg-faint">
							/ {data.formationStats.formations}</span
						>
					</dd>
				</div>
				<div class="px-3 py-2.5">
					<dt class="text-[10px] font-semibold tracking-[0.12em] text-fg-muted uppercase">Units &amp; hulls</dt>
					<dd class="data mt-1 text-2xl leading-none font-bold text-fg">
						{data.formationStats.units}<span class="text-sm font-normal text-fg-faint">
							· {data.formationStats.regions} reg</span
						>
					</dd>
				</div>
				<div class="px-3 py-2.5">
					<dt class="text-[10px] font-semibold tracking-[0.12em] text-fg-muted uppercase">Avg readiness</dt>
					<dd class="data mt-1 text-2xl leading-none font-bold {readinessText(data.formationStats.readiness)}">
						{data.formationStats.readiness}%
					</dd>
				</div>
			</dl>
		</section>

		<!-- Formations -->
		<section class="space-y-2">
			<h2 class="section-title">
				<FluentGrid20Filled class="size-4" /> Formations
				<span class="ml-auto text-xs font-normal normal-case tracking-normal text-fg-muted">
					{data.formations.length} under the corps
				</span>
			</h2>
			{#if data.formations.length}
				<ul class="grid gap-3 sm:grid-cols-2 rise-stagger">
					{#each data.formations as formation (formation.id)}
						<li class="panel space-y-2.5 rounded-sm p-3 sm:p-4">
							<div class="flex items-start gap-2.5">
								<span
									class="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-sm border border-line/20 bg-surface-2 text-fg-soft"
								>
									{#if formation.kind === "fleet"}
										<FluentVehicleShip20Filled class="size-4" />
									{:else if formation.kind === "airgroup"}
										<FluentAirplane20Filled class="size-4" />
									{:else}
										<FluentPeople20Filled class="size-4" />
									{/if}
								</span>
								<div class="min-w-0 flex-1">
									<div class="flex flex-wrap items-center gap-1.5">
										<p class="truncate font-semibold text-fg">{formation.name}</p>
										<Badge tone="neutral" size="xs" class="capitalize">{formation.kind}</Badge>
										{#if formation.training}
											<Badge tone="amber" size="xs">{formation.training} training</Badge>
										{/if}
									</div>
									<p class="truncate text-[11px] text-fg-muted">
										{formation.commanderName ?? "No commander"} · {data.stateName}
									</p>
									<p class="truncate text-[11px] text-fg-faint">{stationLabel(formation)}</p>
								</div>
								<span class="shrink-0 font-mono text-sm font-bold {readinessText(formation.readiness)}">
									{formation.readiness}%
								</span>
							</div>

							<div class="grid grid-cols-3 gap-1.5 text-center">
								<div class="panel-muted rounded-sm px-1.5 py-1">
									<p class="text-[9px] uppercase tracking-wide text-fg-muted">Strength</p>
									<p class="font-mono text-xs text-fg">{formation.strength}%</p>
								</div>
								<div class="panel-muted rounded-sm px-1.5 py-1">
									<p class="text-[9px] uppercase tracking-wide text-fg-muted">Org</p>
									<p class="font-mono text-xs text-fg">
										{formation.organisation === null ? "–" : `${formation.organisation}%`}
									</p>
								</div>
								<div class="panel-muted rounded-sm px-1.5 py-1">
									<p class="text-[9px] uppercase tracking-wide text-fg-muted capitalize">
										{formation.supplyLabel}
									</p>
									<p class="font-mono text-xs text-fg">{formation.supply}%</p>
								</div>
							</div>

							<div class="flex items-center gap-2">
								<progress
									class="progress {readinessTone(formation.readiness)} h-1.5 flex-1"
									max={100}
									value={formation.readiness}
									aria-label="Formation readiness"
								></progress>
								<span class="shrink-0 text-[10px] text-fg-muted">
									{formation.unitCount}
									{formation.unitLabel}
								</span>
							</div>
						</li>
					{/each}
				</ul>
			{:else}
				<EmptyState
					icon={FluentGrid20Filled}
					title="No formations yet"
					subtitle="A corps is its formations: a division, an airgroup or a fleet, each led by one commander. Form one on the Forces page."
				>
					{#snippet actions()}
						<Button href="/training" variant="secondary" icon={FluentShield20Filled}>Open Forces</Button>
					{/snippet}
				</EmptyState>
			{/if}
		</section>

		<!-- Roster -->
		<section class="space-y-2">
			<h2 class="section-title">
				<FluentPerson20Filled class="size-4" /> Commanders
				<span class="ml-auto text-xs font-normal normal-case tracking-normal text-fg-muted">
					{data.officers.length} on the rolls · {medalCount} decorations
				</span>
			</h2>
			{#if data.officers.length}
				<ul class="grid gap-3 sm:grid-cols-2 rise-stagger">
					{#each data.officers as officer (officer.id)}
						<li class="panel space-y-2.5 rounded-sm p-3 sm:p-4">
							<div class="flex items-start gap-3">
								<CommanderPortrait seed={officer.portrait} alive={officer.alive} size={44} />
								<div class="min-w-0 flex-1">
									<div class="flex flex-wrap items-center gap-1.5">
										<p class="truncate font-semibold text-fg">{officer.name}{officer.alive ? "" : " †"}</p>
										<CommanderRankBadge rank={officer.rank} size="xs" />
										<Badge tone={officer.alive ? "neutral" : "red"} size="xs">
											L{officer.progress.level}
										</Badge>
										{#if !officer.alive}
											<Badge tone="red" size="xs">Killed</Badge>
										{:else if officer.health < 100}
											<Badge tone="red" size="xs">Wounded</Badge>
										{/if}
									</div>
									<p class="text-[11px] text-fg-muted">Commissioned {formatDate(officer.graduatedAt)}</p>
								</div>
							</div>

							<div>
								<div class="mb-1 flex justify-between gap-2 text-[10px] uppercase tracking-wide text-fg-muted">
									<span>Promotion</span>
									<span class="truncate font-mono text-fg-body">
										{#if officer.promotion.next}
											{officer.promotion.into} / {officer.promotion.needed} XP → {officer.promotion.next.label}
										{:else}
											{officer.rank.label} · highest rank
										{/if}
									</span>
								</div>
								<progress
									class="progress-fill progress-glide progress-fill-calm h-1.5 w-full overflow-hidden rounded-full bg-surface-0 ring-1 ring-line/10"
									value={officer.promotion.percent}
									max={100}
									aria-label="Promotion progress"
								></progress>
								<p class="mt-1 text-[10px] text-fg-faint">
									{officer.progress.level >= COMMANDER_MAX_LEVEL
										? "Maximum experience reached."
										: `${officer.progress.into} / ${officer.progress.needed} XP in level ${officer.progress.level}.`}
								</p>
							</div>

							<div class="flex items-center gap-2 text-[11px] text-fg-muted">
								<FluentHeart20Filled class="size-3.5 {officer.health < 50 ? 'text-hostile' : 'text-positive'}" />
								<div class="h-1 flex-1 overflow-hidden rounded-full bg-surface-0">
									<div
										class="h-full rounded-full {officer.health < 50 ? 'bg-hostile' : 'bg-positive'}"
										style:width="{officer.health}%"
									></div>
								</div>
								<span class="font-mono">{officer.health} hp</span>
							</div>

							<div class="flex flex-wrap gap-1">
								{#each officer.traits as trait (trait.id)}
									<span
										class="cursor-help rounded-sm border border-line/25 bg-surface-2 px-1.5 py-0.5 text-[10px] text-fg-soft"
										title={trait.description}
									>
										{trait.label}
									</span>
								{:else}
									<span class="text-[10px] text-fg-faint">No traits</span>
								{/each}
							</div>

							<!-- Decorations: ribbons with the citation on hover, and a list for touch. -->
							<div class="space-y-1.5 border-t border-line/10 pt-2">
								<div class="flex flex-wrap items-center gap-1.5">
									{#each officer.medals as medal, i (medal.id)}
										{const info = $derived(medalInfo(medal.medal))}
										<span
											class="medal-ribbon"
											style:background={commanderMedalRibbon(medal.medal)}
											style:animation-delay="{Math.min(i, 8) * 45}ms"
											role="img"
											aria-label="{info?.label ?? medal.medal}: {medal.citation}"
											title="{info?.label ?? medal.medal} · {formatDate(medal.awardedAt)}: {medal.citation}"
										></span>
									{:else}
										<span class="text-[10px] text-fg-faint">No decorations</span>
									{/each}
								</div>
								{#if officer.medals.length}
									<details class="group">
										<summary
											class="tap-target cursor-pointer list-none text-[10px] text-fg-muted transition-colors hover:text-fg"
										>
											Citations ({officer.medals.length})
										</summary>
										<ul class="mt-1 space-y-1">
											{#each officer.medals as medal (medal.id)}
												{const info = $derived(medalInfo(medal.medal))}
												<li class="rounded-sm border border-line/15 bg-surface-1/60 px-2 py-1 text-[10px] leading-snug">
													<span class="font-semibold text-fg-soft">{info?.label ?? medal.medal}</span>
													<span class="text-fg-faint">
														· {formatDate(medal.awardedAt)}
														{medal.battleId ? ` · battle #${medal.battleId}` : ""}
														{medal.missionRef ? ` · ${medal.missionRef}` : ""}
													</span>
													<p class="text-fg-muted">{medal.citation}</p>
												</li>
											{/each}
										</ul>
									</details>
								{/if}
							</div>

							<div class="flex flex-wrap items-center gap-1 border-t border-line/10 pt-2">
								{#each officer.posts as post (post.kind + post.id)}
									<span
										class="inline-flex items-center gap-1 rounded-sm border border-friendly/30 bg-friendly-bg/15 px-1.5 py-0.5 text-[10px] text-friendly-fg"
									>
										<span class="max-w-32 truncate">{post.name}</span>
										<span class="text-fg-muted">· {post.kind}</span>
										{#if post.readiness !== null}
											<span class="inline-flex h-1 w-8 overflow-hidden rounded-full bg-surface-0">
												<span class="{readinessBar(post.readiness ?? 0)} h-full" style:width="{post.readiness ?? 0}%"
												></span>
											</span>
											<span class="font-mono {readinessText(post.readiness ?? 0)}">{post.readiness}%</span>
										{/if}
									</span>
								{:else}
									<Badge tone="neutral" size="xs">Unassigned</Badge>
								{/each}
							</div>

							<!-- Personal commendation: one per commander per week. -->
							{#if data.canCommend && officer.alive}
								{#if officer.nextCommendationAt && new Date(officer.nextCommendationAt) > new Date(now)}
									<p class="text-[10px] text-fg-faint">
										Next commendation possible {formatDate(officer.nextCommendationAt)}
									</p>
								{:else}
									<details class="group border-t border-line/10 pt-2">
										<summary
											class="tap-target flex cursor-pointer list-none items-center gap-1 text-[10px] text-fg-muted transition-colors hover:text-fg"
										>
											<FluentRibbonStar20Filled class="size-3" /> Commend this commander
										</summary>
										<form
											method="POST"
											action="?/commend"
											use:enhance={act((busy) => (commendBusy = busy))}
											class="mt-1.5 space-y-1.5"
										>
											<input type="hidden" name="commanderId" value={officer.id} />
											<textarea
												name="citation"
												rows="2"
												required
												aria-label="Commendation citation"
												minlength={COMMANDER_MEDAL_RULES.commendationCitationMin}
												maxlength={COMMANDER_MEDAL_RULES.commendationCitationMax}
												placeholder="Citation: what did they do?"
												class="field-control w-full px-2 py-1.5 text-xs"></textarea>
											<Button
												type="submit"
												size="xs"
												variant="soft-purple"
												icon={FluentRibbonStar20Filled}
												loading={commendBusy}
											>
												Award Order of Merit
											</Button>
										</form>
									</details>
								{/if}
							{/if}
						</li>
					{/each}
				</ul>
			{:else}
				<EmptyState
					icon={FluentHatGraduation20Regular}
					title="No commanders yet"
					subtitle="The academy below graduates the first officer in a day, then they can lead a fleet, airgroup or division."
				/>
			{/if}
		</section>

		<!-- Postings and academy -->
		<div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
			<!-- Postings -->
			<section class="panel space-y-3 rounded-sm p-4 sm:p-5">
				<h2 class="section-title">
					<FluentTarget20Regular class="size-4" /> Posts
					<span class="ml-auto text-xs font-normal normal-case tracking-normal text-fg-muted">
						{data.targets.length} slots
					</span>
				</h2>

				{#if data.canCommand && data.targets.length}
					<form
						method="POST"
						action="?/assign"
						use:enhance={act(
							(busy) => (assignBusy = busy),
							() => (commanderId = "")
						)}
						class="grid gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end"
					>
						<div>
							<label
								for="corps-target"
								class="mb-1 block text-[10px] font-semibold tracking-[0.14em] text-fg-faint uppercase"
							>
								Unit
							</label>
							<SearchSelect
								name="target"
								items={targetItems}
								bind:value={target}
								placeholder="Pick a fleet, airgroup or division…"
								searchPlaceholder="Search posts…"
								empty="No unit matches."
								id="corps-target"
							/>
						</div>
						<div>
							<label
								for="corps-commander"
								class="mb-1 block text-[10px] font-semibold tracking-[0.14em] text-fg-faint uppercase"
							>
								Commander
							</label>
							<SearchSelect
								name="commanderId"
								items={commanderItems}
								bind:value={commanderId}
								placeholder="Pick a commander…"
								searchPlaceholder="Search commanders…"
								empty="No living commander matches."
								id="corps-commander"
							/>
						</div>
						<Button
							type="submit"
							variant="primary"
							icon={FluentCheckmark20Filled}
							disabled={assignBusy || !target}
							loading={assignBusy}
						>
							Assign
						</Button>
					</form>
				{:else if !data.targets.length}
					<p class="text-sm text-fg-muted">
						No fleets or formations yet. Form one on the Forces page, then post a commander here.
					</p>
				{/if}

				{#if data.targets.length}
					<ul class="divide-y divide-line/10">
						{#each data.targets as post (post.id)}
							{const holder = $derived(commanderName(post.commanderId))}
							<li class="flex flex-wrap items-center gap-2 py-2">
								<span class="min-w-0 w-full truncate text-sm text-fg sm:w-auto sm:flex-1">{post.name}</span>
								<Badge tone="neutral" size="xs">{post.kind}</Badge>
								<span class="flex items-center gap-1.5 text-[10px] text-fg-muted">
									<span class="inline-flex h-1 w-14 overflow-hidden rounded-full bg-surface-0">
										<span class="{readinessBar(post.readiness)} h-full" style:width="{post.readiness}%"></span>
									</span>
									<span class="font-mono {readinessText(post.readiness)}">{post.readiness}%</span>
									<span class="text-fg-faint">{post.unitCount} {post.unitLabel}</span>
								</span>
								{#if holder}
									<span class="text-xs text-fg-soft">{holder}</span>
									{#if data.canCommand}
										<form method="POST" action="?/assign" use:enhance={act((busy) => (assignBusy = busy))}>
											<input type="hidden" name="target" value={post.id} />
											<input type="hidden" name="commanderId" value="" />
											<Button
												type="submit"
												size="xs"
												variant="ghost"
												icon={FluentDismiss12Filled}
												disabled={assignBusy}
											>
												Release
											</Button>
										</form>
									{/if}
								{:else}
									<span class="text-xs text-fg-faint">Vacant</span>
								{/if}
							</li>
						{/each}
					</ul>
				{/if}
			</section>

			<!-- Academy -->
			<section class="panel space-y-3 rounded-sm p-4 sm:p-5">
				<h2 class="section-title">
					<FluentHatGraduation20Regular class="size-4" /> Officer academy
					{#if data.courses.length}<Badge tone="amber" size="xs">{data.courses.length} cadets</Badge>{/if}
				</h2>
				{#if data.courses.length}
					<ul class="space-y-2 rise-stagger">
						{#each data.courses as course (course.id)}
							<li class="panel-muted rounded-sm p-2.5">
								<div class="flex items-center justify-between gap-2 text-xs">
									<span class="text-fg-soft">Cadet course</span>
									<span class="font-mono text-primary-fg">{timeLeft(course.completesAt)}</span>
								</div>
								<progress
									class="progress-fill progress-glide progress-fill-calm mt-1.5 block h-1.5 w-full overflow-hidden rounded-full bg-surface-0 ring-1 ring-line/10"
									value={courseProgress(course)}
									max={100}
									aria-label="Cadet course progress"
								></progress>
							</li>
						{/each}
					</ul>
				{:else}
					<p class="text-sm text-fg-muted">No course running. A graduate joins the corps after 24 hours.</p>
				{/if}
				{#if data.canCommand}
					<form
						method="POST"
						action="?/startTraining"
						use:enhance={act((busy) => (trainingBusy = busy))}
						class="space-y-2"
					>
						<ResourceRequirements
							inline
							title="Academy course, paid by the state treasury"
							costs={{
								currency: data.academy.money,
								steel: data.academy.steel,
								hours: data.academy.durationHours
							}}
							available={{}}
							labels={{ hours: "course" }}
						/>
						<Button
							type="submit"
							size="sm"
							variant="secondary"
							icon={FluentHatGraduation20Regular}
							loading={trainingBusy}
						>
							Train a commander
						</Button>
					</form>
				{:else}
					<p class="text-[11px] text-fg-faint">
						Only the president or defence minister can run the academy or post commanders.
					</p>
				{/if}
			</section>
		</div>
	{/if}
</PageContainer>

<style>
	/* A ribbon as worn on a uniform: the stripe colours come from the medal
	   config, the metal frame and reveal live here. */
	.medal-ribbon {
		display: inline-block;
		height: 1rem;
		width: 1.9rem;
		border: 1px solid rgb(0 0 0 / 0.45);
		border-radius: 1px;
		box-shadow:
			inset 0 0 0 1px rgb(255 255 255 / 0.08),
			0 1px 2px rgb(0 0 0 / 0.35);
		animation: ribbon-reveal 420ms cubic-bezier(0.22, 1.3, 0.36, 1) backwards;
		transition:
			transform 150ms ease,
			box-shadow 150ms ease;
	}

	.medal-ribbon:hover {
		transform: translateY(-1px) scale(1.08);
		box-shadow:
			inset 0 0 0 1px rgb(255 255 255 / 0.14),
			0 2px 5px rgb(0 0 0 / 0.45);
	}

	@keyframes ribbon-reveal {
		from {
			opacity: 0;
			transform: scaleX(0.2);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.medal-ribbon {
			animation: none;
		}
	}
</style>
