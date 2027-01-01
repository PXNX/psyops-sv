<!-- src/lib/component/battle/BattleMapLibre.svelte -->
<!-- MapLibre GL JS rendering of the battle map: local 55 x 38 km sector
     converted to lon/lat with the shared tactical projection. No basemap,
     tiles, glyphs or API keys are requested; all layers are GeoJSON built
     from the battle environment, with DOM markers for counters and labels. -->
<script lang="ts">
	import { onMount } from "svelte";
	import { prefersReducedMotion } from "svelte/motion";
	import FluentAdd20Filled from "~icons/fluent/add-20-filled";
	import FluentSubtract20Filled from "~icons/fluent/subtract-20-filled";
	import FluentMyLocation20Filled from "~icons/fluent/my-location-20-filled";
	import type {
		ExpressionSpecification,
		GeoJSONSource,
		GeoJSONSourceSpecification,
		Map as MapLibreMap,
		MapMouseEvent,
		Marker
	} from "maplibre-gl";
	import {
		TERRAIN_CLASSES,
		TERRAIN_FILL,
		TERRAIN_LABEL,
		TERRAIN_SWATCH,
		type BattleEnvironment,
		type BattleMapModel,
		type BattleUnit,
		type Pt,
		type RoadClass,
		type TerrainClass
	} from "#lib/tactical/index.js";
	import {
		airStrikeLinesGeoJSON,
		airUnitRangesGeoJSON,
		airfieldRingsGeoJSON,
		contoursGeoJSON,
		footprintsGeoJSON,
		lngLatToLocal,
		localToLngLat,
		marchDestinationsGeoJSON,
		marchRoutesGeoJSON,
		rangeRingsGeoJSON,
		riversGeoJSON,
		roadsGeoJSON,
		sectorBounds,
		settlementMarkers,
		terrainCellsGeoJSON,
		unitDisplayTags
	} from "./maplibre-geojson";

	interface Props {
		model: BattleMapModel;
		selectedKey: string | null;
		/** A unit waiting for a March target click. */
		marchKey?: string | null;
		mapStyle: "topo" | "terrain" | "roads";
		showAir: boolean;
		showRange: boolean;
		onselect: (key: string | null) => void;
		onmarch?: (key: string, point: Pt) => void;
		class?: string;
	}

	let {
		model,
		selectedKey,
		marchKey = null,
		mapStyle,
		showAir,
		showRange,
		onselect,
		onmarch,
		class: className = ""
	}: Props = $props();

	type MapStyle = "topo" | "terrain" | "roads";
	type SourceData = Parameters<GeoJSONSource["setData"]>[0];
	type MaplibreModule = typeof import("maplibre-gl");

	const SIDE = {
		attacker: {
			counter: "#ef6a6a",
			stroke: "#991b1b",
			ink: "#4c0d0d",
			line: "#c0392b",
			fill: "#dc3c3c",
			text: "#fee2e2",
			pill: "#7f1d1d"
		},
		defender: {
			counter: "#78c2ef",
			stroke: "#155e8a",
			ink: "#0b2a45",
			line: "#2b7bbd",
			fill: "#2f7fc1",
			text: "#e0f2fe",
			pill: "#164e75"
		}
	} as const;

	const ROAD_STYLE: Record<RoadClass, { core: string; casing: string; width: number; casingW: number }> = {
		motorway: { core: "#dc3d4e", casing: "#fbc7cc", width: 5, casingW: 7.5 },
		trunk: { core: "#7c3aed", casing: "#ddd6fe", width: 4.2, casingW: 6.5 },
		primary: { core: "#2563eb", casing: "#bfdbfe", width: 3.4, casingW: 5.4 },
		secondary: { core: "#64748b", casing: "#e2e8f0", width: 2.2, casingW: 3.8 }
	};

	const STYLE_LOOK: Record<
		MapStyle,
		{
			palette: "fill" | "swatch";
			terrainOpacity: number;
			contourVisible: boolean;
			contourOpacity: number;
			roadScale: number;
			roadOpacity: number;
			fadeSecondary: boolean;
			background: string;
			riverOuter: string;
		}
	> = {
		topo: {
			palette: "fill",
			terrainOpacity: 0.45,
			contourVisible: true,
			contourOpacity: 0.4,
			roadScale: 0.68,
			roadOpacity: 0.9,
			fadeSecondary: true,
			background: "#e6ebda",
			riverOuter: "#4c86bd"
		},
		terrain: {
			palette: "swatch",
			terrainOpacity: 1,
			contourVisible: false,
			contourOpacity: 0,
			roadScale: 0.48,
			roadOpacity: 0.38,
			fadeSecondary: false,
			background: "#dfe5d5",
			riverOuter: "#5d8fb8"
		},
		roads: {
			palette: "fill",
			terrainOpacity: 0.22,
			contourVisible: true,
			contourOpacity: 0.14,
			roadScale: 1.12,
			roadOpacity: 1,
			fadeSecondary: false,
			background: "#edf0e7",
			riverOuter: "#4c86bd"
		}
	};

	const expr = (value: unknown): ExpressionSpecification => value as ExpressionSpecification;

	function terrainColorExpression(palette: Record<TerrainClass, string>): ExpressionSpecification {
		return expr(["match", ["get", "cls"], ...TERRAIN_CLASSES.flatMap((cls) => [cls, palette[cls]]), palette.clear]);
	}

	function roadColorExpression(key: "core" | "casing"): ExpressionSpecification {
		return expr([
			"match",
			["get", "roadClass"],
			"motorway",
			ROAD_STYLE.motorway[key],
			"trunk",
			ROAD_STYLE.trunk[key],
			"primary",
			ROAD_STYLE.primary[key],
			"secondary",
			ROAD_STYLE.secondary[key],
			"#64748b"
		]);
	}

	function roadWidthExpression(key: "width" | "casingW", scale: number): ExpressionSpecification {
		const base = (mult: number) => [
			"match",
			["get", "roadClass"],
			"motorway",
			ROAD_STYLE.motorway[key] * scale * mult,
			"trunk",
			ROAD_STYLE.trunk[key] * scale * mult,
			"primary",
			ROAD_STYLE.primary[key] * scale * mult,
			"secondary",
			ROAD_STYLE.secondary[key] * scale * mult,
			1.5 * scale * mult
		];
		return expr(["interpolate", ["linear"], ["zoom"], 6, base(0.65), 9, base(1), 12, base(1.65)]);
	}

	function roadOpacityExpression(base: number, fadeSecondary: boolean): ExpressionSpecification | number {
		if (!fadeSecondary) return base;
		return expr(["case", ["==", ["get", "roadClass"], "secondary"], base * 0.55, base]);
	}

	function sideColorExpression(kind: "fill" | "line" | "stroke" | "strike"): ExpressionSpecification {
		const colors =
			kind === "fill"
				? { attacker: SIDE.attacker.fill, defender: SIDE.defender.fill }
				: kind === "line"
					? { attacker: SIDE.attacker.line, defender: SIDE.defender.line }
					: kind === "stroke"
						? { attacker: SIDE.attacker.stroke, defender: SIDE.defender.stroke }
						: { attacker: SIDE.attacker.stroke, defender: SIDE.defender.stroke };
		return expr(["match", ["get", "side"], "attacker", colors.attacker, "defender", colors.defender, colors.defender]);
	}

	const selectedExpr = ["==", ["get", "selected"], true] as const;

	let container: HTMLDivElement | null = $state(null);
	let map = $state<MapLibreMap | null>(null);
	let loading = $state(true);
	let failed = $state(false);

	const reducedMotion = prefersReducedMotion;

	let maplibre: MaplibreModule | null = null;
	let syncedEnv: BattleEnvironment | null = null;
	const unitMarkerEntries = new Map<string, { marker: Marker; el: HTMLElement; sig: string }>();
	let settlementMarkerEntries: Marker[] = [];

	// ── Marker DOM ──────────────────────────────────────────────────────────

	function tagClass(tag: string): string {
		if (tag === "NO-FIRE" || tag === "DEST") return "bml-tag-danger";
		if (tag === "MAR" || tag === "ADV") return "bml-tag-move";
		if (tag === "DIS" || tag === "EMP") return "bml-tag-warn";
		return "bml-tag-side";
	}

	function handleUnitClick(key: string): void {
		if (marchKey) {
			const unit = model.units.find((u) => u.key === key);
			if (unit && onmarch) {
				onmarch(marchKey, {
					x: Math.round(unit.position.x * 10) / 10,
					y: Math.round(unit.position.y * 10) / 10
				});
			}
			return;
		}
		onselect(key);
	}

	function createUnitElement(unit: BattleUnit, reduced: boolean): HTMLElement {
		const root = document.createElement("div");
		root.className = `bml-unit bml-side-${unit.side}${unit.destroyed ? " bml-destroyed" : ""}`;
		root.dataset.key = unit.key;
		root.setAttribute("role", "button");
		root.setAttribute("tabindex", "0");
		root.setAttribute(
			"aria-label",
			`${unit.name}, ${unit.side}, ${unit.meta.label}${unit.destroyed ? ", destroyed" : ""}`
		);

		const echelon = document.createElement("span");
		echelon.className = "bml-echelon";
		echelon.textContent = unit.echelon;
		root.appendChild(echelon);

		const counter = document.createElement("div");
		counter.className = "bml-counter";
		const inner = document.createElement("div");
		inner.className = "bml-counter-inner";
		const symbol = document.createElement("span");
		symbol.className = "bml-symbol";
		symbol.textContent = unit.meta.short;
		inner.appendChild(symbol);
		counter.appendChild(inner);
		root.appendChild(counter);

		const pips = document.createElement("div");
		pips.className = "bml-pips";
		for (let i = 0; i < 5; i++) {
			const pip = document.createElement("span");
			pip.className = `bml-pip${i < unit.pips ? (unit.pips <= 2 ? " bml-pip-low" : " bml-pip-ok") : ""}`;
			pips.appendChild(pip);
		}
		root.appendChild(pips);

		const tags = unitDisplayTags(unit, reduced);
		if (tags.length) {
			const tagRow = document.createElement("div");
			tagRow.className = "bml-tags";
			for (const tag of tags) {
				const badge = document.createElement("span");
				badge.className = `bml-tag ${tagClass(tag)}`;
				badge.textContent = tag;
				tagRow.appendChild(badge);
			}
			root.appendChild(tagRow);
		}

		const label = document.createElement("div");
		label.className = `bml-label${unit.isMine ? " bml-mine" : ""}`;
		label.textContent = unit.name.length > 24 ? `${unit.name.slice(0, 23)}…` : unit.name;
		root.appendChild(label);

		root.addEventListener("click", (event) => {
			event.stopPropagation();
			handleUnitClick(unit.key);
		});
		root.addEventListener("keydown", (event) => {
			if (event.key === "Enter" || event.key === " ") {
				event.preventDefault();
				event.stopPropagation();
				handleUnitClick(unit.key);
			}
		});
		return root;
	}

	function unitSignature(unit: BattleUnit, reduced: boolean): string {
		return [
			unit.side,
			unit.name,
			unit.isMine,
			unit.destroyed,
			unit.posture,
			unit.pips,
			unit.echelon,
			unit.meta.short,
			unit.meta.label,
			unitDisplayTags(unit, reduced).join(",")
		].join("|");
	}

	function rebuildSettlementMarkers(m: MapLibreMap): void {
		for (const marker of settlementMarkerEntries) marker.remove();
		settlementMarkerEntries = [];
		const lib = maplibre;
		if (!lib) return;
		for (const settlement of settlementMarkers(model)) {
			const el = document.createElement("div");
			if (settlement.kind === "airfield" || settlement.kind === "radar" || settlement.kind === "port") {
				el.className = `bml-install bml-install-${settlement.kind}`;
				el.textContent = settlement.kind === "airfield" ? "AIR BASE" : settlement.kind === "radar" ? "RADAR" : "PORT";
				el.title = settlement.name;
				const marker = new lib.Marker({ element: el, anchor: "top", offset: [0, 8] })
					.setLngLat(settlement.lngLat)
					.addTo(m);
				settlementMarkerEntries.push(marker);
			} else {
				el.className = `bml-settlement bml-settlement-${settlement.kind}`;
				el.textContent = settlement.name;
				const marker = new lib.Marker({ element: el, anchor: "bottom", offset: [0, -2] })
					.setLngLat(settlement.lngLat)
					.addTo(m);
				settlementMarkerEntries.push(marker);
			}
		}
	}

	function syncUnitMarkers(m: MapLibreMap, selected: string | null, reduced: boolean): void {
		const lib = maplibre;
		if (!lib) return;
		const center = model.env.geo.center;
		const seen = new Set<string>();
		for (const unit of model.units) {
			seen.add(unit.key);
			const sig = unitSignature(unit, reduced);
			let entry = unitMarkerEntries.get(unit.key);
			if (!entry || entry.sig !== sig) {
				entry?.marker.remove();
				const el = createUnitElement(unit, reduced);
				const marker = new lib.Marker({ element: el, anchor: "center" })
					.setLngLat(localToLngLat(center, unit.position))
					.addTo(m);
				entry = { marker, el, sig };
				unitMarkerEntries.set(unit.key, entry);
			} else {
				entry.marker.setLngLat(localToLngLat(center, unit.position));
			}
			entry.el.classList.toggle("bml-selected", unit.key === selected);
			entry.el.classList.toggle("bml-destroyed", unit.destroyed);
			entry.el.dataset.key = unit.key;
		}
		for (const [key, entry] of [...unitMarkerEntries]) {
			if (seen.has(key)) continue;
			entry.marker.remove();
			unitMarkerEntries.delete(key);
		}
	}

	// ── MapLibre layers ──────────────────────────────────────────────────────

	function addDataSource(m: MapLibreMap, id: string, data: object): void {
		m.addSource(id, { type: "geojson", data: data as unknown as SourceData } as GeoJSONSourceSpecification);
	}

	function setSource(m: MapLibreMap, id: string, data: object): void {
		const source = m.getSource(id) as unknown as GeoJSONSource | undefined;
		if (!source) return;
		void source.setData(data as unknown as SourceData);
	}

	function setupMap(m: MapLibreMap): void {
		addDataSource(m, "terrain", terrainCellsGeoJSON(model));
		addDataSource(m, "contours", contoursGeoJSON(model));
		addDataSource(m, "rivers", riversGeoJSON(model));
		addDataSource(m, "roads", roadsGeoJSON(model));
		addDataSource(m, "footprints", footprintsGeoJSON(model, selectedKey));
		addDataSource(m, "march-routes", marchRoutesGeoJSON(model, selectedKey));
		addDataSource(m, "march-destinations", marchDestinationsGeoJSON(model, selectedKey));
		addDataSource(m, "range-rings", rangeRingsGeoJSON(model, selectedKey));
		addDataSource(m, "airfields", airfieldRingsGeoJSON(model));
		addDataSource(m, "air-strikes", airStrikeLinesGeoJSON(model));
		addDataSource(m, "air-ranges", airUnitRangesGeoJSON(model, selectedKey));

		m.addLayer({
			id: "terrain-fill",
			type: "fill",
			source: "terrain",
			paint: {
				"fill-color": terrainColorExpression(TERRAIN_FILL),
				"fill-opacity": STYLE_LOOK.topo.terrainOpacity,
				"fill-antialias": false
			}
		});

		m.addLayer({
			id: "contours-line",
			type: "line",
			source: "contours",
			layout: { "line-cap": "round", "line-join": "round" },
			paint: { "line-color": "#7a6746", "line-width": 1.1, "line-opacity": STYLE_LOOK.topo.contourOpacity }
		});

		m.addLayer({
			id: "rivers-outer",
			type: "line",
			source: "rivers",
			layout: { "line-cap": "round", "line-join": "round" },
			paint: {
				"line-color": STYLE_LOOK.topo.riverOuter,
				"line-width": expr(["interpolate", ["linear"], ["zoom"], 6, 2.2, 9, 4, 12, 6.5])
			}
		});
		m.addLayer({
			id: "rivers-inner",
			type: "line",
			source: "rivers",
			layout: { "line-cap": "round", "line-join": "round" },
			paint: {
				"line-color": "#9bc9ee",
				"line-width": expr(["interpolate", ["linear"], ["zoom"], 6, 1, 9, 1.8, 12, 3])
			}
		});

		m.addLayer({
			id: "roads-casing",
			type: "line",
			source: "roads",
			layout: { "line-cap": "round", "line-join": "round" },
			paint: {
				"line-color": roadColorExpression("casing"),
				"line-width": roadWidthExpression("casingW", STYLE_LOOK.topo.roadScale),
				"line-opacity": roadOpacityExpression(STYLE_LOOK.topo.roadOpacity, STYLE_LOOK.topo.fadeSecondary)
			}
		});
		m.addLayer({
			id: "roads-core",
			type: "line",
			source: "roads",
			layout: { "line-cap": "round", "line-join": "round" },
			paint: {
				"line-color": roadColorExpression("core"),
				"line-width": roadWidthExpression("width", STYLE_LOOK.topo.roadScale),
				"line-opacity": roadOpacityExpression(STYLE_LOOK.topo.roadOpacity, STYLE_LOOK.topo.fadeSecondary)
			}
		});

		m.addLayer({
			id: "airfields-fill",
			type: "fill",
			source: "airfields",
			layout: { visibility: "none" },
			paint: { "fill-color": "#3b82f6", "fill-opacity": 0.06 }
		});
		m.addLayer({
			id: "airfields-line",
			type: "line",
			source: "airfields",
			layout: { visibility: "none", "line-cap": "round", "line-join": "round" },
			paint: {
				"line-color": "#1d4ed8",
				"line-width": 1.3,
				"line-opacity": 0.55,
				"line-dasharray": [5, 5]
			}
		});
		m.addLayer({
			id: "air-ranges-line",
			type: "line",
			source: "air-ranges",
			layout: { visibility: "none", "line-cap": "round", "line-join": "round" },
			paint: {
				"line-color": sideColorExpression("strike"),
				"line-width": 1.2,
				"line-opacity": 0.55,
				"line-dasharray": [4, 4]
			}
		});
		m.addLayer({
			id: "air-strikes-line",
			type: "line",
			source: "air-strikes",
			layout: { visibility: "none", "line-cap": "round", "line-join": "round" },
			paint: {
				"line-color": sideColorExpression("strike"),
				"line-width": 1.5,
				"line-opacity": 0.65,
				"line-dasharray": [6, 4]
			}
		});

		m.addLayer({
			id: "range-rings-line",
			type: "line",
			source: "range-rings",
			layout: { visibility: "none", "line-cap": "round", "line-join": "round" },
			paint: {
				"line-color": sideColorExpression("line"),
				"line-width": expr(["case", selectedExpr, 1.8, 1.2]),
				"line-opacity": expr(["case", selectedExpr, 0.8, 0.38]),
				"line-dasharray": [4, 5]
			}
		});

		m.addLayer({
			id: "footprints-fill",
			type: "fill",
			source: "footprints",
			paint: {
				"fill-color": sideColorExpression("fill"),
				"fill-opacity": expr(["case", selectedExpr, 0.32, 0.17])
			}
		});
		m.addLayer({
			id: "footprints-selected-line",
			type: "line",
			source: "footprints",
			filter: ["==", ["get", "selected"], true],
			layout: { "line-cap": "round", "line-join": "round" },
			paint: { "line-color": "#ffffff", "line-width": 4.2, "line-opacity": 0.9 }
		});
		m.addLayer({
			id: "footprints-line",
			type: "line",
			source: "footprints",
			layout: { "line-cap": "round", "line-join": "round" },
			paint: {
				"line-color": sideColorExpression("line"),
				"line-width": expr(["case", selectedExpr, 2.4, 1.3]),
				"line-opacity": expr(["case", selectedExpr, 0.95, 0.68])
			}
		});

		m.addLayer({
			id: "march-routes-line",
			type: "line",
			source: "march-routes",
			layout: { "line-cap": "round", "line-join": "round" },
			paint: {
				"line-color": expr([
					"match",
					["get", "routeStatus"],
					"green",
					"#15803d",
					"amber",
					"#b45309",
					"red",
					"#b91c1c",
					"black",
					"#111827",
					["match", ["get", "side"], "attacker", "#c0392b", "#2b7bbd"]
				]),
				"line-width": expr(["case", selectedExpr, 2.4, 1.6]),
				"line-opacity": 0.95,
				"line-dasharray": [2, 1.5]
			}
		});
		m.addLayer({
			id: "march-destinations-circle",
			type: "circle",
			source: "march-destinations",
			paint: {
				"circle-color": expr([
					"match",
					["get", "routeStatus"],
					"green",
					"#15803d",
					"amber",
					"#b45309",
					"red",
					"#b91c1c",
					"black",
					"#111827",
					["match", ["get", "side"], "attacker", "#c0392b", "#2b7bbd"]
				]),
				"circle-radius": 5.5,
				"circle-stroke-color": sideColorExpression("stroke"),
				"circle-stroke-width": 2
			}
		});

		registerInteractions(m);
		rebuildSettlementMarkers(m);
		syncedEnv = model.env;
	}

	function registerInteractions(m: MapLibreMap): void {
		m.on("click", (event: MapMouseEvent) => {
			if (marchKey) {
				const point = lngLatToLocal(model.env.geo.center, {
					lng: event.lngLat.lng,
					lat: event.lngLat.lat
				});
				if (Number.isFinite(point.x) && Number.isFinite(point.y)) {
					onmarch?.(marchKey, {
						x: Math.round(point.x * 10) / 10,
						y: Math.round(point.y * 10) / 10
					});
				}
				return;
			}
			let key: string | null = null;
			if (m.getLayer("footprints-fill")) {
				const hits = m.queryRenderedFeatures(event.point, { layers: ["footprints-fill"] });
				const hitKey = hits[0]?.properties?.key;
				if (typeof hitKey === "string") key = hitKey;
			}
			onselect(key);
		});

		m.on("mousemove", "footprints-fill", () => {
			if (!marchKey) m.getCanvas().style.cursor = "pointer";
		});
		m.on("mouseleave", "footprints-fill", () => {
			if (!marchKey) m.getCanvas().style.cursor = "";
		});
	}

	function applyStyle(m: MapLibreMap, style: MapStyle): void {
		if (!m.getLayer("terrain-fill")) return;
		const look = STYLE_LOOK[style];
		const palette = look.palette === "swatch" ? TERRAIN_SWATCH : TERRAIN_FILL;
		m.setPaintProperty("background", "background-color", look.background);
		m.setPaintProperty("terrain-fill", "fill-color", terrainColorExpression(palette));
		m.setPaintProperty("terrain-fill", "fill-opacity", look.terrainOpacity);
		if (m.getLayer("contours-line")) {
			m.setLayoutProperty("contours-line", "visibility", look.contourVisible ? "visible" : "none");
			m.setPaintProperty("contours-line", "line-opacity", look.contourOpacity);
		}
		if (m.getLayer("rivers-outer")) m.setPaintProperty("rivers-outer", "line-color", look.riverOuter);
		if (m.getLayer("roads-casing")) {
			m.setPaintProperty("roads-casing", "line-width", roadWidthExpression("casingW", look.roadScale));
			m.setPaintProperty("roads-casing", "line-opacity", roadOpacityExpression(look.roadOpacity, look.fadeSecondary));
		}
		if (m.getLayer("roads-core")) {
			m.setPaintProperty("roads-core", "line-width", roadWidthExpression("width", look.roadScale));
			m.setPaintProperty("roads-core", "line-opacity", roadOpacityExpression(look.roadOpacity, look.fadeSecondary));
		}
	}

	function setLayerVisible(m: MapLibreMap, id: string, visible: boolean): void {
		if (!m.getLayer(id)) return;
		m.setLayoutProperty(id, "visibility", visible ? "visible" : "none");
	}

	function applyVisibility(m: MapLibreMap, range: boolean, air: boolean): void {
		setLayerVisible(m, "range-rings-line", range);
		setLayerVisible(m, "airfields-fill", air);
		setLayerVisible(m, "airfields-line", air);
		setLayerVisible(m, "air-ranges-line", air);
		setLayerVisible(m, "air-strikes-line", air);
	}

	function applyMarchCursor(m: MapLibreMap, march: string | null): void {
		const canvas = m.getCanvas();
		canvas.style.cursor = march ? "crosshair" : "";
	}

	function fitSector(m: MapLibreMap, animate: boolean): void {
		m.fitBounds(sectorBounds(model), {
			padding: 36,
			maxZoom: 9,
			animate: animate && !reducedMotion.current,
			duration: 600
		});
	}

	function syncStaticSources(m: MapLibreMap): void {
		setSource(m, "terrain", terrainCellsGeoJSON(model));
		setSource(m, "contours", contoursGeoJSON(model));
		setSource(m, "rivers", riversGeoJSON(model));
		setSource(m, "roads", roadsGeoJSON(model));
		setSource(m, "airfields", airfieldRingsGeoJSON(model));
		rebuildSettlementMarkers(m);
	}

	function syncDynamicSources(m: MapLibreMap, selected: string | null, reduced: boolean): void {
		setSource(m, "footprints", footprintsGeoJSON(model, selected));
		setSource(m, "march-routes", marchRoutesGeoJSON(model, selected));
		setSource(m, "march-destinations", marchDestinationsGeoJSON(model, selected));
		setSource(m, "range-rings", rangeRingsGeoJSON(model, selected));
		setSource(m, "air-strikes", airStrikeLinesGeoJSON(model));
		setSource(m, "air-ranges", airUnitRangesGeoJSON(model, selected));
		syncUnitMarkers(m, selected, reduced);
	}

	function resetView(): void {
		const m = map;
		if (m) fitSector(m, true);
	}

	// ── Lifecycle ───────────────────────────────────────────────────────────

	onMount(() => {
		let disposed = false;
		let instance: MapLibreMap | null = null;
		let ro: ResizeObserver | null = null;
		const el = container;
		if (!el) return;
		const reduced = reducedMotion.current;

		void (async () => {
			try {
				const [lib, , workerAsset] = await Promise.all([
					import("maplibre-gl"),
					import("maplibre-gl/dist/maplibre-gl.css"),
					// MapLibre derives its worker URL from import.meta.url, which
					// points at a bundled chunk in production and at Vite's
					// prebundled dep in dev - neither sits next to the worker.
					// Hand it the real, self-contained worker asset instead.
					import("maplibre-gl/dist/maplibre-gl-worker.mjs?url")
				]);
				if (disposed) return;
				lib.setWorkerUrl(workerAsset.default);
				maplibre = lib;

				const center = model.env.geo.center;
				const m = new lib.Map({
					container: el,
					style: {
						version: 8,
						sources: {},
						layers: [{ id: "background", type: "background", paint: { "background-color": "#e6ebda" } }]
					},
					center: [center.lon, center.lat],
					zoom: 8,
					minZoom: 4,
					maxZoom: 14,
					attributionControl: false,
					dragRotate: false,
					pitchWithRotate: false,
					touchPitch: false,
					renderWorldCopies: false,
					fadeDuration: reduced ? 0 : 200
				});
				instance = m;
				m.touchZoomRotate.disableRotation();
				m.keyboard.disableRotation();

				m.on("load", () => {
					if (disposed) return;
					try {
						try {
							m.setProjection({ type: "globe" });
						} catch {
							// Older runtimes fall back to mercator.
						}
						setupMap(m);
						applyStyle(m, mapStyle);
						applyVisibility(m, showRange, showAir);
						applyMarchCursor(m, marchKey);
						fitSector(m, false);
						loading = false;
						map = m;
					} catch (error) {
						console.error("Battle MapLibre map setup failed:", error);
						failed = true;
						loading = false;
					}
				});

				m.on("error", (event) => {
					console.error("Battle MapLibre error:", event.error);
				});

				ro = new ResizeObserver(() => {
					if (!disposed) instance?.resize();
				});
				ro.observe(el);
			} catch (error) {
				console.error("Battle MapLibre failed to load:", error);
				if (!disposed) {
					failed = true;
					loading = false;
				}
			}
		})();

		return () => {
			disposed = true;
			ro?.disconnect();
			ro = null;
			for (const entry of unitMarkerEntries.values()) entry.marker.remove();
			unitMarkerEntries.clear();
			for (const marker of settlementMarkerEntries) marker.remove();
			settlementMarkerEntries = [];
			instance?.remove();
			instance = null;
			maplibre = null;
			map = null;
			syncedEnv = null;
		};
	});

	$effect(() => {
		const m = map;
		const currentModel = model;
		const selected = selectedKey;
		const reduced = reducedMotion.current;
		if (!m) return;
		if (syncedEnv !== currentModel.env) {
			syncedEnv = currentModel.env;
			syncStaticSources(m);
			fitSector(m, true);
		}
		syncDynamicSources(m, selected, reduced);
	});

	$effect(() => {
		const m = map;
		const style = mapStyle;
		if (!m) return;
		applyStyle(m, style);
	});

	$effect(() => {
		const m = map;
		const range = showRange;
		const air = showAir;
		if (!m) return;
		applyVisibility(m, range, air);
	});

	$effect(() => {
		const m = map;
		const march = marchKey;
		if (!m) return;
		applyMarchCursor(m, march);
	});
