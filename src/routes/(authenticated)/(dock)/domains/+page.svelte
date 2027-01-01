<!-- src/routes/(authenticated)/(dock)/domains/+page.svelte -->
<!-- Joint command console: a one-line jump nav, then compact panels for
     logistics, trade, sea, space, cyber and the shadow economy. Leaders see
     the order forms; citizens can still run smuggling cargo. -->
<script lang="ts">
	import FluentVehicleTruckProfile20Regular from "~icons/fluent/vehicle-truck-profile-20-regular";
	import FluentVehicleShip20Regular from "~icons/fluent/vehicle-ship-20-regular";
	import FluentAirplane20Regular from "~icons/fluent/airplane-20-regular";
	import FluentBrainCircuit20Regular from "~icons/fluent/brain-circuit-20-regular";
	import FluentPlanet20Regular from "~icons/fluent/planet-20-regular";
	import FluentCheckmarkCircle20Regular from "~icons/fluent/checkmark-circle-20-regular";
	import FluentWarning20Regular from "~icons/fluent/warning-20-regular";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import FormError from "#lib/component/FormError.svelte";
	import LogisticsPanel from "./LogisticsPanel.svelte";
	import TradePanel from "./TradePanel.svelte";
	import SeaPanel from "./SeaPanel.svelte";
	import SpacePanel from "./SpacePanel.svelte";
	import CyberPanel from "./CyberPanel.svelte";
	import ShadowPanel from "./ShadowPanel.svelte";
	import { pct } from "./shared";
	import FluentIncognito20Regular from "~icons/fluent/incognito-20-regular";

	const { data, form } = $props();
	const p = $derived(data.planner);
	const targets = $derived(p?.targets ?? []);

	// The joint picture: one jump link per domain panel below.
	const picture = $derived.by(() => {
		if (!p) return [];
		return [
			{ href: "#logistics", label: "Land", icon: FluentVehicleTruckProfile20Regular },
			{ href: "#sea", label: "Sea", icon: FluentVehicleShip20Regular },
			{ href: "#trade", label: "Air & trade", icon: FluentAirplane20Regular },
			{ href: "#space", label: "Space", icon: FluentPlanet20Regular },
			{ href: "#cyber", label: "Cyber", icon: FluentBrainCircuit20Regular },
			{ href: "#shadow", label: "Shadow", icon: FluentIncognito20Regular }
		];
	});

	// Things that need a leader's attention, shown in the side rail.
	const alerts = $derived.by(() => {
		if (!p) return [];
		const out: string[] = [];
		for (const b of p.blockades) out.push(`Blockade by ${b.blockader} at ${b.strength}% strength`);
		if (p.supply.worst < 0.5) out.push(`A region is down to ${pct(p.supply.worst)}% supply`);
		if (p.autonomy.shortage > 0)
			out.push(`${p.autonomy.shortage} strategic input${p.autonomy.shortage === 1 ? " is" : "s are"} unsourced`);
		if (p.trade.factors.sea < 1) out.push(`Sea freight throttled to ${pct(p.trade.factors.sea)}%`);
		if (p.trade.factors.air < 1) out.push(`Air freight throttled to ${pct(p.trade.factors.air)}%`);
		for (const s of p.satellites.filter((s) => s.status === "damaged")) out.push(`${s.name} damaged (${s.health}%)`);
		return out;
	});

	const lastMessage = $derived(form && "message" in form && form.message ? String(form.message) : null);
	const lastError = $derived(form && "error" in form && form.error ? String(form.error) : null);
</script>

<PageContainer maxWidth="6xl">
	<PageHeader
		kicker="J3 · Joint command"
		title="Domains"
		icon={FluentPlanet20Regular}
		subtitle="Supply, trade, sea, space and cyber{data.state ? ` for ${data.state.name}` : ''} at a glance."
	/>
	<FormError message={lastError} class="" />

	{#if lastMessage}
		<p class="animate-rise-in flex items-start gap-2 text-sm text-positive-fg" role="status">
			<FluentCheckmarkCircle20Regular class="mt-0.5 size-4 shrink-0" />{lastMessage}
		</p>
	{/if}

	{#if !data.state}
		<div class="panel p-6 text-sm text-fg-muted">Settle in a state to see its command picture.</div>
	{:else}
		{#if p}
			<nav class="panel overflow-hidden" aria-label="Joint picture">
				<div
					class="flex items-center justify-between gap-2 border-b border-line/15 bg-surface-5/50 px-3 py-1.5 font-mono text-[9px] tracking-[0.2em] text-fg-faint uppercase"
				>
					<span>Joint picture · J3</span>
					<span class="data">{data.state.name}</span>
				</div>
				<div class="grid grid-cols-2 gap-px bg-line/12 sm:grid-cols-3 lg:grid-cols-6 [&>*]:bg-surface-4">
					{#each picture as item (item.href)}
						<a
							href={item.href}
							class="group flex items-center gap-1.5 px-2.5 py-2 font-mono text-[9px] tracking-[0.16em] text-fg-muted uppercase transition-colors hover:bg-surface-5 hover:text-fg"
						>
							<item.icon class="size-3.5 shrink-0" />{item.label}
						</a>
					{/each}
				</div>
			</nav>
		{/if}

		<div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
			<div class="min-w-0 space-y-4">
				{#if p}
					<LogisticsPanel {p} />
					<TradePanel {p} {targets} />
					<SeaPanel {p} {targets} />
					<SpacePanel {p} {targets} />
				{:else}
					<div class="panel p-4 text-sm text-fg-muted">
						The command picture is for the president and the defence, economy and foreign ministers.
					</div>
				{/if}
			</div>

			<aside class="min-w-0 space-y-4">
				{#if p}
					{#if alerts.length}
						<section class="panel p-4" aria-labelledby="alerts-title">
							<h2 id="alerts-title" class="section-title mb-2">
								<FluentWarning20Regular class="size-4" />Alerts
							</h2>
							{#if alerts.length}
								<ul class="space-y-1.5 text-xs">
									{#each alerts as a (a)}
										<li class="flex items-start gap-2 text-warning">
											<span class="mt-1.5 size-1.5 shrink-0 rounded-full bg-warning"></span>{a}
										</li>
									{/each}
								</ul>
							{:else}
								<p class="flex items-center gap-2 text-xs text-positive-fg">
									<FluentCheckmarkCircle20Regular class="size-4" />All domains nominal.
								</p>
							{/if}
						</section>
					{/if}
					<CyberPanel {p} />
				{/if}
				{#if data.civilian}<ShadowPanel {p} civilian={data.civilian} {targets} />{/if}
			</aside>
		</div>
	{/if}
</PageContainer>
