<!-- src/lib/component/map/StrategicMap.svelte -->
<!-- The optional MapLibre rendering of the map page: the same world-regions
     GeoJSON, filled with each state's map colour and shaded for wars. It is
     mounted only while the strategic view is toggled on, and MapLibre (JS +
     CSS) plus the GeoJSON are imported at that moment, so the command map's
     bundle stays untouched. There is no basemap: a plain dark background and
     the vector layers keep it working offline. -->
<script lang="ts">
	import { onMount } from "svelte";
	import type { GeoJSONSource, Map as MapLibreMap, MapLayerMouseEvent } from "maplibre-gl";
	import { getRegionName } from "#lib/utils/formatting.js";
	import {
		buildStrategicFeatures,
		regionIdOf,
		strategicBounds,
		type WorldRegionCollection
	} from "#lib/utils/strategic-map.js";

	interface Props {
		/** Region id → owner, as loaded by the map page. */
		regionMap: Record<number, { stateId: number | null } | undefined>;
		/** State id → map colour. */
		stateColorMap: Record<number, string | undefined>;
		/** State id → name, for the hover tooltip. */
		states: { id: number; name: string }[];
		/** The region picked in the page's shared map state. */
		selectedId?: number | null;
		/** The viewer's own state ids: faintly outlined on top. */
		ownStateIds?: number[];
		/** States at war, shaded warm (attacker) and red (defender). */
		warAttackerStateIds?: number[];
		warDefenderStateIds?: number[];
		/** A click/tap on a region lifts the pick into the page's `selectedId`. */
		onselect?: (regionId: number) => void;
	}

	let {
		regionMap,
		stateColorMap,
		states,
		selectedId = null,
		ownStateIds = [],
		warAttackerStateIds = [],
		warDefenderStateIds = [],
		onselect
	}: Props = $props();

	let container = $state<HTMLDivElement | null>(null);
	/** Set once the style has loaded and every layer exists. */
	let map = $state<MapLibreMap | null>(null);
	/** The raw world GeoJSON, kept for rebuilding the source after a reload. */
	let geo = $state<WorldRegionCollection | null>(null);
	let loading = $state(true);
	let failed = $state(false);
	let tip = $state<{ x: number; y: number; title: string; sub: string } | null>(null);

	onMount(() => {
		let disposed = false;
		let instance: MapLibreMap | null = null;
		const el = container;
		if (!el) return;
		const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		const stateName = new Map(states.map((s) => [s.id, s.name]));

		void (async () => {
			try {
				const [maplibregl, , geoAsset, workerAsset] = await Promise.all([
					import("maplibre-gl"),
					import("maplibre-gl/dist/maplibre-gl.css"),
					import("#lib/assets/world-regions.geojson?url"),
					// MapLibre derives its worker URL from import.meta.url, which
					// points at a bundled chunk in production and at Vite's
					// prebundled dep in dev - neither sits next to the worker.
					// Hand it the real, self-contained worker asset instead.
					import("maplibre-gl/dist/maplibre-gl-worker.mjs?url")
				]);
				maplibregl.setWorkerUrl(workerAsset.default);
				const response = await fetch(geoAsset.default);
				if (!response.ok) throw new Error(`world regions: HTTP ${response.status}`);
				const collection = (await response.json()) as WorldRegionCollection;
				if (disposed) return;
				geo = collection;
				const data = buildStrategicFeatures(collection, regionMap, stateColorMap);

				const m = new maplibregl.Map({
					container: el,
					style: {
						version: 8,
						sources: {},
						layers: [{ id: "background", type: "background", paint: { "background-color": "#070d18" } }]
					},
					center: [12, 24],
					zoom: 1,
					minZoom: 0.4,
					maxZoom: 8,
					attributionControl: false,
					dragRotate: false,
					pitchWithRotate: false,
					fadeDuration: reduced ? 0 : 250
				});
				instance = m;
				m.touchZoomRotate.disableRotation();

				m.on("load", () => {
					if (disposed) return;
					m.addSource("regions", { type: "geojson", data });
					m.addLayer({
						id: "regions-fill",
						type: "fill",
						source: "regions",
						paint: { "fill-color": ["get", "color"], "fill-opacity": 0.88 }
					});
					// Wars tint the owning state's regions: warm for attackers, red for defenders.
					m.addLayer({
						id: "regions-war-attacker",
						type: "fill",
						source: "regions",
						filter: ["in", ["get", "stateId"], ["literal", [...warAttackerStateIds]]],
						paint: { "fill-color": "#f59e0b", "fill-opacity": 0.22 }
					});
					m.addLayer({
						id: "regions-war-defender",
						type: "fill",
						source: "regions",
						filter: ["in", ["get", "stateId"], ["literal", [...warDefenderStateIds]]],
						paint: { "fill-color": "#ef4444", "fill-opacity": 0.22 }
					});
					m.addLayer({
						id: "regions-border",
						type: "line",
						source: "regions",
						paint: { "line-color": "#0b1220", "line-width": 0.5, "line-opacity": 0.6 }
					});
					m.addLayer({
						id: "regions-own",
						type: "line",
						source: "regions",
						filter: ["in", ["get", "stateId"], ["literal", [...ownStateIds]]],
						paint: { "line-color": "#e2e8f0", "line-width": 1.1, "line-opacity": 0.85 }
					});
					m.addLayer({
						id: "regions-selected",
						type: "line",
						source: "regions",
						filter: ["==", ["get", "regionId"], selectedId ?? -1],
						paint: { "line-color": "#38bdf8", "line-width": 2.2, "line-opacity": 1 }
					});
					const bounds = strategicBounds(data);
					if (bounds) m.fitBounds(bounds, { padding: 20, animate: !reduced, duration: 700 });
					loading = false;
					map = m;
				});

				m.on("click", "regions-fill", (event: MapLayerMouseEvent) => {
					const feature = event.features?.[0];
					const regionId = feature ? regionIdOf(feature) : null;
					if (regionId != null) onselect?.(regionId);
				});

				m.on("mousemove", "regions-fill", (event: MapLayerMouseEvent) => {
					const feature = event.features?.[0];
					const regionId = feature ? regionIdOf(feature) : null;
					if (regionId == null) return;
					m.getCanvas().style.cursor = "pointer";
					const stateId = feature?.properties?.stateId as number | null | undefined;
					tip = {
						x: Math.min(event.point.x + 14, Math.max(8, el.clientWidth - 190)),
						y: Math.min(event.point.y + 14, Math.max(8, el.clientHeight - 52)),
						title: getRegionName(regionId),
						sub: stateId != null ? (stateName.get(stateId) ?? `State ${stateId}`) : "Unclaimed"
					};
				});
				m.on("mouseleave", "regions-fill", () => {
					m.getCanvas().style.cursor = "";
					tip = null;
				});
			} catch (error) {
				console.error("Strategic map failed to load:", error);
				if (!disposed) {
					failed = true;
					loading = false;
				}
			}
		})();

		return () => {
			disposed = true;
			instance?.remove();
			instance = null;
		};
	});

	$effect(() => {
		// Rebuild the source only when the page reloads its data, never per frame.
		const m = map;
		const collection = geo;
		if (!m || !collection || !m.getSource("regions")) return;
		const data = buildStrategicFeatures(collection, regionMap, stateColorMap);
		void (m.getSource("regions") as GeoJSONSource).setData(data);
	});

	$effect(() => {
		const m = map;
		if (!m) return;
		const own = [...ownStateIds];
		const attackers = [...warAttackerStateIds];
		const defenders = [...warDefenderStateIds];
		if (m.getLayer("regions-own")) m.setFilter("regions-own", ["in", ["get", "stateId"], ["literal", own]]);
		if (m.getLayer("regions-war-attacker"))
			m.setFilter("regions-war-attacker", ["in", ["get", "stateId"], ["literal", attackers]]);
		if (m.getLayer("regions-war-defender"))
			m.setFilter("regions-war-defender", ["in", ["get", "stateId"], ["literal", defenders]]);
	});

	$effect(() => {
		const m = map;
		if (!m || !m.getLayer("regions-selected")) return;
		m.setFilter("regions-selected", ["==", ["get", "regionId"], selectedId ?? -1]);
	});