</script>

<div class="relative h-full w-full overflow-hidden bg-[#e6ebda] {className}">
	<!-- MapLibre's own CSS makes .maplibregl-map position: relative, so size the
	     map by the positioned wrapper's height instead of absolute inset-0. -->
	<div
		bind:this={container}
		class="h-full w-full{marchKey ? ' bml-marching' : ''}"
		role="application"
		aria-label="Battle map. Click a unit marker to inspect it; drag to pan, scroll to zoom."
	></div>

	{#if !failed}
		<!-- Zoom controls -->
		<div class="absolute top-2 left-2 z-10 flex flex-col gap-1">
			<button
				type="button"
				class="tap-target grid size-8 place-items-center rounded-sm border border-slate-900/20 bg-white/90 text-slate-800 shadow-sm backdrop-blur transition hover:bg-white active:scale-95 disabled:opacity-50"
				aria-label="Zoom in"
				disabled={!map}
				onclick={() => map?.zoomIn()}
			>
				<FluentAdd20Filled class="size-4" />
			</button>
			<button
				type="button"
				class="tap-target grid size-8 place-items-center rounded-sm border border-slate-900/20 bg-white/90 text-slate-800 shadow-sm backdrop-blur transition hover:bg-white active:scale-95 disabled:opacity-50"
				aria-label="Zoom out"
				disabled={!map}
				onclick={() => map?.zoomOut()}
			>
				<FluentSubtract20Filled class="size-4" />
			</button>
			<button
				type="button"
				class="tap-target grid size-8 place-items-center rounded-sm border border-slate-900/20 bg-white/90 text-slate-800 shadow-sm backdrop-blur transition hover:bg-white active:scale-95 disabled:opacity-50"
				aria-label="Reset view"
				disabled={!map}
				onclick={resetView}
			>
				<FluentMyLocation20Filled class="size-4" />
			</button>
		</div>
	{/if}

	{#if marchKey}
		<div
			class="pointer-events-none absolute top-2 left-1/2 z-10 -translate-x-1/2 rounded-sm border border-primary/40 bg-surface-1/95 px-3 py-1.5 text-xs font-semibold text-primary-fg shadow-lg"
		>
			Click the map to set the March target — the footprint will stretch along the road network.
		</div>
	{/if}

	{#if loading}
		<div
			class="panel absolute top-1/2 left-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-sm px-3 py-1.5 text-xs text-fg-muted"
		>
			Loading map…
		</div>
	{:else if failed}
		<div
			class="panel absolute top-1/2 left-1/2 z-10 max-w-xs -translate-x-1/2 -translate-y-1/2 rounded-sm px-3 py-1.5 text-center text-xs text-error"
		>
			MapLibre view unavailable (WebGL required). Use the canvas map.
		</div>
	{/if}

	<!-- Legend / attribution -->
	<div
		class="pointer-events-none absolute bottom-2 left-2 z-10 max-w-[calc(100%-1rem)] rounded-sm border border-slate-900/15 bg-white/88 px-2.5 py-1.5 text-[10px] text-slate-700 shadow-sm backdrop-blur sm:max-w-[calc(100%-8rem)]"
	>
		{#if mapStyle === "terrain"}
			<div class="grid grid-cols-2 gap-x-3 gap-y-0.5">
				{#each Object.entries(TERRAIN_SWATCH) as [cls, color] (cls)}
					<span class="flex items-center gap-1.5">
						<span class="inline-block size-2.5 rounded-[1px] border border-slate-900/20" style:background={color}
						></span>
						{TERRAIN_LABEL[cls as keyof typeof TERRAIN_LABEL]}
					</span>
				{/each}
			</div>
		{:else if mapStyle === "roads"}
			<div class="flex flex-wrap items-center gap-x-3 gap-y-0.5">
				<span class="font-semibold uppercase tracking-wide">Roads</span>
				{#each [["motorway", "Motorway", "#dc3d4e"], ["trunk", "Trunk", "#7c3aed"], ["primary", "Primary", "#2563eb"], ["secondary", "Secondary", "#64748b"]] as [id, label, color] (id)}
					<span class="flex items-center gap-1.5">
						<span class="inline-block h-[3px] w-4 rounded-full" style:background={color}></span>
						{label}
					</span>
				{/each}
			</div>
		{:else}
			<div class="flex flex-wrap items-center gap-x-3 gap-y-0.5">
				<span class="flex items-center gap-1.5">
					<span class="inline-block h-[3px] w-4 rounded-full bg-[#dc3d4e]"></span> Motorway
				</span>
				<span class="flex items-center gap-1.5">
					<span class="inline-block h-[3px] w-4 rounded-full bg-[#2563eb]"></span> Road
				</span>
				<span class="flex items-center gap-1.5">
					<span class="inline-block h-[2px] w-4 rounded-full bg-[#4c86bd]"></span> River
				</span>
				<span class="font-mono text-[9px] text-slate-500">55 × 38 km · local projection</span>
			</div>
		{/if}
	</div>
	<p
		class="pointer-events-none absolute right-2 bottom-2 z-10 hidden rounded-sm bg-white/75 px-1.5 py-0.5 font-mono text-[9px] text-slate-500 sm:block"
	>
		MapLibre GL · local sector data
	</p>
</div>

<style>
	:global(.bml-settlement) {
		pointer-events: none;
		user-select: none;
		white-space: nowrap;
		font-family: "IBM Plex Sans", system-ui, sans-serif;
		color: #334155;
		line-height: 1.1;
		text-shadow:
			0 0 3px rgba(255, 255, 255, 0.95),
			0 0 3px rgba(255, 255, 255, 0.95),
			0 0 4px rgba(255, 255, 255, 0.85);
	}
	:global(.bml-settlement-city) {
		font-size: 15px;
		font-weight: 700;
		letter-spacing: 0.01em;
	}
	:global(.bml-settlement-town) {
		font-size: 12px;
		font-weight: 600;
	}
	:global(.bml-settlement-village) {
		font-size: 10px;
		font-weight: 600;
		color: #475569;
	}

	:global(.bml-install) {
		pointer-events: none;
		user-select: none;
		white-space: nowrap;
		padding: 1px 4px;
		border-radius: 3px;
		border: 1px solid rgba(255, 255, 255, 0.85);
		font-family: "IBM Plex Sans", system-ui, sans-serif;
		font-size: 8px;
		font-weight: 700;
		letter-spacing: 0.06em;
		color: #ffffff;
		box-shadow: 0 1px 2px rgba(15, 23, 42, 0.3);
	}
	:global(.bml-install-airfield) {
		background: #1d4ed8;
	}
	:global(.bml-install-radar) {
		background: #0f766e;
	}
	:global(.bml-install-port) {
		background: #0e7490;
	}

	:global(.bml-unit) {
		--bml-counter: #78c2ef;
		--bml-stroke: #155e8a;
		--bml-ink: #0b2a45;
		--bml-line: #2b7bbd;
		--bml-pill: #164e75;
		--bml-text: #e0f2fe;
		position: relative;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1px;
		cursor: pointer;
		user-select: none;
		outline: none;
		font-family: "IBM Plex Sans", system-ui, sans-serif;
		filter: drop-shadow(0 1px 2px rgba(15, 23, 42, 0.35));
		transition: opacity 120ms ease;
	}
	:global(.bml-side-attacker) {
		--bml-counter: #ef6a6a;
		--bml-stroke: #991b1b;
		--bml-ink: #4c0d0d;
		--bml-line: #c0392b;
		--bml-pill: #7f1d1d;
		--bml-text: #fee2e2;
	}
	:global(.bml-unit.bml-destroyed) {
		opacity: 0.42;
	}
	:global(.bml-unit:focus-visible .bml-counter) {
		outline: 2px solid #ffffff;
		outline-offset: 2px;
	}

	:global(.bml-unit::after) {
		content: "";
		position: absolute;
		left: 50%;
		top: 34%;
		width: 46px;
		height: 46px;
		margin: -23px 0 0 -23px;
		border-radius: 999px;
		border: 2px solid transparent;
		pointer-events: none;
		opacity: 0;
	}
	:global(.bml-unit.bml-selected::after) {
		border-color: rgba(255, 255, 255, 0.9);
		box-shadow: 0 0 0 2px rgba(43, 123, 189, 0.45);
		opacity: 0.9;
		animation: bml-pulse 1.6s ease-in-out infinite;
	}
	:global(.bml-side-attacker.bml-selected::after) {
		box-shadow: 0 0 0 2px rgba(192, 57, 43, 0.5);
	}

	@keyframes -global-bml-pulse {
		0%,
		100% {
			opacity: 0.55;
			transform: scale(0.92);
		}
		50% {
			opacity: 0.95;
			transform: scale(1.08);
		}
	}

	:global(.bml-echelon) {
		margin-bottom: -1px;
		font-family: "IBM Plex Mono", ui-monospace, SFMono-Regular, monospace;
		font-size: 9px;
		font-weight: 700;
		line-height: 1;
		color: #1e293b;
		text-shadow:
			0 0 3px rgba(255, 255, 255, 0.95),
			0 0 2px rgba(255, 255, 255, 0.95);
	}

	:global(.bml-counter) {
		position: relative;
		display: grid;
		place-items: center;
		width: 40px;
		height: 27px;
		border-radius: 4px;
		background: var(--bml-stroke);
		box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.55);
	}
	:global(.bml-counter-inner) {
		display: grid;
		place-items: center;
		width: 100%;
		height: 100%;
		border-radius: 2.5px;
		background: var(--bml-counter);
		box-shadow: inset 0 0 0 1px rgba(12, 32, 54, 0.18);
	}
	:global(.bml-side-attacker .bml-counter) {
		width: 32px;
		height: 32px;
		border-radius: 0;
		clip-path: polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%);
		box-shadow: none;
	}
	:global(.bml-side-attacker .bml-counter-inner) {
		width: calc(100% - 4px);
		height: calc(100% - 4px);
		border-radius: 0;
		clip-path: polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%);
		box-shadow: none;
	}
	:global(.bml-symbol) {
		font-family: "IBM Plex Mono", ui-monospace, SFMono-Regular, monospace;
		font-size: 8px;
		font-weight: 700;
		letter-spacing: 0.02em;
		line-height: 1;
		color: var(--bml-ink);
	}
	:global(.bml-side-attacker .bml-symbol) {
		font-size: 7px;
	}
	:global(.bml-side-attacker .bml-echelon) {
		margin-bottom: -3px;
	}

	:global(.bml-pips) {
		display: flex;
		gap: 1.5px;
		margin-top: 2px;
	}
	:global(.bml-pip) {
		width: 5px;
		height: 4px;
		border-radius: 1px;
		background: rgba(255, 255, 255, 0.55);
		box-shadow: 0 0 0 0.5px rgba(15, 23, 42, 0.55);
	}
	:global(.bml-pip-ok) {
		background: #22c55e;
	}
	:global(.bml-pip-low) {
		background: #f59e0b;
	}

	:global(.bml-tags) {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 2px;
		max-width: 96px;
		margin-top: 2px;
	}
	:global(.bml-tag) {
		padding: 0 3px;
		border-radius: 2px;
		font-size: 7px;
		font-weight: 700;
		line-height: 1.35;
		letter-spacing: 0.03em;
		white-space: nowrap;
	}
	:global(.bml-tag-side) {
		background: var(--bml-pill);
		color: var(--bml-text);
	}
	:global(.bml-tag-danger) {
		background: #7f1d1d;
		color: #fee2e2;
	}
	:global(.bml-tag-move) {
		background: #0e7490;
		color: #e0f2fe;
	}
	:global(.bml-tag-warn) {
		background: #b45309;
		color: #fef3c7;
	}

	:global(.bml-label) {
		max-width: 108px;
		margin-top: 2px;
		padding: 1px 4px;
		border-radius: 3px;
		background: rgba(15, 23, 42, 0.86);
		color: #f8fafc;
		font-size: 9px;
		font-weight: 700;
		line-height: 1.35;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	:global(.bml-label.bml-mine) {
		color: #86efac;
	}

	:global(.bml-marching .maplibregl-marker),
	:global(.bml-marching .bml-unit) {
		cursor: crosshair;
	}

	@media (prefers-reduced-motion: reduce) {
		:global(.bml-unit) {
			transition: none;
		}
		:global(.bml-unit.bml-selected::after) {
			animation: none;
			opacity: 0.9;
		}
	}
</style>
