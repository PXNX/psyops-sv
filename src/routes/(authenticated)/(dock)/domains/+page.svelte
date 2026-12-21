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
	import LogisticsPanel from "./LogisticsPanel.svelte";
	import TradePanel from "./TradePanel.svelte";
	import SeaPanel from "./SeaPanel.svelte";
	import SpacePanel from "./SpacePanel.svelte";
	import CyberPanel from "./CyberPanel.svelte";
	import ShadowPanel from "./ShadowPanel.svelte";
	import { pct } from "./shared";
	import { AI_MAX_LEVEL } from "#lib/config/index.js";
	import FluentIncognito20Regular from "~icons/fluent/incognito-20-regular";

	const { data, form } = $props();
	import FormError from "#lib/component/FormError.svelte";
	const p = $derived(data.planner);
	const targets = $derived(p?.targets ?? []);

	// The joint picture: one instrument per domain, each a jump link to its
	// panel below. Values reuse exactly what the panels read.
	const picture = $derived.by(() => {
		if (!p) return [];
		const sats = p.satellites.filter((s) => s.status !== "destroyed").length;
		const freight = Math.min(p.trade.factors.sea, p.trade.factors.air);
		return [
			{
				href: "#logistics",
				label: "Land",
				icon: FluentVehicleTruckProfile20Regular,
				value: pct(p.supply.average),
				unit: "supply",
				fill: p.supply.average * 100,
				bar: "bg-positive",
				tone: p.supply.average < 0.5 ? "text-hostile-fg" : "text-fg"
			},
			{
				href: "#sea",
				label: "Sea",
				icon: FluentVehicleShip20Regular,
				value: p.seaControl,
				unit: "control",
				fill: Math.min(100, p.seaControl),
				bar: "bg-friendly",
				tone: "text-fg"
			},
			{
				href: "#trade",
				label: "Air & trade",
				icon: FluentAirplane20Regular,
				value: pct(freight),
				unit: "freight",
				fill: freight * 100,
				bar: "bg-accent",
				tone: freight < 0.7 ? "text-warning" : "text-fg"
			},
			{
				href: "#space",
				label: "Space",
				icon: FluentPlanet20Regular,
				value: sats,
				unit: "in orbit",
				fill: Math.min(100, sats * 20),
				bar: "bg-secondary",
				tone: "text-fg"
			},
			{
				href: "#cyber",
				label: "Cyber",
				icon: FluentBrainCircuit20Regular,
				value: `L${p.ai.level}`,
				unit: "AI",
				fill: (p.ai.level / AI_MAX_LEVEL) * 100,
				bar: "bg-primary",
				tone: "text-fg"
			},
			{
				href: "#shadow",
				label: "Shadow",
				icon: FluentIncognito20Regular,
				value: p.routes.length,
				unit: "routes",
				fill: Math.min(100, p.routes.length * 20),
				bar: "bg-politics",
				tone: "text-fg"
			}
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

<svelte:head><title>Domains · PsyOps</title></svelte:head>

<PageContainer maxWidth="6xl">
	<FormError message={lastError} />
	<div class="space-y-5 py-6">
		<header class="flex flex-wrap items-end justify-between gap-3">
			<div class="min-w-0">
				<p class="section-title">J3 · Joint command</p>
				<h1 class="mt-1 text-2xl font-semibold text-fg">Domains</h1>
				<p class="mt-1 text-sm text-fg-muted">
					Supply, trade, sea, space and cyber{data.state ? ` for ${data.state.name}` : ""} at a glance.
				</p>
			</div>
		</header>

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
							<a href={item.href} class="group flex flex-col gap-1 px-2.5 py-2 transition-colors hover:bg-surface-5">
								<span class="flex items-center gap-1 font-mono text-[8px] tracking-[0.16em] text-fg-faint uppercase">
									<item.icon class="size-3" />{item.label}
								</span>
								<span class="flex items-baseline gap-1">
									<span class="data text-lg leading-none font-bold {item.tone}">{item.value}</span>
									<span class="truncate text-[9px] text-fg-muted">{item.unit}</span>
								</span>
								<span class="h-1 overflow-hidden rounded-full bg-surface-0" aria-hidden="true">
									<span class="block h-full {item.bar}" style:width="{item.fill}%"></span>
								</span>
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
						<CyberPanel {p} />
					{/if}
					{#if data.civilian}<ShadowPanel {p} civilian={data.civilian} {targets} />{/if}
				</aside>
			</div>
		{/if}
	</div>
</PageContainer>