</script>

<div class="absolute inset-0 z-[5]">
	<!-- MapLibre's own CSS makes .maplibregl-map position: relative, so size the
	     map by the positioned wrapper's height instead of absolute inset-0. -->
	<div
		bind:this={container}
		class="h-full w-full"
		role="application"
		aria-label="Strategic map. Tap a region for details."
	></div>

	{#if tip}
		<div
			class="panel pointer-events-none absolute z-10 max-w-48 rounded-sm px-2 py-1 text-xs shadow-lg"
			style:left="{tip.x}px"
			style:top="{tip.y}px"
		>
			<div class="truncate font-semibold text-fg">{tip.title}</div>
			<div class="truncate text-fg-muted">{tip.sub}</div>
		</div>
	{/if}

	{#if loading}
		<div
			class="panel absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-sm px-3 py-1.5 text-xs text-fg-muted"
		>
			Loading strategic view…
		</div>
	{:else if failed}
		<div
			class="panel absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-sm px-3 py-1.5 text-xs text-error"
		>
			Strategic view unavailable.
		</div>
	{/if}

	{#if !loading && !failed}
		<div
			class="pointer-events-none absolute bottom-8 left-1/2 hidden -translate-x-1/2 rounded-sm bg-base-200/80 px-2 py-1 font-mono text-[10px] text-fg-faint sm:block"
		>
			STRATEGIC · MapLibre vector view · click a region to inspect
		</div>
	{/if}
</div>
