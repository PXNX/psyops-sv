<!-- src/routes/(authenticated)/(dock)/map/+page.svelte -->
<!-- The situational-awareness map: a dark world map with a base layer
     (political, blocs, wars, weather, terrain or a heatmap) and tactical
     overlays for the viewer's side: own forces (blue frames), hostile forces
     known through fresh intel (red diamonds; "?" where contested and
     unknown), battles with range rings and axes of attack, and recon cover.
     Left: layer rail. Right: search and tools. Bottom: status bar. Tapping a
     region opens a side panel (desktop) or bottom sheet (phone). -->
<script lang="ts">
	import panzoom, { type PanZoom } from "panzoom";
	import { enhance, type SubmitFunction } from "$app/forms";
	import { invalidateAll } from "$app/navigation";
	import { onMount, tick } from "svelte";
	import type { PageData } from "./$types";
	import { getRegionName, regionCoatUrl } from "#lib/utils/formatting.js";
	import { ageLabel, countdown, formatLatLon, kmPerMapUnit, mapToLatLon, niceKm } from "#lib/utils/military.js";
	import { toastResult } from "#lib/ui/toast.svelte.js";
	import { celebrate } from "#lib/utils/celebrate.js";
	import Logo from "#lib/component/Logo.svelte";
	import Tutorial from "#lib/component/Tutorial.svelte";
	import BottomSheet from "#lib/component/BottomSheet.svelte";
	import CommanderRankBadge from "#lib/component/CommanderRankBadge.svelte";
	import ShipRankBadge from "#lib/component/ShipRankBadge.svelte";
	import ShipRankMeter from "#lib/component/ShipRankMeter.svelte";
	import { Badge, Button, DatePicker, IconButton, buttonClass } from "#lib/component/ui/index.js";
	import {
		AttackArrow,
		RangeRing,
		ReconSector,
		TACTICAL,
		UnitBadge,
		UnitSymbol
	} from "#lib/component/tactical/index.js";
	import {
		EEZ,
		HEX_BOUNDS,
		SHIP_CLASSES,
		aggregateShipRank,
		shipRankMix,
		airCombatStrength,
		airspaceSectorOf,
		coastRingsFromPath,
		eezHexes,
		forceHullStrength,
		hexFromLatLon,
		hexKey,
		hexDistance,
		hexesInRange,
		hexToMap,
		inInlandWater,
		mapHexSize,
		mapToHex,
		hexPolygonMap,
		hexUnionPath,
		parseHexKey,
		portBlockadedByMines,
		seaZoneHexes,
		seaZoneIds,
		seaZoneName,
		seaZoneOf,
		seaZoneCentre,
		UNIT_CATEGORIES,
		MILITARY_UNIT_TEMPLATES,
		WEATHER_LABEL,
		WEATHER_WINDOW_HOURS,
		COVER_LABEL,
		regionConditions,
		weatherAt,
		seaConditionAt,
		SEA_CONDITION_LABEL,
		type MapPoint
	} from "#lib/config/index.js";
	import IconSearch from "~icons/fluent/search-20-regular";
	import IconZoomIn from "~icons/fluent/zoom-in-20-regular";
	import IconZoomOut from "~icons/fluent/zoom-out-20-regular";
	import IconMyLocation from "~icons/fluent/my-location-20-regular";
	import IconReset from "~icons/fluent/arrow-reset-20-regular";
	import IconFlag from "~icons/fluent/flag-20-regular";
	import IconTeam from "~icons/fluent/people-team-20-regular";
	import IconFire from "~icons/fluent/fire-20-regular";
	import IconWeather from "~icons/fluent/weather-partly-cloudy-day-20-regular";
	import IconMountain from "~icons/fluent/mountain-location-bottom-20-regular";
	import IconHeat from "~icons/fluent/data-area-20-regular";
	import IconShield from "~icons/fluent/shield-20-regular";
	import IconTarget from "~icons/fluent/target-20-regular";
	import IconFlash from "~icons/fluent/flash-20-regular";
	import IconRadar from "~icons/fluent/radar-20-regular";
	import IconDismiss from "~icons/fluent/dismiss-20-regular";
	import IconDocument from "~icons/fluent/document-search-20-regular";
	import IconHistory from "~icons/fluent/history-20-regular";
	import IconChevronRight from "~icons/fluent/chevron-right-20-regular";
	import IconSea from "~icons/fluent/water-24-regular";
	import IconMultiSelect from "~icons/fluent/multiselect-24-regular";
	import IconNavalMode from "~icons/fluent/vehicle-ship-24-regular";
	import IconLandMode from "~icons/fluent/map-24-regular";
	import IconAerialMode from "~icons/fluent/airplane-24-regular";
	import IconGlobe from "~icons/fluent/globe-20-regular";
	import IconLayers from "~icons/fluent/layer-20-regular";
	import IconPing from "~icons/fluent/location-ripple-20-filled";
	import { mapPings, PingLayer, PingTool, StrategicMap } from "#lib/component/map/index.js";
	import SensorImage from "#lib/component/recon/SensorImage.svelte";
	import { buildSeaScene, seaFrameInput, type SeaImageryInput } from "#lib/utils/sea-image.js";

	let { data }: { data: PageData } = $props();
	let historyOpen = $state(false);

	/** Shared enhance handler for the small assignment forms: refresh and toast. */
	const enhanceAction: SubmitFunction =
		() =>
		async ({ result, update }) => {
			await update();
			toastResult(result);
		};

	const mapSteps = [
		{
			id: "naval",
			title: "1. Naval mode",
			body: "Click the ship icon in the top-left rail. The sea hex grid, EEZs, named sea zones and your task forces come to the front while the regions stay visible.",
			target: '[data-tutorial="naval-mode"]',
			done: "mode-naval",
			manual: "Show mode",
			art: "naval" as const
		},
		{
			id: "hex",
			title: "2. Select a hex",
			body: "Click a coloured hexagon. The panel shows coordinates, EEZ, sea zone, port level with dock queue and blockade, ships and mines — plus a link to the navy console. Click a ship or fleet marker for its card.",
			target: '[data-tutorial="hex-cell"]',
			done: "hex-selected",
			art: "hex" as const
		},
		{
			id: "aerial",
			title: "3. Airspace view",
			body: "Click the aircraft icon. Several hexes and the regions above them become sectors LR-A1 … with air-superiority bars, airbases, radar and weather.",
			target: '[data-tutorial="aerial-mode"]',
			done: "mode-aerial",
			manual: "Show mode",
			art: "aerial" as const
		},
		{
			id: "history",
			title: "4. Map history",
			body: "Use the History button in the right-hand toolbar to open the date picker, then pick any saved day. The same map replays who held what on that day.",
			target: '[data-tutorial="map-history"]',
			manual: "Open history",
			art: "history" as const
		},
		{
			id: "done",
			title: "5. Done",
			body: "The technical background is in /docs/map-modes and /docs/navy. Restart the tour from your profile or the docs index.",
			manual: "Finish",
			art: "land" as const
		}
	];

	// ── Palette (theme variables; set as inline styles on the SVG) ──────────
	const LAND = "var(--color-base-300)";
	const BORDER = "var(--color-base-100)";
	const mixOn = (color: string, pct: number) => `color-mix(in oklab, ${color} ${pct}%, ${LAND})`;

	// Scene size = the world map's viewBox, so map units are CSS px at zoom 1.
	const SVG_WIDTH = 1400;
	const SVG_HEIGHT = 600;
	const DRAG_THRESHOLD = 8;

	// ── Layers ───────────────────────────────────────────────────────────────
	type Base = "political" | "blocs" | "wars" | "weather" | "terrain" | "residents" | "powerplants" | string;
	type MapMode = "naval" | "land" | "aerial";
	let mode = $state<MapMode>("land");
	let base = $state<Base>("political");
	/** Optional second rendering of the same data: the MapLibre strategic view. */
	let strategicOpen = $state(false);
	let overlays = $state({ friendly: true, hostile: true, battles: true, recon: true, strikes: true, sea: true });
	let heatOpen = $state(false);

	const RESOURCES: Record<string, string> = {
		oil: "Oil",
		aluminium: "Aluminium",
		rubber: "Rubber",
		tungsten: "Tungsten",
		steel: "Steel",
		chromium: "Chromium"
	};
	const HEAT_LAYERS = [
		{ value: "residents", label: "Residents" },
		{ value: "powerplants", label: "Power plants" },
		...Object.entries(RESOURCES).map(([value, label]) => ({ value, label }))
	];
	const BASE_LAYERS = [
		{ value: "political", label: "Political", icon: IconFlag },
		{ value: "blocs", label: "Blocs", icon: IconTeam },
		{ value: "wars", label: "Wars", icon: IconFire },
		{ value: "weather", label: "Weather", icon: IconWeather },
		{ value: "terrain", label: "Terrain & cover", icon: IconMountain }
	];
	const OVERLAYS = [
		{ key: "friendly", label: "Own forces", icon: IconShield },
		{ key: "hostile", label: "Known hostile forces", icon: IconTarget },
		{ key: "battles", label: "Battles & axes of attack", icon: IconFlash },
		{ key: "recon", label: "Recon coverage", icon: IconRadar },
		{ key: "strikes", label: "Airstrikes (24 h)", icon: IconFire },
		{ key: "sea", label: "Hex sea, EEZ & ports", icon: IconSea }
	] as const;
	const MODES = [
		{ value: "land", label: "Land", icon: IconLandMode },
		{ value: "naval", label: "Naval", icon: IconNavalMode },
		{ value: "aerial", label: "Aerial", icon: IconAerialMode }
	] as const;
	function setMode(next: MapMode) {
		mode = next;
		if (next !== "land") {
			window.dispatchEvent(
				new CustomEvent("psyops:tutorial", { detail: next === "naval" ? "mode-naval" : "mode-aerial" })
			);
		}
	}
	const isHeat = $derived(HEAT_LAYERS.some((l) => l.value === base));

	// ── Map state ────────────────────────────────────────────────────────────
	let instance: PanZoom | null = $state(null);
	let viewportEl = $state<HTMLElement | null>(null);
	let sceneEl = $state<HTMLElement | null>(null);
	let panelEl = $state<HTMLElement | null>(null);
	let transform = $state({ x: 0, y: 0, scale: 1 });
	let minZoom = 0.1;
	let centroids = $state<Record<number, { x: number; y: number; r: number }>>({});
	let cursor = $state<{ x: number; y: number } | null>(null);
	let hoverHexKey = $state<string | null>(null);
	let selectedId = $state<number | null>(null);
	let selectedHexKey = $state<string | null>(null);
	/** Ctrl/Cmd-click (or the pin toggle on touch) adds hexes to a group order. */
	let selectedHexKeys = $state<Set<string>>(new Set());
	/** Naval mode cards: a hull, a task force, a sea zone, the fleet log. */
	let selectedShipId = $state<number | null>(null);
	let selectedFleetId = $state<number | null>(null);
	let selectedZoneId = $state<string | null>(null);
	let eventsOpen = $state(false);
	let multiSelect = $state(false);
	let seaSensor = $state("");
	let showSeaImage = $state(false);
	let showCoastImage = $state(false);
	$effect(() => {
		if (!seaSensor && data.sea.sensors?.length) seaSensor = data.sea.sensors[0]!.id;
	});
	/** Hexes whose centre falls inside a land path — filled in once the SVG mounts. */
	let landHexKeys = $state<Set<string>>(new Set());
	/** Hexes with at least one open-sea sample: coastal hexes count too. */
	let waterHexKeys = $state<Set<string>>(new Set());
	/** Coastal regions whose outline has no ring facing the open sea. */
	let lakeOnlyRegionIds = $state<Set<number>>(new Set());
	/** Outline samples of each coastal region, in world-map units. */
	let coastlines = $state<
		{ regionId: number; stateId: number; color: string; d: string; points: { x: number; y: number }[] }[]
	>([]);
	let seaGeometryReady = $state(false);
	/** Each region's outline `d`, read once at mount (the shapes never change). */
	const regionPathD = new Map<number, string>();
	/** Aerial mode: the air sector under the pointer and the one picked. */
	let hoverSectorId = $state<string | null>(null);
	let selectedSectorId = $state<string | null>(null);
	/** Aerial panel: assign a wing to the picked sector or to a division. */
	let airAssignMode = $state<"sector" | "division">("sector");
	let airAssignWingId = $state("");
	let airAssignDivisionId = $state("");
	/** Naval mode: a coastal region's EEZ band under the pointer and the one
	 *  picked (by its region id); the hex clicked inside it can be drilled into. */
	let hoverEezId = $state<number | null>(null);
	let selectedEezId = $state<number | null>(null);
	let selectedEezHexKey = $state<string | null>(null);
	let highlightedId = $state<number | null>(null);
	let highlightTimeout: ReturnType<typeof setTimeout> | null = null;
	let now = $state(new Date());
	let isDesktop = $state(false);
	let sheetOpen = $state(false);
	let layersOpen = $state(false);
	/** Rendered size of the pan viewport: drives the chart-edge graticule labels. */
	let viewW = $state(0);
	let viewH = $state(0);
	/** The region card's open tab and the chart key's open group. */
	type RegionTab = "situation" | "forces" | "intel";
	let regionTab = $state<RegionTab>("situation");
	type KeyGroup = "base" | "tactical" | "naval" | "air";
	let keyGroup = $state<KeyGroup | null>("tactical");
	const KEY_GROUPS = [
		{ id: "base", label: "Base" },
		{ id: "tactical", label: "Tactical" },
		{ id: "naval", label: "Naval" },
		{ id: "air", label: "Air" }
	] as const;
	const toggleKey = (group: KeyGroup) => (keyGroup = keyGroup === group ? null : group);

	// The 692 KB world SVG is loaded as its own chunk after hydration instead of
	// being inlined into this route's JS: the page script drops from ~850 KB to
	// ~155 KB and the artwork gets its own immutable, cacheable file. The map is
	// interactive-only anyway, and every derived layer already reacts to
	// WorldMap changing. Kept as ?raw (not ?url) so the icon svgo pipeline does
	// not strip the artwork's fill/stroke attributes.
	let WorldMap = $state("");
	onMount(() => {
		let cancelled = false;
		import("#lib/assets/worldmap3.svg?raw")
			.then((module) => {
				if (!cancelled) WorldMap = module.default;
			})
			.catch(() => {
				/* the map shell stays usable; region paths just never appear */
			});
		return () => {
			cancelled = true;
		};
	});

	onMount(() => {
		const mq = window.matchMedia("(min-width: 768px)");
		const set = () => (isDesktop = mq.matches);
		set();
		mq.addEventListener("change", set);
		const t = setInterval(() => (now = new Date()), 60_000);
		return () => {
			mq.removeEventListener("change", set);
			clearInterval(t);
		};
	});

	const sa = $derived(data.sa);
	const sideStates = $derived(new Set(sa?.side?.stateIds ?? []));
	const enemyStates = $derived(new Set(sa?.enemyStateIds ?? []));
	const pings = mapPings(
		() => sa?.side?.stateId ?? null,
		() => data.pings,
		() => now
	);
	/** Coastal regions, minus the ones whose only water is an inland lake. */
	const coastalIds = $derived(
		new Set(data.sea.coastalRegions.filter((r) => !lakeOnlyRegionIds.has(r.id)).map((r) => r.id))
	);
	/** Every region on the shore, owned or not: the ones naval mode deals with. */
	const shoreIds = $derived(
		new Set(
			Object.entries(data.regionMap)
				.filter(([id, r]) => r.terrain === "shore" && !lakeOnlyRegionIds.has(Number(id)))
				.map(([id]) => Number(id))
		)
	);
	const showSea = $derived(mode !== "land");
	const showLand = $derived(mode !== "naval");
	const stateById = $derived(new Map(data.states.map((s) => [s.id, s])));
	const k = $derived(1 / Math.max(transform.scale, 0.05)); // map units per screen px

	// Sea state rolls in six-hour windows and weather in three-hour ones. Key
	// the heavy map layers to those windows instead of the one-minute clock, so
	// the 692 KB world SVG is not rebuilt (and re-parsed) every minute.
	const seaWindow = $derived(Math.floor(now.getTime() / (6 * 3_600_000)));
	const seaClock = $derived(new Date(seaWindow * 6 * 3_600_000));
	const weatherWindow = $derived(Math.floor(now.getTime() / (WEATHER_WINDOW_HOURS * 3_600_000)));
	const weatherClock = $derived(new Date(weatherWindow * WEATHER_WINDOW_HOURS * 3_600_000));

	// ── Region colouring ─────────────────────────────────────────────────────
	function maxOf(fn: (r: (typeof data.regionMap)[number]) => number) {
		let m = 0;
		for (const r of Object.values(data.regionMap)) m = Math.max(m, fn(r));
		return m;
	}

	function fillFor(id: number, r: (typeof data.regionMap)[number], maxHeat: number): string {
		switch (base) {
			case "political":
				return r.stateId && data.stateColorMap[r.stateId] ? mixOn(data.stateColorMap[r.stateId], 80) : LAND;
			case "blocs":
				return r.stateId && data.blocColorMap?.[r.stateId] ? mixOn(data.blocColorMap[r.stateId], 70) : LAND;
			case "wars":
				if (!r.stateId) return LAND;
				if (sideStates.has(r.stateId)) return mixOn("var(--color-secondary)", 64);
				if (enemyStates.has(r.stateId)) return mixOn("var(--color-error)", 64);
				if (data.warAttackerStateIds?.has(r.stateId) || data.warDefenderStateIds?.has(r.stateId))
					return mixOn("var(--color-warning)", 40);
				return LAND;
			case "weather": {
				const w = weatherAt(id, weatherClock);
				return w === "clear"
					? LAND
					: w === "cloudy"
						? mixOn("var(--color-base-content)", 28)
						: w === "rain"
							? mixOn("var(--color-primary)", 52)
							: mixOn("var(--color-base-content)", 46);
			}
			case "terrain": {
				const c = r.cover;
				return c === "forest"
					? mixOn("var(--color-success)", 50)
					: c === "urban"
						? mixOn("var(--color-base-content)", 40)
						: c === "mountain"
							? mixOn("var(--color-warning)", 44)
							: mixOn("var(--color-success)", 14);
			}
			default: {
				const v = heatValue(r);
				if (!v || !maxHeat) return LAND;
				const color =
					base === "residents"
						? "var(--color-success)"
						: base === "powerplants"
							? "var(--color-warning)"
							: "var(--color-primary)";
				return mixOn(color, Math.round(24 + 76 * Math.min(v / maxHeat, 1)));
			}
		}
	}

	function heatValue(r: (typeof data.regionMap)[number]) {
		if (base === "residents") return r.residentCount ?? 0;
		if (base === "powerplants") return r.powerplantCount ?? 0;
		return (r.resources as Record<string, number>)[base] ?? 0;
	}

	/**
	 * The outline of the selected (or searched) region. Region shapes share
	 * their edges with the neighbours drawn after them, so stroking the region
	 * path itself only shows the parts that no later path covers. One overlay
	 * path, drawn last with the region's whole `d` (every subpath and island),
	 * shows the full border. Non-scaling stroke keeps it 0.75 px at every zoom.
	 */
	let outlineEl: SVGPathElement | null = null;
	function regionOutline(svg: Element): SVGPathElement {
		if (outlineEl?.parentNode === svg) return outlineEl;
		outlineEl = document.createElementNS("http://www.w3.org/2000/svg", "path");
		outlineEl.setAttribute("class", "region-outline");
		outlineEl.setAttribute("fill", "none");
		outlineEl.setAttribute("pointer-events", "none");
		outlineEl.setAttribute("vector-effect", "non-scaling-stroke");
		svg.appendChild(outlineEl);
		return outlineEl;
	}

	function colorRegions(root: Element) {
		const maxHeat = isHeat ? maxOf(heatValue) : 0;
		// Selection wins over the transient search flash. An object, not two
		// `let`s: assignments inside the forEach callback are invisible to
		// TypeScript's narrowing when read after the loop.
		const pick: { el: SVGElement | null; color: string } = { el: null, color: "var(--color-primary)" };
		root.querySelectorAll("path[id]").forEach((path) => {
			const el = path as SVGElement;
			const id = parseInt(path.id, 10);
			if (isNaN(id)) {
				if (!path.closest("defs")) {
					el.style.fill = LAND;
					el.classList.add("region-inert");
				}
				return;
			}
			const r = data.regionMap[id];
			// Regions stay visible in naval mode: the sea overlays sit on the
			// world map rather than replacing the political/base layer. Inland
			// regions have nothing to do with the sea, so they dim and stop
			// taking clicks there.
			const inland = mode === "naval" && !shoreIds.has(id);
			let fill = r ? fillFor(id, r, maxHeat) : LAND;
			// Aerial mode tints each region with its air sector's hue.
			const sector = mode === "aerial" ? regionSector.get(id) : undefined;
			if (sector) {
				const hot = sector === selectedSectorId || sector === hoverSectorId;
				fill = `color-mix(in oklab, ${sectorHue(sector)} ${hot ? 55 : 32}%, ${fill})`;
			}
			// Stay opaque: the EEZ shapes beneath must not show through the land.
			el.style.fill = inland ? `color-mix(in oklab, ${fill} 45%, var(--color-surface-0))` : fill;
			el.style.opacity = "1";
			el.style.stroke = BORDER;
			el.classList.toggle("region-inland", inland);
			const flash = id === highlightedId;
			el.classList.toggle("region-highlight", flash);
			if (id === selectedId) {
				pick.el = el;
				pick.color = "var(--color-primary)";
			} else if (flash && !pick.el) {
				pick.el = el;
				pick.color = "var(--color-warning)";
			}
		});
		const svg = root.querySelector("#panzoom-element") ?? root;
		const outline = regionOutline(svg);
		const d = pick.el?.getAttribute("d");
		if (d) {
			if (outline.getAttribute("d") !== d) outline.setAttribute("d", d);
			outline.style.stroke = pick.color;
			outline.style.display = "";
			svg.appendChild(outline); // above every region, whatever the draw order
		} else {
			outline.style.display = "none";
		}
	}

	$effect(() => {
		// Re-run on layer, selection and weather window (fill and outline).
		void base;
		void selectedId;
		void highlightedId;
		void weatherWindow;
		void sideStates;
		void mode;
		void coastalIds;
		void shoreIds;
		void regionSector;
		void hoverSectorId;
		void selectedSectorId;
		if (instance && sceneEl) colorRegions(sceneEl);
	});

	$effect(() => {
		// {@html worldSvg} replaces the world-map DOM; restore its fills after.
		void worldSvg;
		void tick().then(() => {
			if (instance && sceneEl) colorRegions(sceneEl);
		});
	});

	// ── Panzoom ──────────────────────────────────────────────────────────────
	function viewportSize() {
		const rect = viewportEl?.getBoundingClientRect();
		if (!rect || rect.width < 1 || rect.height < 1) return { width: window.innerWidth, height: window.innerHeight };
		return { width: rect.width, height: rect.height };
	}

	function constrain() {
		if (!instance) return;
		const t = instance.getTransform();
		const { width, height } = viewportSize();
		const sw = SVG_WIDTH * t.scale;
		const sh = SVG_HEIGHT * t.scale;
		const x = sw > width ? Math.max(width - sw, Math.min(0, t.x)) : (width - sw) / 2;
		const y = sh > height ? Math.max(height - sh, Math.min(0, t.y)) : (height - sh) / 2;
		if (x !== t.x || y !== t.y) instance.moveTo(x, y);
	}

	/** Subsample outlines to about `budget` points, spread over all rings. */
	function sampleRings(rings: MapPoint[][], budget: number): MapPoint[] {
		const total = rings.reduce((sum, ring) => sum + ring.length, 0);
		if (!total) return [];
		const step = Math.max(1, Math.floor(total / budget));
		const out: MapPoint[] = [];
		for (const ring of rings) for (let i = 0; i < ring.length; i += step) out.push(ring[i]!);
		return out;
	}

	function initPanzoom(node: HTMLElement) {
		sceneEl = node;
		colorRegions(node);

		// Centroid and rough radius of every region, for placing symbols. Keep
		// each path and its bbox: together they are an exact land test for the
		// sea grid, and the outlines give us real coastlines for EEZ claims.
		const c: Record<number, { x: number; y: number; r: number }> = {};
		const landBoxes: { el: SVGPathElement; x0: number; y0: number; x1: number; y1: number }[] = [];
		const pathById = new Map<number, SVGPathElement>();
		node.querySelectorAll("path[id]").forEach((p) => {
			const el = p as SVGPathElement;
			const id = parseInt(p.id, 10);
			if (isNaN(id) || !data.regionMap[id] || el.closest("defs")) return;
			const b = el.getBBox();
			c[id] = { x: b.x + b.width / 2, y: b.y + b.height / 2, r: Math.max(2, Math.hypot(b.width, b.height) / 2) };
			landBoxes.push({ el, x0: b.x - 0.5, y0: b.y - 0.5, x1: b.x + b.width + 0.5, y1: b.y + b.height + 0.5 });
			pathById.set(id, el);
			regionPathD.set(id, el.getAttribute("d") ?? "");
		});
		centroids = c;

		const probe = new DOMPoint(0, 0);
		const isLand = (x: number, y: number) => {
			probe.x = x;
			probe.y = y;
			for (const b of landBoxes) {
				if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) continue;
				if (b.el.isPointInFill(probe)) return true;
			}
			return false;
		};

		// Classify every outline by ring nesting. Rings contained in another
		// ring of the same path are holes in the land: inland water (a lake or
		// inland sea), not coast. Sampling them as coast would grow an EEZ,
		// a port and a "coastal" flag around a lake.
		const inland: MapPoint[][] = [];
		const seaRingsById = new Map<number, MapPoint[][]>();
		const lakeOnly = new Set<number>();
		for (const [id, el] of pathById) {
			const d = regionPathD.get(id) ?? "";
			const coastal = coastalIds.has(id);
			// A single-ring outline cannot contain a hole; skip the parse unless
			// its coast rings are needed.
			if (!coastal && (d.match(/[Mm]/g)?.length ?? 0) < 2) continue;
			const { rings: ringCount, sea, inland: holes } = coastRingsFromPath(d);
			if (holes.length) inland.push(...holes);
			if (!coastal || !ringCount) continue;
			seaRingsById.set(id, sea);
			if (!sea.length) lakeOnly.add(id);
		}
		lakeOnlyRegionIds = lakeOnly;

		/** Water that is not land and not an enclosed lake. */
		const isSea = (x: number, y: number) => !isLand(x, y) && !inInlandWater({ x, y }, inland);

		const land = new Set<string>();
		const water = new Set<string>();
		const radius = mapHexSize() * 0.7;
		for (let r = HEX_BOUNDS.minR; r <= HEX_BOUNDS.maxR; r++) {
			for (let q = HEX_BOUNDS.minQ; q <= HEX_BOUNDS.maxQ; q++) {
				const key = hexKey({ q, r });
				const centre = hexToMap({ q, r });
				if (isLand(centre.x, centre.y)) land.add(key);
				let wet = isSea(centre.x, centre.y);
				for (let i = 0; i < 6 && !wet; i++) {
					const a = ((60 * i - 30) * Math.PI) / 180;
					if (isSea(centre.x + radius * Math.cos(a), centre.y + radius * Math.sin(a))) wet = true;
				}
				if (wet) water.add(key);
			}
		}
		landHexKeys = land;
		waterHexKeys = water;

		// Sample the open-sea outline of each coastal region. EEZs grow out
		// from these points, so an irregular coast produces an irregular EEZ
		// and neighbouring claims meet at the coast instead of at a centroid.
		// Inland water rings are left out: a lake is not a coast.
		coastlines = data.sea.coastalRegions.flatMap((region) => {
			const rings = seaRingsById.get(region.id);
			const points = sampleRings(rings ?? [], 120);
			if (!points.length) {
				// Not in the SVG: fall back to the centroid. In the SVG but
				// with no sea-facing ring: lake-only, so not coastal at all.
				if (rings) return [];
				points.push(hexToMap(hexFromLatLon(region.latitude, region.longitude)));
			}
			return [
				{
					regionId: region.id,
					stateId: region.stateId,
					color: data.stateColorMap[region.stateId] ?? "#38bdf8",
					d: regionPathD.get(region.id) ?? "",
					points
				}
			];
		});
		seaGeometryReady = true;

		const { width, height } = viewportSize();
		minZoom = Math.max(width / SVG_WIDTH, height / SVG_HEIGHT, 0.1);
		instance = panzoom(node, { bounds: false, maxZoom: 60, minZoom, smoothScroll: false });
		const sync = () => {
			constrain();
			const t = instance!.getTransform();
			transform = { x: t.x, y: t.y, scale: t.scale };
		};
		instance.on("transform", sync);

		const start = data.currentUserRegionId ? c[data.currentUserRegionId] : null;
		if (start) {
			const z = Math.max(minZoom, 5);
			instance.zoomAbs(0, 0, z);
			instance.moveTo(width / 2 - start.x * z, height / 2 - start.y * z);
		} else {
			resetView();
		}
		sync();

		const onResize = () => {
			const { width, height } = viewportSize();
			const next = Math.max(width / SVG_WIDTH, height / SVG_HEIGHT, 0.1);
			const wasFit = instance!.getTransform().scale <= minZoom * 1.01;
			minZoom = next;
			instance!.setMinZoom(next);
			if (wasFit) resetView();
			sync();
		};
		window.addEventListener("resize", onResize);
		window.visualViewport?.addEventListener("resize", onResize);
		return {
			destroy() {
				window.removeEventListener("resize", onResize);
				window.visualViewport?.removeEventListener("resize", onResize);
				instance?.dispose();
			}
		};
	}

	function resetView() {
		if (!instance) return;
		const { width, height } = viewportSize();
		instance.zoomAbs(0, 0, minZoom);
		instance.moveTo((width - SVG_WIDTH * minZoom) / 2, (height - SVG_HEIGHT * minZoom) / 2);
	}

	function zoomBy(factor: number) {
		if (!instance || !viewportEl) return;
		const rect = viewportEl.getBoundingClientRect();
		instance.smoothZoom(rect.left + rect.width / 2, rect.top + rect.height / 2, factor);
	}

	/** Fly to a box in map units. */
	function flyTo(box: { x: number; y: number; w: number; h: number }, maxZoom = 6) {
		if (!instance) return;
		const { width, height } = viewportSize();
		const z = Math.max(
			minZoom,
			Math.min(maxZoom, (width * 0.6) / Math.max(box.w, 1), (height * 0.6) / Math.max(box.h, 1))
		);
		const cx = box.x + box.w / 2;
		const cy = box.y + box.h / 2;
		instance.zoomAbs(0, 0, z);
		instance.smoothMoveTo(width / 2 - cx * z, height / 2 - cy * z);
	}

	function focusRegion(id: number, select = true) {
		const c = centroids[id];
		if (!c) return;
		flyTo({ x: c.x - c.r, y: c.y - c.r, w: c.r * 2, h: c.r * 2 }, 6);
		highlightedId = id;
		if (highlightTimeout) clearTimeout(highlightTimeout);
		highlightTimeout = setTimeout(() => (highlightedId = null), 3000);
		if (select) openRegion(id);
	}

	function focusState(stateId: number) {
		let x0 = Infinity,
			y0 = Infinity,
			x1 = -Infinity,
			y1 = -Infinity;
		for (const [id, r] of Object.entries(data.regionMap)) {
			const c = centroids[Number(id)];
			if (r.stateId !== stateId || !c) continue;
			x0 = Math.min(x0, c.x - c.r);
			y0 = Math.min(y0, c.y - c.r);
			x1 = Math.max(x1, c.x + c.r);
			y1 = Math.max(y1, c.y + c.r);
		}
		if (isFinite(x0)) flyTo({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, 8);
	}

	// ── Pointer: tap vs drag, cursor position ───────────────────────────────
	let downX = 0;
	let downY = 0;
	function onPointerDown(e: PointerEvent) {
		if (!e.isPrimary) return;
		downX = e.clientX;
		downY = e.clientY;
	}
	/** Pointer position in world-map units (the 1400×600 SVG space). */
	function mapPoint(e: PointerEvent) {
		const rect = viewportEl!.getBoundingClientRect();
		return {
			x: (e.clientX - rect.left - transform.x) / transform.scale,
			y: (e.clientY - rect.top - transform.y) / transform.scale
		};
	}
	/** The sea hex under the pointer: a grid cell carries its key, and the EEZ
	 *  band (which covers the inner cells) is resolved from the map position. */
	function hexKeyAt(e: PointerEvent): string | null {
		const target = e.target as Element | null;
		const cell = target?.closest?.("[data-hex]")?.getAttribute("data-hex");
		if (cell) return cell;
		if (!viewportEl || !target?.closest?.("[data-eez]")) return null;
		const p = mapPoint(e);
		return hexKey(mapToHex(p.x, p.y));
	}
	/** The coastal region whose EEZ band is under the pointer, if any. */
	function eezAt(e: PointerEvent): number | null {
		const id = (e.target as Element | null)?.closest?.("[data-eez]")?.getAttribute("data-eez");
		return id ? Number(id) : null;
	}
	/** Aerial mode: the air sector under the pointer. A region, its EEZ band
	 *  and a sea cell each resolve to their sector; anything else (open map)
	 *  falls back to the sector grid. */
	function sectorAt(e: PointerEvent): string | null {
		if (!viewportEl) return null;
		const target = e.target as Element | null;
		const eez = target?.closest?.("[data-eez]")?.getAttribute("data-eez");
		if (eez) return regionSector.get(Number(eez)) ?? null;
		const cell = target?.closest?.("[data-hex]")?.getAttribute("data-hex");
		if (cell) return hexSector(cell);
		const id = target instanceof SVGPathElement ? parseInt(target.id, 10) : NaN;
		if (!isNaN(id) && regionSector.has(id)) return regionSector.get(id)!;
		const p = mapPoint(e);
		return airspaceSectorOf(mapToHex(p.x, p.y));
	}
	/** The region under the pointer: the world SVG gives every region path its id. */
	function regionAt(e: PointerEvent): number | null {
		let el = e.target as Element | null;
		for (let d = 0; el && d < 5; d++, el = el.parentElement) {
			const id = parseInt(el.id, 10);
			if (!isNaN(id) && id > 0 && data.regionMap[id]) return id;
		}
		return null;
	}
	function onPointerUp(e: PointerEvent) {
		if (!e.isPrimary || Math.hypot(e.clientX - downX, e.clientY - downY) > DRAG_THRESHOLD) return;
		if (pings.mark) {
			const point = mapPoint(e);
			void pings.place(point.x, point.y);
			return;
		}
		if (mode === "aerial") {
			selectedSectorId = sectorAt(e);
			selectedId = null;
			selectedHexKey = null;
			selectedHexKeys = new Set();
			sheetOpen = !!selectedSectorId;
			return;
		}
		const multi = e.ctrlKey || e.metaKey || multiSelect;
		// On land a region tap always wins: the sea grid is drawn on top of the
		// coastline, so hex-first would swallow taps on coastal regions.
		if (mode !== "naval") {
			const region = regionAt(e);
			if (region != null) {
				selectedEezId = null;
				openRegion(region);
				return;
			}
		}
		// Naval mode: a plain click on an EEZ band picks the whole zone.
		const eez = mode === "naval" && !multi ? eezAt(e) : null;
		if (eez != null) {
			selectedEezId = eez;
			selectedEezHexKey = hexKeyAt(e);
			selectedHexKey = null;
			selectedHexKeys = new Set();
			selectedId = null;
			sheetOpen = false;
			return;
		}
		const key = hexKeyAt(e);
		if (key) {
			selectedEezId = null;
			if (multi) {
				const next = new Set(selectedHexKeys);
				if (next.has(key)) next.delete(key);
				else next.add(key);
				selectedHexKeys = next;
			} else {
				selectedHexKeys = new Set([key]);
			}
			selectedHexKey = key;
			selectedId = null;
			sheetOpen = false;
			window.dispatchEvent(new CustomEvent("psyops:tutorial", { detail: "hex-selected" }));
			return;
		}
		const region = regionAt(e);
		if (region != null) {
			// Naval mode only deals with the coast.
			if (mode === "naval" && !shoreIds.has(region)) return;
			selectedEezId = null;
			openRegion(region);
		}
	}
	function onPointerMove(e: PointerEvent) {
		if (!viewportEl) return;
		if (mode === "aerial") {
			hoverHexKey = null;
			hoverSectorId = sectorAt(e);
		} else {
			hoverEezId = mode === "naval" ? eezAt(e) : null;
			hoverHexKey = hoverEezId != null ? null : hexKeyAt(e);
		}
		cursor = mapPoint(e);
	}

	function openRegion(id: number) {
		selectedEezId = null;
		selectedId = id;
		selectedHexKey = null;
		selectedHexKeys = new Set();
		regionTab = "situation";
		sheetOpen = true;
	}
	/** Pick one sea hex and close the other naval cards. */
	function selectHex(key: string) {
		selectedEezId = null;
		selectedHexKeys = new Set([key]);
		selectedHexKey = key;
		selectedId = null;
		selectedShipId = null;
		selectedFleetId = null;
		selectedZoneId = null;
		sheetOpen = false;
	}
	/** Naval cards are mutually exclusive: opening one closes the others. */
	function openZone(id: string) {
		selectedZoneId = id;
		selectedHexKey = null;
		selectedEezId = null;
		selectedShipId = null;
		selectedFleetId = null;
	}
	function openFleet(id: number) {
		selectedFleetId = id;
		selectedShipId = null;
		selectedHexKey = null;
		selectedEezId = null;
		selectedZoneId = null;
	}
	function openShip(id: number) {
		selectedShipId = id;
		selectedFleetId = null;
		selectedHexKey = null;
		selectedEezId = null;
		selectedZoneId = null;
	}
	/** Keyboard activation for the map's SVG markers (Enter/Space). */
	function activateKey(e: KeyboardEvent, run: () => void) {
		if (e.key !== "Enter" && e.key !== " ") return;
		e.preventDefault();
		run();
	}
	/** Colour a fleet-log entry by how violent it is. */
	function eventTone(kind: string): string {
		if (/battle|fire|sunk|mine|blockad|raid|strike/.test(kind)) return "var(--color-error)";
		if (/repair|construct|build|dock/.test(kind)) return "var(--color-warning)";
		return "#38bdf8";
	}
	function closeRegion() {
		selectedId = null;
		sheetOpen = false;
	}
	const REGION_TABS = [
		{ id: "situation", label: "Situation" },
		{ id: "forces", label: "Forces" },
		{ id: "intel", label: "Intel" }
	] as const;
	/** Arrow-key navigation for the region card's tab strip. */
	function onRegionTabKey(e: KeyboardEvent, index: number) {
		const n = REGION_TABS.length;
		let next = index;
		if (e.key === "ArrowRight") next = (index + 1) % n;
		else if (e.key === "ArrowLeft") next = (index - 1 + n) % n;
		else if (e.key === "Home") next = 0;
		else if (e.key === "End") next = n - 1;
		else return;
		e.preventDefault();
		regionTab = REGION_TABS[next]!.id;
		const tabs = (e.currentTarget as HTMLElement).parentElement?.querySelectorAll<HTMLElement>('[role="tab"]');
		tabs?.[next]?.focus();
	}
	$effect(() => {
		if (!sheetOpen && !isDesktop) {
			selectedId = null;
			selectedSectorId = null;
		}
	});
	$effect(() => {
		// Sectors only exist in aerial mode.
		if (mode !== "aerial") {
			selectedSectorId = null;
			hoverSectorId = null;
		}
		// EEZ bands and the naval cards exist only in naval mode.
		if (mode !== "naval") {
			selectedEezId = null;
			hoverEezId = null;
			selectedShipId = null;
			selectedFleetId = null;
			selectedZoneId = null;
		}
	});

	// ── Search ───────────────────────────────────────────────────────────────
	let query = $state("");
	let searchFocused = $state(false);
	const results = $derived.by(() => {
		const q = query.trim().toLowerCase();
		if (!q) return [];
		const stateHits = data.states
			.filter((s) => s.name.toLowerCase().includes(q))
			.slice(0, 3)
			.map((s) => ({ kind: "state" as const, id: s.id, name: s.name, sub: "State" }));
		const regionHits = Object.entries(data.regionMap)
			.map(([id, r]) => ({
				kind: "region" as const,
				id: Number(id),
				name: getRegionName(Number(id)),
				sub: r.stateId ? (stateById.get(r.stateId)?.name ?? "") : "Unclaimed"
			}))
			.filter((r) => r.name.toLowerCase().includes(q) || r.sub.toLowerCase().includes(q))
			.slice(0, 8 - stateHits.length);
		return [...stateHits, ...regionHits];
	});
	function pick(r: (typeof results)[number]) {
		if (r.kind === "state") focusState(r.id);
		else focusRegion(r.id);
		query = "";
		searchFocused = false;
	}

	// ── Status bar ───────────────────────────────────────────────────────────
	const statusCoords = $derived(cursor ? mapToLatLon(cursor.x, cursor.y) : null);
	const scaleBar = $derived.by(() => {
		const { width, height } = viewportEl ? viewportSize() : { width: 400, height: 400 };
		const cx = (width / 2 - transform.x) / transform.scale;
		const cy = (height / 2 - transform.y) / transform.scale;
		const kmPerPx =
			kmPerMapUnit(Math.max(0, Math.min(SVG_WIDTH, cx)), Math.max(0, Math.min(SVG_HEIGHT, cy))) / transform.scale;
		const km = niceKm(80 * kmPerPx);
		return { km, px: kmPerPx ? km / kmPerPx : 0 };
	});

	/** Chart-edge graticule labels: every 50 map units, decimated to legible spacing. */
	function degLabel(value: number, axis: "lat" | "lon"): string {
		const hemi = axis === "lat" ? (value >= 0 ? "N" : "S") : value >= 0 ? "E" : "W";
		return `${Math.abs(value).toFixed(1)}°${hemi}`;
	}
	const edgeTicks = $derived.by(() => {
		const out = { lon: [] as { at: number; label: string }[], lat: [] as { at: number; label: string }[] };
		if (!isDesktop || !viewW || !viewH) return out;
		const scale = transform.scale;
		if (!Number.isFinite(scale) || scale <= 0) return out;
		const minGap = 84;
		const x0 = Math.max(0, Math.min(SVG_WIDTH, -transform.x / scale));
		const x1 = Math.max(0, Math.min(SVG_WIDTH, (viewW - transform.x) / scale));
		const y0 = Math.max(0, Math.min(SVG_HEIGHT, -transform.y / scale));
		const y1 = Math.max(0, Math.min(SVG_HEIGHT, (viewH - transform.y) / scale));
		let last = -Infinity;
		for (let x = 0; x <= SVG_WIDTH; x += 50) {
			const sx = transform.x + x * scale;
			if (sx < 30 || sx > viewW - 30 || sx - last < minGap) continue;
			out.lon.push({ at: sx, label: degLabel(mapToLatLon(x, (y0 + y1) / 2).lon, "lon") });
			last = sx;
		}
		last = -Infinity;
		for (let y = 0; y <= SVG_HEIGHT; y += 50) {
			const sy = transform.y + y * scale;
			if (sy < 30 || sy > viewH - 30 || sy - last < minGap) continue;
			out.lat.push({ at: sy, label: degLabel(mapToLatLon((x0 + x1) / 2, y).lat, "lat") });
			last = sy;
		}
		return out;
	});

	/** Date-time group for the title block: DDHHMMZ MMM YY (UTC). */
	const dtg = $derived.by(() => {
		const d = now;
		const pad = (n: number) => String(n).padStart(2, "0");
		const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
		return `${pad(d.getUTCDate())}${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}Z ${months[d.getUTCMonth()]} ${String(
			d.getUTCFullYear()
		).slice(-2)}`;
	});

	/** Chart scale denominator from the live scale bar (1 screen px ≈ 0.2646 mm). */
	const scaleDenominator = $derived.by(() => {
		if (!scaleBar.px || !scaleBar.km) return null;
		const n = (scaleBar.km * 1000) / (scaleBar.px * 0.000264583);
		if (!Number.isFinite(n) || n <= 0) return null;
		const p = 10 ** Math.floor(Math.log10(n));
		const f = n / p;
		return (f >= 5 ? 5 : f >= 2 ? 2 : 1) * p;
	});
	function formatScale(n: number | null): string {
		if (!n) return "1:—";
		if (n >= 1e6) return `1:${(n / 1e6).toFixed(1).replace(/\.0$/, "")}M`;
		if (n >= 1e3) return `1:${Math.round(n / 1e3)}K`;
		return `1:${Math.round(n)}`;
	}
	/** "shore" → "Shore", "mountain_pass" → "Mountain Pass". */
	function titleCase(value: string | null | undefined): string {
		if (!value) return "Unknown";
		return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
	}
	/** What the sky does to electro-optical sensors, in three words. */
	function skyState(weather: string, night: boolean): string {
		if (weather === "cloudy" || weather === "rain") return "EO blocked";
		return night ? "EO degraded" : "EO clear";
	}

	// ── Tactical overlay data ───────────────────────────────────────────────
	type Marker = { id: number; x: number; y: number };
	// In naval/aerial mode the sea or air wing is drawn by domainUnitMarkers at
	// its own glyph, so the region badge only carries the land units there.
	const domainDrawn = $derived(mode === "aerial" ? "air" : mode === "naval" ? "sea" : null);
	const friendlyMarkers = $derived(
		Object.entries(sa?.friendly ?? {})
			.map(([id, f]) => {
				const c = centroids[Number(id)];
				if (!c) return null;
				const types = Object.entries(f.byType)
					.filter(
						([type]) => MILITARY_UNIT_TEMPLATES[type as keyof typeof MILITARY_UNIT_TEMPLATES]?.domain !== domainDrawn
					)
					.sort((a, b) => b[1] - a[1]);
				if (!types.length) return null;
				return {
					id: Number(id),
					x: c.x,
					y: c.y,
					total: types.reduce((sum, [, n]) => sum + n, 0),
					ally: f.ally,
					unitType: types.length === 1 ? types[0][0] : types[0]?.[0]
				};
			})
			.filter(
				(m): m is Marker & { total: number; ally: boolean; unitType: string } =>
					!!m && (showLand || coastalIds.has(m.id))
			)
	);
	const hostileMarkers = $derived.by(() => {
		const out: (Marker & { known: boolean; count: number; estimated: boolean; dominant: string | null })[] = [];
		const pics = sa?.pictures ?? {};
		for (const [id, p] of Object.entries(pics)) {
			const c = centroids[Number(id)];
			if (!c || !p.knownUnits || (!showLand && !coastalIds.has(Number(id)))) continue;
			const estimated = UNIT_CATEGORIES.some((cat) => p.categories[cat]?.estimated);
			out.push({ id: Number(id), x: c.x, y: c.y, known: true, count: p.knownUnits, estimated, dominant: p.dominant });
		}
		for (const id of sa?.contested ?? []) {
			const c = centroids[id];
			if (!c || pics[id] || (!showLand && !coastalIds.has(id))) continue;
			const owner = data.regionMap[id]?.stateId;
			if (owner && sideStates.has(owner)) continue; // own region under attack: shown by the battle ring
			out.push({ id, x: c.x, y: c.y, known: false, count: 0, estimated: false, dominant: null });
		}
		return out;
	});
	const battleMarkers = $derived(
		(sa?.battles ?? [])
			.map((b) => {
				const c = centroids[b.regionId];
				if (!c || (!showLand && !coastalIds.has(b.regionId))) return null;
				const o = b.originRegionId ? centroids[b.originRegionId] : null;
				return { ...b, x: c.x, y: c.y, r: c.r, ox: o?.x ?? null, oy: o?.y ?? null };
			})
			.filter((b) => !!b)
	);
	const reconMarkers = $derived(
		Object.entries(sa?.pictures ?? {})
			.map(([id, p]) => {
				const c = centroids[Number(id)];
				return c && p.observedAt
					? { id: Number(id), x: c.x, y: c.y, r: c.r, age: ageLabel(p.observedAt, now), strength: p.confidence }
					: null;
			})
			.filter((m) => !!m)
	);
	const strikeMarkers = $derived(
		Object.entries(data.strikes ?? {})
			.map(([id, st]) => {
				const c = centroids[Number(id)];
				return c ? { id: Number(id), x: c.x, y: c.y, r: c.r, ...st } : null;
			})
			.filter((m) => !!m)
	);
	const inFlightMarkers = $derived(
		(sa?.inFlight ?? []).map((m) => ({ ...m, c: centroids[m.regionId] })).filter((m) => !!m.c)
	);
	const hasHostileAt = $derived(new Set(hostileMarkers.map((m) => m.id)));
	const hasFriendlyAt = $derived(new Set(friendlyMarkers.map((m) => m.id)));

	// Ships and aircraft are military units as well as (for hulls) fleet contacts.
	// In naval/aerial modes draw the ones we own at their region, even when the
	// region is inland — a squadron still at its airfield is still our squadron.
	const UNIT_GLYPH: Record<string, string> = {
		carrier: "CV",
		frigate: "FF",
		submarine: "SS",
		landing_ship: "LS",
		marine: "MAR",
		bomber_squadron: "BOM",
		fighter_squadron: "FTR",
		transport_aircraft: "AIR",
		bomber: "BOM",
		tanker_aircraft: "TNK",
		fighterjet: "FTR",
		close_air_support: "CAS",
		naval_bomber: "NB",
		helicopter: "HELI"
	};
	const domainUnitMarkers = $derived.by(() => {
		if (mode === "land") return [];
		const out: { id: number; x: number; y: number; glyph: string; count: number; slot: number }[] = [];
		for (const [regionId, force] of Object.entries(sa?.friendly ?? {})) {
			const c = centroids[Number(regionId)];
			if (!c) continue;
			let slot = 0;
			for (const [type, count] of Object.entries(force.byType)) {
				const domain = MILITARY_UNIT_TEMPLATES[type as keyof typeof MILITARY_UNIT_TEMPLATES]?.domain;
				if (mode === "naval" ? domain !== "sea" : domain !== "air") continue;
				out.push({
					id: Number(regionId),
					x: c.x,
					y: c.y,
					glyph: UNIT_GLYPH[type] ?? type.slice(0, 3).toUpperCase(),
					count,
					slot: slot++
				});
			}
		}
		return out;
	});

	// ── Naval hex sea: a grid on the map, with coast-anchored EEZs ──────────
	const hexCentre = (h: { q: number; r: number }) => hexToMap(h);
	const hexPoints = (h: { q: number; r: number }) =>
		hexPolygonMap(h)
			.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
			.join(" ");
	const activeHexKeys = $derived(
		new Set([
			...data.sea.ports.map((p) => hexKey(p)),
			...data.sea.ships.filter((s) => s.status !== "sunk").map((s) => hexKey(s)),
			...data.sea.mines.map((m) => hexKey(m))
		])
	);

	/** Half-width of the EEZ band in map units: it reaches this far out from
	 *  the coastline, i.e. the claim's rings plus half a cell. */
	const eezBandWidth = () => mapHexSize() * (EEZ.radiusHexes + 0.5);

	/** Coast points bucketed by map cell, so an EEZ claim can find the nearest
	 *  coastline without comparing every hex with every sampled point. */
	const coastGrid = $derived.by(() => {
		const cell = mapHexSize() * 2;
		const grid = new Map<string, { index: number; x: number; y: number }[]>();
		coastlines.forEach((coast, index) => {
			for (const p of coast.points) {
				const key = `${Math.floor(p.x / cell)},${Math.floor(p.y / cell)}`;
				const bucket = grid.get(key) ?? [];
				bucket.push({ index, x: p.x, y: p.y });
				grid.set(key, bucket);
			}
		});
		return { grid, cell };
	});

	/** The coastline (index into `coastlines`) closest to a map point. */
	function nearestCoast(p: { x: number; y: number }): { index: number; distance: number } {
		const { grid, cell } = coastGrid;
		const bx = Math.floor(p.x / cell);
		const by = Math.floor(p.y / cell);
		let index = -1;
		let distance = Infinity;
		for (let dx = -2; dx <= 2; dx++) {
			for (let dy = -2; dy <= 2; dy++) {
				for (const item of grid.get(`${bx + dx},${by + dy}`) ?? []) {
					const d = Math.hypot(p.x - item.x, p.y - item.y);
					if (d < distance) {
						distance = d;
						index = item.index;
					}
				}
			}
		}
		return { index, distance };
	}

	/** EEZs are claimed by the nearest *coastline*, not by a region centroid.
	 *  Candidates are the water hexes within a couple of rings of any coast
	 *  sample; a hex belongs to the coastal region whose outline is closest.
	 *  That makes each zone an extension of its (non-hexagonal) shoreline. */
	const eezByHex = $derived.by(() => {
		const owner = new Map<string, { regionId: number; stateId: number; color: string; distance: number }>();
		if (!seaGeometryReady) return owner;
		if (!coastlines.length) {
			// Fallback for worlds whose region outlines are not in the base SVG.
			for (const region of data.sea.coastalRegions) {
				const centre = hexFromLatLon(region.latitude, region.longitude);
				const color = data.stateColorMap[region.stateId] ?? "#38bdf8";
				for (const h of eezHexes(region, data.sea.regionsForEez)) {
					const key = hexKey(h);
					if (landHexKeys.has(key)) continue;
					const distance = hexDistance(h, centre);
					const prev = owner.get(key);
					if (!prev || distance < prev.distance)
						owner.set(key, { regionId: region.id, stateId: region.stateId, color, distance });
				}
			}
			return owner;
		}

		const candidates = new Set<string>(activeHexKeys);
		for (const coast of coastlines) {
			for (const p of coast.points) {
				const { lat, lon } = mapToLatLon(p.x, p.y);
				for (const h of hexesInRange(hexFromLatLon(lat, lon), EEZ.radiusHexes)) {
					const key = hexKey(h);
					if (waterHexKeys.has(key)) candidates.add(key);
				}
			}
		}

		// A hex whose centre lies within reach of a coast belongs to the EEZ;
		// the open grid starts with the first cell beyond.
		const maxDistance = eezBandWidth();
		for (const key of candidates) {
			const { index: best, distance: bestDistance } = nearestCoast(hexToMap(parseHexKey(key)));
			if (best < 0 || bestDistance > maxDistance) continue;
			const coast = coastlines[best]!;
			owner.set(key, { regionId: coast.regionId, stateId: coast.stateId, color: coast.color, distance: bestDistance });
		}
		return owner;
	});
	/** Each coastal region's EEZ as one filled shape: the union of its claimed
	 *  sea cells plus the land-centred cells along its shore. Drawn beneath
	 *  the opaque land, the shape fills the water exactly from the coastline
	 *  out to the edge of the open hex grid, so no gap is left between them. */
	const eezPieces = $derived.by(() => {
		const byRegion = new Map<number, { color: string; hexes: { q: number; r: number }[] }>();
		const add = (regionId: number, color: string, h: { q: number; r: number }) => {
			const entry = byRegion.get(regionId) ?? { color, hexes: [] };
			entry.hexes.push(h);
			byRegion.set(regionId, entry);
		};
		for (const [key, o] of eezByHex) add(o.regionId, o.color, parseHexKey(key));
		if (coastlines.length) {
			// Shore cells: centred on land but touching a claimed cell. The land
			// covers their inland part; their water slivers join the EEZ.
			for (const key of landHexKeys) {
				const h = parseHexKey(key);
				if (eezByHex.has(key) || !hexNeighborsSafe(h).some((n) => eezByHex.has(hexKey(n)))) continue;
				const { index } = nearestCoast(hexToMap(h));
				const coast = index >= 0 ? coastlines[index] : undefined;
				if (coast) add(coast.regionId, coast.color, h);
			}
		}
		return [...byRegion.entries()].map(([regionId, v]) => ({
			regionId,
			color: v.color,
			d: hexUnionPath(v.hexes)
		}));
	});

	const seaHexes = $derived.by(() => {
		const out: {
			key: string;
			q: number;
			r: number;
			points: string;
			x: number;
			y: number;
			active: boolean;
			color: string;
			regionId: number | null;
			inEez: boolean;
			condition: ReturnType<typeof seaConditionAt>;
		}[] = [];
		for (let r = HEX_BOUNDS.minR; r <= HEX_BOUNDS.maxR; r++) {
			for (let q = HEX_BOUNDS.minQ; q <= HEX_BOUNDS.maxQ; q++) {
				const h = { q, r };
				const key = hexKey(h);
				const owner = eezByHex.get(key);
				// The whole sea grid is drawn on the real map in naval/aerial
				// mode. Until the mount-time geometry sample knows which hexes
				// are water, keep the smaller EEZ-only set so SSR stays lean.
				if (!owner && (!seaGeometryReady || !waterHexKeys.has(key))) continue;
				const c = hexCentre(h);
				const condition = seaConditionAt(q, r, mapToLatLon(c.x, c.y).lat, seaClock);
				out.push({
					key,
					q,
					r,
					points: hexPoints(h),
					x: c.x,
					y: c.y,
					active: activeHexKeys.has(key),
					color: owner?.color ?? "#38bdf8",
					regionId: owner?.regionId ?? null,
					inEez: !!owner,
					condition
				});
			}
		}
		return out;
	});

	/** Nearest EEZ hex for each marker that may sit under land, computed once per
	 *  data change instead of re-sorting the whole EEZ on every marker lookup. */
	const nearestEezByHex = $derived.by(() => {
		const out = new Map<string, { q: number; r: number }>();
		const eez = [...eezByHex.keys()].map(parseHexKey);
		if (!eez.length) return out;
		const targets = [
			...(data.sea.ports ?? []),
			...(data.sea.ships ?? []).filter((s) => s.status !== "sunk"),
			...(data.sea.mines ?? [])
		];
		for (const t of targets) {
			const key = hexKey(t);
			if (eezByHex.has(key) || waterHexKeys.has(key) || out.has(key)) continue;
			let nearest = { q: t.q, r: t.r };
			let best = Infinity;
			for (const c of eez) {
				const d = hexDistance(c, t);
				if (d < best) {
					best = d;
					nearest = c;
				}
			}
			out.set(key, nearest);
		}
		return out;
	});

	/** Show a vessel on water even if its stored hex sits under a land path. */
	function displayHex(h: { q: number; r: number }) {
		const key = hexKey(h);
		// Open-sea hexes are real water too: only land-stored positions snap.
		if (eezByHex.has(key) || waterHexKeys.has(key)) return h;
		return nearestEezByHex.get(key) ?? h;
	}
	const dockByPort = $derived(new Map((data.sea.docks ?? []).map((d) => [d.portId, d])));
	const portMarkers = $derived(
		data.sea.ports.map((p) => ({
			...p,
			...hexCentre(displayHex(p)),
			dock: dockByPort.get(p.id) ?? null,
			queue: (data.sea.dockQueue ?? []).filter((q) => q.portId === p.id),
			blockaded: portBlockadedByMines(p, data.sea.mines, sideStates)
		}))
	);
	const shipMarkers = $derived(
		data.sea.ships
			.filter((s) => s.status !== "sunk")
			.map((s) => ({
				...s,
				...hexCentre(displayHex(s)),
				short: SHIP_CLASSES[s.shipClass]?.short ?? "?",
				label: SHIP_CLASSES[s.shipClass]?.label ?? s.shipClass,
				fleet: (data.sea.fleets ?? []).find((f) => f.id === s.fleetId) ?? null
			}))
	);
	const mineMarkers = $derived(data.sea.mines.map((m) => ({ ...m, ...hexCentre(displayHex(m)) })));

	// ── Task forces: fleets hold hexes and gather their ships there ─────────
	/** Naval sectors per fleet (one row per assignment in the database). */
	const fleetSectorsByFleet = $derived.by(() => {
		const out = new Map<number, string[]>();
		for (const row of data.sea.fleetSectors ?? []) {
			const list = out.get(row.fleetId) ?? [];
			list.push(row.sectorId);
			out.set(row.fleetId, list);
		}
		return out;
	});
	/** Zones covered by at least one of the viewer's fleets, for the outlines. */
	const assignedZoneIds = $derived(new Set((data.sea.fleetSectors ?? []).map((s) => s.sectorId)));
	/** Fleets per assigned zone, for the zone card (O(assigned), not O(zones×fleets)). */
	const zoneFleets = $derived.by(() => {
		const out = new Map<string, { id: number; name: string }[]>();
		for (const fleet of data.sea.fleets ?? []) {
			for (const id of fleetSectorsByFleet.get(fleet.id) ?? []) {
				const list = out.get(id) ?? [];
				list.push({ id: fleet.id, name: fleet.name });
				out.set(id, list);
			}
		}
		return out;
	});
	const fleetMarkers = $derived.by(() => {
		const held = data.sea.fleetHexes ?? [];
		return (data.sea.fleets ?? [])
			.map((fleet) => {
				const hexes = held.filter((h) => h.fleetId === fleet.id);
				const sectors = fleetSectorsByFleet.get(fleet.id) ?? [];
				const ships = shipMarkers.filter((s) => s.fleetId === fleet.id);
				// A fleet with no held hex and no hull afloat still shows at its
				// assigned sector centres, so its card stays reachable.
				const points = hexes.length
					? hexes.map(hexToMap)
					: ships.length
						? ships.map((s) => ({ x: s.x, y: s.y }))
						: sectors.map((id) => hexToMap(seaZoneCentre(id)));
				if (!points.length) return null;
				const x = points.reduce((sum, p) => sum + p.x, 0) / points.length;
				const y = points.reduce((sum, p) => sum + p.y, 0) / points.length;
				const commander = (data.sea.commanders ?? []).find((c) => c.id === fleet.commanderId) ?? null;
				return {
					...fleet,
					x,
					y,
					hexes,
					sectors,
					ships,
					commander,
					strength: forceHullStrength(ships),
					d: hexUnionPath(hexes)
				};
			})
			.filter((f) => !!f);
	});
	const selectedFleet = $derived(
		selectedFleetId != null ? (fleetMarkers.find((f) => f.id === selectedFleetId) ?? null) : null
	);
	const selectedShip = $derived(
		selectedShipId != null ? (shipMarkers.find((s) => s.id === selectedShipId) ?? null) : null
	);
	const eventMarkers = $derived(
		(data.sea.events ?? [])
			.filter((e) => e.q != null && e.r != null)
			.map((e) => ({ ...e, ...hexCentre(displayHex({ q: e.q!, r: e.r! })) }))
	);

	// ── Sea zones: a coarse command grid over the same hexes ────────────────
	/** Zone outlines follow the water: land hexes are cut out once the map
	 *  geometry is sampled, so a zone reads as a sea area, not a rectangle. */
	const seaZoneShapes = $derived.by(() =>
		seaZoneIds()
			.map((id) => {
				const all = seaZoneHexes(id);
				const hexes = seaGeometryReady ? all.filter((h) => waterHexKeys.has(hexKey(h))) : all;
				if (!hexes.length) return null;
				let x = 0;
				let y = 0;
				for (const h of hexes) {
					const p = hexToMap(h);
					x += p.x;
					y += p.y;
				}
				return {
					id,
					name: seaZoneName(id),
					d: hexUnionPath(hexes),
					x: x / hexes.length,
					y: y / hexes.length,
					hexes: hexes.length
				};
			})
			.filter((z) => !!z)
	);
	/** Ships visible in each zone, split by allegiance. */
	const seaZoneShips = $derived.by(() => {
		const out = new Map<string, { own: typeof shipMarkers; enemy: typeof shipMarkers; neutral: typeof shipMarkers }>();
		for (const s of shipMarkers) {
			const id = seaZoneOf(s);
			const entry = out.get(id) ?? { own: [], enemy: [], neutral: [] };
			if (sideStates.has(s.stateId)) entry.own.push(s);
			else if (enemyStates.has(s.stateId)) entry.enemy.push(s);
			else entry.neutral.push(s);
			out.set(id, entry);
		}
		return out;
	});
	function zoneShips(id: string) {
		return (
			seaZoneShips.get(id) ?? {
				own: [] as typeof shipMarkers,
				enemy: [] as typeof shipMarkers,
				neutral: [] as typeof shipMarkers
			}
		);
	}
	const selectedZone = $derived(
		selectedZoneId
			? {
					id: selectedZoneId,
					name: seaZoneName(selectedZoneId),
					shape: seaZoneShapes.find((z) => z.id === selectedZoneId) ?? null,
					...zoneShips(selectedZoneId)
				}
			: null
	);

	const selectedHexInfo = $derived.by(() => {
		if (!selectedHexKey) return null;
		const h = parseHexKey(selectedHexKey);
		const owner = eezByHex.get(selectedHexKey);
		const zoneId = seaZoneOf(h);
		const port = data.sea.ports.find((p) => p.q === h.q && p.r === h.r) ?? null;
		return {
			q: h.q,
			r: h.r,
			zone: { id: zoneId, name: seaZoneName(zoneId), ...zoneShips(zoneId) },
			owner: owner
				? { regionId: owner.regionId, stateName: stateById.get(owner.stateId)?.name ?? `State ${owner.stateId}` }
				: null,
			port: port
				? {
						...port,
						dock: dockByPort.get(port.id) ?? null,
						queue: (data.sea.dockQueue ?? []).filter((q) => q.portId === port.id),
						blockaded: portBlockadedByMines(port, data.sea.mines, sideStates)
					}
				: null,
			ships: data.sea.ships.filter((s) => s.q === h.q && s.r === h.r && s.status !== "sunk"),
			mines: data.sea.mines.filter((m) => m.q === h.q && m.r === h.r),
			intel: data.sea.intel?.[selectedHexKey] ?? null
		};
	});

	/** Naval mode: the picked EEZ band, its waters and what sails in them. */
	const selectedEez = $derived.by(() => {
		if (selectedEezId == null) return null;
		const regionId = selectedEezId;
		const keys = new Set<string>();
		for (const [key, o] of eezByHex) if (o.regionId === regionId) keys.add(key);
		const inZone = (x: { q: number; r: number }) => keys.has(hexKey(x));
		const stateId = data.regionMap[regionId]?.stateId ?? null;
		return {
			regionId,
			name: getRegionName(regionId),
			stateName: stateId ? (stateById.get(stateId)?.name ?? `State #${stateId}`) : "Unclaimed",
			hexes: keys.size,
			ports: data.sea.ports.filter(inZone),
			ships: data.sea.ships.filter((x) => x.status !== "sunk" && inZone(x)),
			mines: data.sea.mines.filter(inZone).length,
			d: eezPieces.find((p) => p.regionId === regionId)?.d ?? ""
		};
	});
	const hoverEezD = $derived(
		hoverEezId != null && hoverEezId !== selectedEezId
			? (eezPieces.find((p) => p.regionId === hoverEezId)?.d ?? "")
			: ""
	);

	/** Hexes currently held for a formation order (ctrl/cmd-click adds more). */
	const assignedHexes = $derived([...selectedHexKeys].map(parseHexKey));

	/** Procedural sensor frame for the selected hex's freshest sea report. */
	const seaImagery = $derived.by(() => {
		const info = selectedHexInfo;
		if (!info?.intel) return null;
		const key = selectedHexKey!;
		const h = parseHexKey(key);
		const centre = hexCentre(h);
		const ll = mapToLatLon(centre.x, centre.y);
		const conditions = regionConditions({ id: h.q * 100 + h.r, longitude: ll.lon, terrain: "shore" }, now);
		const ownerId = info.owner?.regionId;
		const shore = ownerId != null ? coastlines.find((c) => c.regionId === ownerId) : null;
		const sensor: SeaImageryInput = {
			seed: h.q * 100 + h.r,
			coastline: shore?.points,
			coastCentre: ownerId != null ? centroids[ownerId] : undefined,
			lat: ll.lat,
			lon: ll.lon,
			sensor: info.intel.sensor,
			observedAt: info.intel.observedAt,
			night: conditions.night,
			weather: conditions.weather,
			coastal: !!info.owner || !!info.port,
			port: !!info.port,
			contacts: {
				surface: info.intel.contacts?.surface ?? 0,
				sub: info.intel.contacts?.sub ?? 0,
				mine: info.intel.mines ?? 0
			},
			confidence: (info.intel.confidence ?? 0) / 100
		};
		return { input: seaFrameInput(sensor), scene: buildSeaScene(sensor) };
	});

	/** Coastal regions get their own frame: the same sea state and shoreline,
	 *  with the port and any fresh report from the water just offshore. */
	const coastalImagery = $derived.by(() => {
		if (selectedId == null || !coastalIds.has(selectedId)) return null;
		const region = data.sea.regionsForEez.find((r) => r.id === selectedId);
		if (!region) return null;
		const centre = hexFromLatLon(region.latitude, region.longitude);
		const keys = [hexKey(centre), ...hexNeighborsSafe(centre).map(hexKey)];
		const report = keys.map((key) => ({ key, r: data.sea.intel?.[key] })).find((x) => x.r) ?? null;
		const cond = regionConditions({ id: selectedId, longitude: region.longitude, terrain: "shore" }, now);
		const input: SeaImageryInput = {
			seed: selectedId,
			lat: region.latitude,
			lon: region.longitude,
			coastline: coastlines.find((c) => c.regionId === selectedId)?.points,
			coastCentre: centroids[selectedId],
			sensor: report?.r?.sensor ?? "sat_eo",
			observedAt: report?.r?.observedAt ?? now.toISOString(),
			night: cond.night,
			weather: cond.weather,
			coastal: true,
			port: data.sea.ports.some((p) => p.regionId === selectedId),
			contacts: {
				surface: report?.r?.contacts?.surface ?? 0,
				sub: report?.r?.contacts?.sub ?? 0,
				mine: report?.r?.mines ?? 0
			},
			confidence: (report?.r?.confidence ?? 0) / 100
		};
		return { input: seaFrameInput(input), scene: buildSeaScene(input) };
	});
	function hexNeighborsSafe(h: { q: number; r: number }) {
		return [
			{ q: h.q + 1, r: h.r },
			{ q: h.q - 1, r: h.r },
			{ q: h.q, r: h.r + 1 },
			{ q: h.q, r: h.r - 1 },
			{ q: h.q + 1, r: h.r - 1 },
			{ q: h.q - 1, r: h.r + 1 }
		];
	}

	/** The hex map is part of the world SVG itself, not a second floating canvas.
	 *  Drawn in order before the region paths, so the opaque land clips both:
	 *   1. the open-sea hex grid (cells claimed by an EEZ are skipped);
	 *   2. the EEZs: one filled shape per coastal region (see `eezPieces`).
	 *      The land covers its inland part, so what shows is exactly the water
	 *      from the coastline out to the first open-sea cell.
	 *  Styles go in `style`: the page CSS sets path stroke widths, and CSS
	 *  colour variables only resolve there. */
	const worldSvg = $derived.by(() => {
		if (!showSea || !overlays.sea) return WorldMap;
		// Aerial mode washes each cell and coast in its air sector's hue.
		const aerial = mode === "aerial";
		const cells = seaHexes
			.filter((h) => !h.inEez)
			.map((h) => {
				const hue = aerial ? sectorHue(hexSector(h.key)) : null;
				const fill =
					h.condition === "stormy" ? "url(#sea-storm)" : h.condition === "icy" ? "url(#sea-ice)" : (hue ?? "#38bdf8");
				const opacity = h.condition !== "calm" ? 1 : hue ? 0.08 : h.active ? 0.1 : 0;
				return `<polygon data-hex='${h.key}' data-tutorial='hex-cell' points='${h.points}' fill='${fill}' fill-opacity='${opacity}' stroke='${hue ?? "#7dd3fc"}' stroke-opacity='${
					h.active ? 0.45 : hue ? 0.22 : 0.16
				}' stroke-width='0.6' stroke-linejoin='round' style='cursor:pointer'/>`;
			})
			.join("");
		const coastColor = (c: { regionId: number; color: string }) => {
			const sector = aerial ? regionSector.get(c.regionId) : undefined;
			return sector ? sectorHue(sector) : c.color;
		};
		const patterns =
			"<defs>" +
			"<pattern id='sea-storm' width='3' height='3' patternUnits='userSpaceOnUse' patternTransform='rotate(45)'>" +
			"<rect width='3' height='3' fill='#f59e0b' fill-opacity='0.05'/>" +
			"<line x1='0' y1='0' x2='0' y2='3' stroke='#fbbf24' stroke-opacity='0.4' stroke-width='0.5'/></pattern>" +
			"<pattern id='sea-ice' width='4' height='4' patternUnits='userSpaceOnUse'>" +
			"<rect width='4' height='4' fill='#e0f2fe' fill-opacity='0.08'/>" +
			"<circle cx='2' cy='2' r='0.45' fill='#e0f2fe' fill-opacity='0.45'/></pattern>" +
			"</defs>";
		const pieces = eezPieces
			.map((c) => {
				const color = coastColor(c);
				return `<path data-eez='${c.regionId}' d='${c.d}' style='fill:color-mix(in oklab, ${color} 22%, var(--color-surface-0));stroke:${color};stroke-opacity:${aerial ? 0.3 : 0.55};stroke-width:0.6px;stroke-linejoin:round;cursor:pointer'/>`;
			})
			.join("");
		const group =
			`<g id='world-hex-sea'><title>Open sea · hex grid</title>${patterns}${cells}</g>` +
			`<g id='world-eez'><title>Exclusive economic zones · coast to hex grid</title>${pieces}</g>`;
		return WorldMap.replace("</defs>", `</defs>${group}`);
	});

	/** Hex outlines for the selection and the cell under the pointer. They sit
	 *  in the overlay so they also show inside the EEZ band. */
	const hexHighlights = $derived.by(() => {
		if (!showSea || !overlays.sea || mode === "aerial") return [];
		const keys = new Set(selectedHexKeys);
		if (selectedHexKey) keys.add(selectedHexKey);
		const out = [...keys].map((key) => ({ key, points: hexPoints(parseHexKey(key)), picked: true }));
		if (hoverHexKey && !keys.has(hoverHexKey))
			out.push({ key: hoverHexKey, points: hexPoints(parseHexKey(hoverHexKey)), picked: false });
		return out;
	});

	/** Aerial mode: air sectors (Luftraum). The map is cut into a coarse grid,
	 *  but a sector takes whole regions, never half of one: each region goes
	 *  to the sector its centre lies in, its EEZ waters follow it, and the
	 *  open sea goes by the grid. So one sector is a block of neighbouring
	 *  regions plus their coast and the sea beyond. */
	const regionSector = $derived.by(() => {
		const out = new Map<number, string>();
		for (const [id, c] of Object.entries(centroids)) out.set(Number(id), airspaceSectorOf(mapToHex(c.x, c.y)));
		return out;
	});
	function hexSector(key: string): string {
		const owner = eezByHex.get(key);
		return (owner && regionSector.get(owner.regionId)) || airspaceSectorOf(parseHexKey(key));
	}
	/** Four alternating hues so neighbouring sectors never share a tint. */
	const SECTOR_HUES = ["#38bdf8", "#a78bfa", "#34d399", "#f59e0b"];
	function sectorHue(id: string): string {
		const m = /^LR-([A-Z])(\d+)$/.exec(id);
		if (!m) return SECTOR_HUES[0]!;
		const row = m[1]!.charCodeAt(0) - 65;
		const col = Number(m[2]) - 1;
		return SECTOR_HUES[(row % 2) * 2 + ((col + row) % 2)]!;
	}

	/** Own airbases by region: squadrons reach further from a real runway. */
	const airbaseByRegion = $derived(new Map((data.sea.airbases ?? []).map((b) => [b.regionId, b.hex])));
	/** Aerial mode: airbases and radar stations we know about. */
	const airbaseMarkers = $derived(
		Object.entries(data.regionMap)
			.map(([id, r]) => {
				const c = centroids[Number(id)];
				if (!c || !(r.airbase ?? 0)) return null;
				return { id: Number(id), x: c.x, y: c.y, level: r.airbase!, own: !!r.stateId && sideStates.has(r.stateId) };
			})
			.filter((m) => !!m)
	);
	const radarMarkers = $derived(
		Object.entries(data.regionMap)
			.map(([id, r]) => {
				const c = centroids[Number(id)];
				if (!c || !(r.radar ?? 0)) return null;
				return { id: Number(id), x: c.x, y: c.y, level: r.radar!, own: !!r.stateId && sideStates.has(r.stateId) };
			})
			.filter((m) => !!m)
	);

	// ── Air wings: a wing sits in one airspace sector or supports one division ──
	const airWings = $derived(data.sea.airWings ?? []);
	const airDivisions = $derived(data.sea.divisions ?? []);
	const wingsBySector = $derived.by(() => {
		const out = new Map<string, { id: number; name: string }[]>();
		for (const wing of airWings) {
			if (!wing.airSectorId) continue;
			const list = out.get(wing.airSectorId) ?? [];
			list.push({ id: wing.id, name: wing.name });
			out.set(wing.airSectorId, list);
		}
		return out;
	});

	const airspaces = $derived.by(() => {
		if (mode !== "aerial") return [];
		type Sector = {
			id: string;
			hue: string;
			regions: number[];
			eezHexes: string[];
			openHexes: string[];
			xs: number;
			ys: number;
			n: number;
		};
		const byId = new Map<string, Sector>();
		const get = (id: string) => {
			let s = byId.get(id);
			if (!s) {
				s = { id, hue: sectorHue(id), regions: [], eezHexes: [], openHexes: [], xs: 0, ys: 0, n: 0 };
				byId.set(id, s);
			}
			return s;
		};
		for (const [id, sector] of regionSector) {
			const s = get(sector);
			const c = centroids[id]!;
			s.regions.push(id);
			s.xs += c.x;
			s.ys += c.y;
			s.n++;
		}
		for (const h of seaHexes) {
			const s = get(h.regionId != null ? (regionSector.get(h.regionId) ?? airspaceSectorOf(h)) : airspaceSectorOf(h));
			(h.inEez ? s.eezHexes : s.openHexes).push(h.key);
			// Sea pulls the label only where a sector has no land of its own.
			if (!s.regions.length) {
				s.xs += h.x;
				s.ys += h.y;
				s.n++;
			}
		}
		const ships = data.sea.ships.filter((x) => x.status !== "sunk");
		// Only trained, non-empty airframes project strength; range is measured
		// from the runway (own) or the region the contact was seen at (enemy).
		const aircraft = data.sea.aircraft.filter((a) => !a.isTraining && a.fuel > 0 && a.health > 0);
		return [...byId.values()]
			.filter((s) => s.n > 0)
			.map((s) => {
				const stateCounts = new Map<number, number>();
				for (const id of s.regions) {
					const st = data.regionMap[id]?.stateId;
					if (st) stateCounts.set(st, (stateCounts.get(st) ?? 0) + 1);
				}
				const states = [...stateCounts.entries()]
					.sort((a, b) => b[1] - a[1])
					.map(([stateId, count]) => ({ stateId, count, name: stateById.get(stateId)?.name ?? `State #${stateId}` }));
				const own = states.some((x) => sideStates.has(x.stateId));
				const hostile = states.some((x) => enemyStates.has(x.stateId));
				const x = s.xs / s.n;
				const y = s.ys / s.n;
				const target = mapToHex(x, y);
				let ownAirStrength = 0;
				let enemyAirStrength = 0;
				let ownSorties = 0;
				let enemySorties = 0;
				for (const a of aircraft) {
					const region = data.regionMap[a.regionId];
					if (!region) continue;
					const ours = sideStates.has(a.stateId);
					if (!ours && !enemyStates.has(a.stateId)) continue;
					const base =
						(ours ? airbaseByRegion.get(a.regionId) : null) ?? hexFromLatLon(region.latitude, region.longitude);
					const strength = airCombatStrength(a.unitType, a.health, a.fuel, base, target);
					if (!strength) continue;
					if (ours) {
						ownAirStrength += strength;
						ownSorties++;
					} else {
						enemyAirStrength += strength;
						enemySorties++;
					}
				}
				const conditions = s.regions
					.map((id) => {
						const r = data.regionMap[id];
						return r ? regionConditions({ id, longitude: r.longitude, terrain: r.terrain }, now) : null;
					})
					.filter((c) => !!c);
				const weatherCounts = new Map<string, number>();
				for (const c of conditions) weatherCounts.set(c.weather, (weatherCounts.get(c.weather) ?? 0) + 1);
				const weather = [...weatherCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "clear";
				return {
					...s,
					x,
					y,
					states,
					wings: wingsBySector.get(s.id)?.length ?? 0,
					assigned: wingsBySector.has(s.id),
					control:
						own && hostile
							? ("contested" as const)
							: own
								? ("ours" as const)
								: hostile
									? ("hostile" as const)
									: ("neutral" as const),
					air: ownSorties,
					enemyAir: enemySorties,
					ownAirStrength: Math.round(ownAirStrength),
					enemyAirStrength: Math.round(enemyAirStrength),
					airControl:
						ownAirStrength + enemyAirStrength > 0
							? Math.round((ownAirStrength / (ownAirStrength + enemyAirStrength)) * 100)
							: 0,
					weather,
					nightShare: conditions.length ? conditions.filter((c) => c.night).length / conditions.length : 0,
					ships: ships.filter((x) => hexSector(hexKey(x)) === s.id).length,
					ports: data.sea.ports.filter((x) => hexSector(hexKey(x)) === s.id).length
				};
			});
	});
	const hoverSector = $derived(hoverSectorId);
	const selSector = $derived(selectedSectorId ? (airspaces.find((x) => x.id === selectedSectorId) ?? null) : null);
	/** Outline of the hovered and picked sectors: their regions' shapes plus
	 *  the union of their sea cells. */
	const sectorOutlines = $derived.by(() => {
		const ids = [...new Set([selectedSectorId, hoverSectorId].filter((x): x is string => !!x))];
		return ids
			.map((id) => airspaces.find((x) => x.id === id))
			.filter((x) => !!x)
			.map((s) => ({
				id: s.id,
				hue: s.hue,
				picked: s.id === selectedSectorId,
				land: s.regions.map((r) => regionPathD.get(r) ?? "").join(" "),
				// The sector's EEZ bands keep their coast-hugging shape; only the
				// open sea beyond is drawn as hex cells.
				eez: eezPieces
					.filter((p) => s.regions.includes(p.regionId))
					.map((p) => p.d)
					.join(" "),
				sea: hexUnionPath(s.openHexes.map(parseHexKey))
			}));
	});

	function hexKeyFromCoords(r: { latitude: number; longitude: number }) {
		return hexKey(hexFromLatLon(r.latitude, r.longitude));
	}

	// ── Selected region ──────────────────────────────────────────────────────
	const sel = $derived(selectedId != null ? data.regionMap[selectedId] : null);
	const selState = $derived(sel?.stateId ? stateById.get(sel.stateId) : null);
	const selConditions = $derived(
		sel && selectedId != null
			? {
					...regionConditions({ id: selectedId, longitude: sel.longitude, terrain: sel.terrain }, now),
					cover: sel.cover as ReturnType<typeof regionConditions>["cover"]
				}
			: null
	);
	const selPicture = $derived(selectedId != null ? (sa?.pictures?.[selectedId] ?? null) : null);
	const selFriendly = $derived(selectedId != null ? (sa?.friendly?.[selectedId] ?? null) : null);
	const selBattle = $derived(selectedId != null ? (sa?.battles ?? []).find((b) => b.regionId === selectedId) : null);
	const selOwn = $derived(!!sel?.stateId && sideStates.has(sel.stateId));
	const selCanRecon = $derived(
		!!sa?.side && !!sel && ((!!sel.stateId && enemyStates.has(sel.stateId)) || !!selBattle?.mine)
	);
	/** Ownership stamp on the contact card. */
	const selStamp = $derived.by(() => {
		if (selBattle) return { label: "Contested", tone: "text-primary-fg" };
		if (selOwn) return { label: "Own side", tone: "text-friendly-fg" };
		if (sel?.stateId && enemyStates.has(sel.stateId)) return { label: "Hostile", tone: "text-hostile-fg" };
		if (!sel?.stateId) return { label: "Unclaimed", tone: "text-fg-muted" };
		return { label: "Neutral", tone: "text-fg-muted" };
	});
	const selInFlight = $derived((sa?.inFlight ?? []).filter((m) => m.regionId === selectedId));
	let sensor = $state("drone_eo");
	let launching = $state(false);
	const chosen = $derived(sa?.sensors?.find((s) => s.id === sensor));
	const chosenCooldown = $derived(chosen?.cooldownEndsAt ? countdown(chosen.cooldownEndsAt, now) : null);
	const chosenBlocked = $derived(chosen?.blockedReason ?? null);

	const levelTone = { none: "neutral", low: "amber", medium: "blue", high: "green" } as const;
	const LABEL: Record<string, string> = {
		infantry: "Infantry",
		armor: "Armour",
		mechanized: "Mechanised",
		artillery: "Artillery",
		air_defence: "Air defence",
		marine: "Marines",
		paratrooper: "Paratroopers",
		mountaineer: "Mountaineers",
		commando: "Kommandoeinheit",
		fighter_squadron: "Fighters",
		bomber_squadron: "Bombers",
		vehicle: "Vehicles",
		air: "Aircraft"
	};
	/** Close every command-map selection card. */
	function closeSelections() {
		historyOpen = false;
		selectedId = null;
		selectedSectorId = null;
		selectedEezId = null;
		selectedHexKey = null;
		selectedHexKeys = new Set();
		selectedShipId = null;
		selectedFleetId = null;
		selectedZoneId = null;
	}
	function onMapKeydown(e: KeyboardEvent) {
		if (e.key !== "Escape") return;
		if (searchFocused) {
			searchFocused = false;
			return;
		}
		if (pings.open) {
			pings.toggle(false);
			return;
		}
		// The sheets close themselves on Escape; don't also clear the selection under them.
		if (!isDesktop && (layersOpen || sheetOpen)) return;
		closeSelections();
	}
</script>

<svelte:head>
	<title>Situation Map · PsyOps</title>
	<style>
		body {
			overflow: hidden;
			touch-action: pan-x pan-y;
		}
	</style>
</svelte:head>

<svelte:window
	onclick={(e) => !(e.target as Element).closest?.(".map-search") && (searchFocused = false)}
	onkeydown={onMapKeydown}
/>

<!-- The control panels are siblings of the pan surface, not children of it.
     Panzoom listens on the pan target's parent and calls preventDefault on
     touchstart, which would swallow every tap on a control inside it. -->
<div class="relative flex-1 w-full overflow-hidden">
	<h1 class="sr-only">Situation map</h1>
	<!-- Chart neatline: the printed frame around the plotting area -->
	<div class="chart-neatline pointer-events-none absolute inset-1.5 z-[6]" aria-hidden="true"></div>
	<div
		bind:this={viewportEl}
		bind:clientWidth={viewW}
		bind:clientHeight={viewH}
		class="map-viewport absolute inset-0 touch-none"
		onpointermove={onPointerMove}
		onpointerleave={() => {
			cursor = null;
			hoverSectorId = null;
			hoverHexKey = null;
			hoverEezId = null;
		}}
		role="presentation"
	>
		{#if !WorldMap}
			<div
				class="pointer-events-none absolute inset-0 z-10 grid place-items-center text-[11px] tracking-[0.2em] text-fg-muted uppercase"
				aria-hidden="true"
			>
				Loading map…
			</div>
		{/if}
		<!-- Panned scene: world map + tactical overlay in the same 1400×600 space -->
		<div
			use:initPanzoom
			onpointerdown={onPointerDown}
			onpointerup={onPointerUp}
			role="application"
			aria-label="Situation map. Drag to pan, pinch or scroll to zoom, tap a region for details."
			class="map-scene absolute top-0 left-0 cursor-crosshair"
			style:width="{SVG_WIDTH}px"
			style:height="{SVG_HEIGHT}px"
		>
			{@html worldSvg}

			<svg
				class="tactical absolute inset-0 pointer-events-none"
				viewBox="0 0 {SVG_WIDTH} {SVG_HEIGHT}"
				width={SVG_WIDTH}
				height={SVG_HEIGHT}
				style:--k={k}
				aria-hidden="true"
			>
				<!-- Graticule -->
				<g class="graticule">
					{#each Array.from({ length: 27 }, (_, i) => (i + 1) * 50) as gx}
						<line x1={gx} y1="0" x2={gx} y2={SVG_HEIGHT} />
					{/each}
					{#each Array.from({ length: 11 }, (_, i) => (i + 1) * 50) as gy}
						<line x1="0" y1={gy} x2={SVG_WIDTH} y2={gy} />
					{/each}
				</g>

				{#if mode === "aerial"}
					<!-- Air sectors: the hovered/picked one outlined (its regions and its
					     sea cells), a tab label per sector -->
					<g pointer-events="none">
						{#each sectorOutlines as o (o.id)}
							<path
								d={o.eez}
								style:fill={o.hue}
								style:stroke={o.hue}
								style:stroke-width="{(o.picked ? 1.2 : 0.8) * k}px"
								fill-opacity={o.picked ? 0.16 : 0.08}
								stroke-opacity={o.picked ? 0.8 : 0.5}
								stroke-linejoin="round"
							/>
							<path
								d={o.sea}
								style:fill={o.hue}
								style:stroke={o.hue}
								style:stroke-width="{(o.picked ? 1.6 : 1.1) * k}px"
								fill-opacity={o.picked ? 0.12 : 0.06}
								stroke-opacity={o.picked ? 0.9 : 0.6}
								stroke-linejoin="round"
							/>
							<path
								d={o.land}
								style:fill="none"
								style:stroke={o.hue}
								style:stroke-width="{(o.picked ? 1 : 0.7) * k}px"
								stroke-opacity={o.picked ? 0.9 : 0.6}
								stroke-linejoin="round"
							/>
						{/each}
						{#each airspaces as sector (sector.id)}
							{const hot = $derived(sector.id === hoverSector || sector.id === selectedSectorId)}
							{const airTotal = $derived(sector.ownAirStrength + sector.enemyAirStrength)}
							<g transform="translate({sector.x} {sector.y}) scale({k})">
								<rect
									x="-19"
									y="-7"
									width="38"
									height="14"
									rx="2"
									style:fill={hot ? sector.hue : "var(--color-surface-0)"}
									style:stroke={sector.hue}
									fill-opacity={hot ? 1 : 0.85}
									stroke-opacity={hot ? 1 : 0.6}
								/>
								<text
									y="3"
									text-anchor="middle"
									font-size="7.5"
									font-weight="600"
									class="data"
									style:fill={hot ? "var(--color-surface-0)" : sector.hue}
								>
									{sector.id.replace("LR-", "")}
								</text>
								{#if sector.assigned}
									<title>{sector.wings} wing(s) assigned to {sector.id}</title>
									<circle cx="15" cy="-4.5" r="2" style:fill="var(--color-warning)" />
								{/if}
								{#if airTotal > 0}
									<!-- Air-superiority balance: own share vs known hostile air -->
									<rect x="-19" y="9" width="38" height="2.4" rx="1.2" style:fill="var(--color-surface-6)" />
									<rect
										x="-19"
										y="9"
										width={(38 * sector.airControl) / 100}
										height="2.4"
										rx="1.2"
										style:fill={sector.airControl >= 50 ? "var(--color-success)" : "var(--color-error)"}
									/>
								{/if}
							</g>
						{/each}
						<!-- Known airbases and radar stations -->
						{#each airbaseMarkers as a (a.id)}
							<g transform="translate({a.x - 9 * k} {a.y + 9 * k}) scale({k})">
								<title>Airbase · level {a.level}{a.own ? " · own" : ""}</title>
								<path
									d="M-5 2 L5 2 M-3.5 -1 L3.5 -1 M-2 -4 L2 -4"
									fill="none"
									stroke={a.own ? "#c4b5fd" : "#a78bfa"}
									stroke-width="1.4"
									stroke-linecap="round"
								/>
								<circle cx="0" cy="4" r="1.2" style:fill={a.own ? "#c4b5fd" : "#a78bfa"} />
							</g>
						{/each}
						{#each radarMarkers as r (r.id)}
							<g transform="translate({r.x + 9 * k} {r.y + 9 * k}) scale({k})">
								<title>Radar · level {r.level}{r.own ? " · own" : ""}</title>
								<path
									d="M0 3 L0 -2 M-4 1 A5 5 0 0 1 4 1"
									fill="none"
									stroke={r.own ? "#6ee7b7" : "#34d399"}
									stroke-width="1.1"
									stroke-linecap="round"
								/>
							</g>
						{/each}
					</g>
				{/if}

				{#if mode === "naval"}
					<!-- EEZ bands: the hovered and the picked one outlined -->
					<g pointer-events="none">
						{#if hoverEezD}
							<path
								d={hoverEezD}
								fill="#f8fafc"
								fill-opacity="0.06"
								stroke="#f8fafc"
								stroke-opacity="0.5"
								style:stroke-width="{1 * k}px"
								stroke-linejoin="round"
							/>
						{/if}
						{#if selectedEez?.d}
							<path
								d={selectedEez.d}
								fill="#f8fafc"
								fill-opacity="0.14"
								stroke="#f8fafc"
								stroke-opacity="0.95"
								style:stroke-width="{1.6 * k}px"
								stroke-linejoin="round"
							/>
						{/if}
					</g>
				{/if}

				{#if showSea && overlays.sea}
					<!-- Selected and hovered hexes; the band hides the cells beneath it -->
					<g pointer-events="none">
						{#each hexHighlights as h (h.key)}
							<polygon
								points={h.points}
								fill="#f8fafc"
								fill-opacity={h.picked ? 0.14 : 0.06}
								stroke="#f8fafc"
								stroke-opacity={h.picked ? 0.95 : 0.5}
								stroke-width={(h.picked ? 1.5 : 1) * k}
								stroke-linejoin="round"
							/>
						{/each}
					</g>
					{#if mode === "naval"}
						<!-- Sea zones: HoI4-style command areas with clickable labels -->
						<g pointer-events="none">
							{#each seaZoneShapes as z (z.id)}
								{const assigned = $derived(assignedZoneIds.has(z.id))}
								<path
									d={z.d}
									fill={assigned ? "#fbbf24" : "none"}
									fill-opacity={assigned ? 0.06 : 0}
									stroke={assigned ? "#fbbf24" : "#7dd3fc"}
									stroke-opacity={z.id === selectedZoneId ? 0.9 : assigned ? 0.55 : 0.22}
									stroke-width={(z.id === selectedZoneId ? 1.3 : assigned ? 0.9 : 0.7) * k}
									stroke-dasharray="{4 * k} {3 * k}"
									stroke-linejoin="round"
								/>
							{/each}
						</g>
						<g class="sea-zone-labels">
							{#each seaZoneShapes as z (z.id)}
								{const assigned = $derived(assignedZoneIds.has(z.id))}
								{const zoneFleetList = $derived(zoneFleets.get(z.id) ?? [])}
								<g
									transform="translate({z.x} {z.y}) scale({k})"
									class="pointer-events-auto cursor-pointer"
									role="button"
									tabindex="-1"
									aria-label="Sea zone {z.name}"
									onpointerdown={(e) => e.stopPropagation()}
									onclick={(e) => {
										e.stopPropagation();
										openZone(z.id);
									}}
									onkeydown={(e) => activateKey(e, () => openZone(z.id))}
								>
									<title>
										{z.name} · {z.id} · {z.hexes} sea hexes{#if zoneFleetList.length}
											· {zoneFleetList.length} fleet(s) assigned{/if}
									</title>
									<rect
										x="-32"
										y="-7"
										width="64"
										height="14"
										rx="2"
										style:fill="var(--color-surface-0)"
										fill-opacity={z.id === selectedZoneId ? 0.9 : 0.55}
										style:stroke={z.id === selectedZoneId ? "#7dd3fc" : "transparent"}
										stroke-width="0.6"
									/>
									<text
										y="-1"
										text-anchor="middle"
										font-size="5.4"
										font-weight="600"
										class="data"
										style:fill="#bae6fd"
										style:paint-order="stroke"
										style:stroke="var(--color-surface-0)"
										stroke-width="1.4"
									>
										{z.name}
									</text>
									<text y="5" text-anchor="middle" font-size="4.4" class="data" style:fill="#7dd3fc">
										{z.id}
									</text>
									{#if assigned}
										<circle cx="25" cy="-4" r="1.6" style:fill="#fbbf24" />
									{/if}
								</g>
							{/each}
						</g>
						<!-- Task forces and recent fleet events -->
						<g>
							{#each fleetMarkers as f (f.id)}
								{#if f.d}
									<path
										d={f.d}
										fill="#38bdf8"
										fill-opacity="0.07"
										stroke="#38bdf8"
										stroke-opacity={f.id === selectedFleetId ? 0.8 : 0.4}
										stroke-width={(f.id === selectedFleetId ? 1.2 : 0.7) * k}
										stroke-dasharray="{3 * k} {2 * k}"
										stroke-linejoin="round"
										pointer-events="none"
									/>
								{/if}
								<g
									transform="translate({f.x} {f.y}) scale({k})"
									class="pointer-events-auto cursor-pointer"
									role="button"
									tabindex="-1"
									aria-label="Task force {f.name}"
									onpointerdown={(e) => e.stopPropagation()}
									onclick={(e) => {
										e.stopPropagation();
										openFleet(f.id);
									}}
									onkeydown={(e) => activateKey(e, () => openFleet(f.id))}
								>
									<title>{f.name} · {f.ships.length} ships · {f.hexes.length} held hexes</title>
									<path
										d="M-10 -4 L10 -4 L7 5 L-7 5 Z"
										style:fill="var(--color-surface-0)"
										style:stroke="#38bdf8"
										stroke-width="1.1"
									/>
									<path d="M-4 1 H4 M-2 1 V-2 M2 1 V-2" stroke="#7dd3fc" stroke-width="1" stroke-linecap="round" />
									<text
										x="0"
										y="-6"
										text-anchor="middle"
										font-size="5.6"
										font-weight="700"
										class="data"
										style:fill="#e0f2fe"
									>
										{f.ships.length}
									</text>
								</g>
							{/each}
							{#each eventMarkers as e (e.id)}
								<g transform="translate({e.x} {e.y}) scale({k})" pointer-events="none">
									<title>{e.kind} · {e.q},{e.r} · {e.message ?? ""}</title>
									<circle class="event-pulse" r="8" fill="none" style:stroke={eventTone(e.kind)} stroke-width="1" />
									<circle r="2.4" style:fill={eventTone(e.kind)} />
								</g>
							{/each}
						</g>
					{/if}
					<!-- Ports, ships and minefields -->
					<g class="sea-markers" pointer-events="none">
						{#each mineMarkers as m (m.id)}
							<g transform="translate({m.x + 7 * k} {m.y - 7 * k}) scale({k})">
								<title>Minefield · strength {m.strength}</title>
								<g style:stroke="var(--color-error)" stroke-width="1.2" stroke-linecap="round">
									<line x1="-4.5" y1="0" x2="4.5" y2="0" />
									<line x1="0" y1="-4.5" x2="0" y2="4.5" />
									<line x1="-3.2" y1="-3.2" x2="3.2" y2="3.2" />
									<line x1="-3.2" y1="3.2" x2="3.2" y2="-3.2" />
								</g>
								<circle
									r="2.6"
									style:fill="var(--color-surface-0)"
									style:stroke="var(--color-error)"
									stroke-width="1.2"
								/>
							</g>
						{/each}
						{#each portMarkers as p (p.id)}
							<g
								transform="translate({p.x} {p.y}) scale({k})"
								class="pointer-events-auto cursor-pointer"
								role="button"
								tabindex="-1"
								aria-label="Port {p.name}"
								onpointerdown={(e) => e.stopPropagation()}
								onclick={(e) => {
									e.stopPropagation();
									selectHex(hexKey(p));
								}}
								onkeydown={(e) => activateKey(e, () => selectHex(hexKey(p)))}
							>
								<title>
									{p.name} · hex {p.q},{p.r} · port L{p.level}{p.dock ? ` · dock L${p.dock.level}` : ""}{p.queue.length
										? ` · ${p.queue.length} in dock`
										: ""}{p.blockaded ? " · BLOCKADED" : ""}
								</title>
								<circle
									r="7.5"
									style:fill="var(--color-surface-0)"
									stroke={p.blockaded ? "var(--color-error)" : "#38bdf8"}
									stroke-width="1.2"
								/>
								{#if p.blockaded}
									<circle r="9.5" fill="none" stroke="var(--color-error)" stroke-width="0.9" stroke-dasharray="2 2" />
								{/if}
								<g fill="none" stroke="#7dd3fc" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round">
									<circle cx="0" cy="-3.6" r="1.3" />
									<path d="M0 -2.3 V4.2 M-2.6 -0.8 H2.6 M-4 1.6 Q-3.4 4.4 0 4.4 Q3.4 4.4 4 1.6" />
								</g>
								<!-- Dock level pips under the harbour glyph -->
								{#each Array.from({ length: p.dock?.level ?? 0 }) as _, i (i)}
									<rect x={-4 + i * 2.8} y="5.6" width="1.8" height="1.8" style:fill="#7dd3fc" />
								{/each}
								<text
									x="11"
									y="1"
									font-size="8"
									class="data"
									style:fill={p.blockaded ? "var(--color-error)" : "#7dd3fc"}
									style:paint-order="stroke"
									style:stroke="var(--color-surface-0)"
									stroke-width="2.5"
								>
									{p.name}
								</text>
								<text x="11" y="8" font-size="5" class="data" style:fill="var(--color-fg-muted)">
									L{p.level}{p.dock ? ` · dock ${p.dock.level}` : ""}{p.queue.length
										? ` · ${p.queue.length} job${p.queue.length === 1 ? "" : "s"}`
										: ""}{p.blockaded ? " · blockaded" : ""}
								</text>
							</g>
						{/each}
						{#each shipMarkers as s (s.id)}
							{const side = $derived(
								s.stateId === data.sa?.side?.stateId || sideStates.has(s.stateId)
									? "friend"
									: data.sa?.enemyStateIds?.includes(s.stateId)
										? "hostile"
										: "unknown"
							)}
							<g
								transform="translate({s.x} {s.y + 12 * k}) scale({k})"
								class="pointer-events-auto cursor-pointer"
								role="button"
								tabindex="-1"
								aria-label="{s.label} card"
								onpointerdown={(e) => e.stopPropagation()}
								onclick={(e) => {
									e.stopPropagation();
									openShip(s.id);
								}}
								onkeydown={(e) => activateKey(e, () => openShip(s.id))}
							>
								<title>{s.label} · hex {s.q},{s.r} · {s.health} hp{s.fleet ? ` · ${s.fleet.name}` : ""}</title>
								<!-- APP-6 sea surface frames: circle friend, diamond hostile, square other -->
								{#if side === "friend"}
									<circle
										r="6"
										style:fill={TACTICAL.friend.fill}
										style:stroke={TACTICAL.friend.stroke}
										stroke-width="1.2"
									/>
								{:else if side === "hostile"}
									<path
										d="M0 -7 L7 0 L0 7 L-7 0 Z"
										style:fill={TACTICAL.hostile.fill}
										style:stroke={TACTICAL.hostile.stroke}
										stroke-width="1.2"
									/>
								{:else}
									<rect
										x="-5.5"
										y="-5.5"
										width="11"
										height="11"
										style:fill={TACTICAL.unknown.fill}
										style:stroke={TACTICAL.unknown.stroke}
										stroke-width="1.2"
									/>
								{/if}
								<text
									x="0"
									y="2"
									text-anchor="middle"
									font-size="4.6"
									font-weight="bold"
									style:fill={TACTICAL[side].text}
								>
									{s.short}
								</text>
								<!-- Hull condition strip under the frame -->
								<rect x="-6" y="7.4" width="12" height="1.5" rx="0.75" style:fill="var(--color-surface-6)" />
								<rect
									x="-6"
									y="7.4"
									width={(12 * Math.max(0, Math.min(100, s.health))) / 100}
									height="1.5"
									rx="0.75"
									style:fill={s.health > 60
										? "var(--color-success)"
										: s.health > 30
											? "var(--color-warning)"
											: "var(--color-error)"}
								/>
							</g>
						{/each}
					</g>
				{/if}

				{#if mode !== "land" && overlays.friendly}
					<!-- Own sea or air units at their home region -->
					<g pointer-events="none">
						{#each domainUnitMarkers as u (u.id + ":" + u.glyph)}
							<g transform="translate({u.x} {u.y - (16 + u.slot * 13) * k}) scale({k})">
								<title>{u.glyph} ×{u.count}</title>
								<rect
									x="-12"
									y="-5.5"
									width="34"
									height="11"
									rx="5.5"
									style:fill="var(--color-surface-0)"
									style:stroke={TACTICAL.friend.stroke}
								/>
								{#if mode === "aerial"}
									<path
										transform="translate(-6.5 0) rotate(45)"
										d="M0 -4.5 L0.8 -1.2 L4 0.6 L4 1.5 L0.8 0.7 L0.5 3.2 L1.6 4 L1.6 4.6 L0 4.1 L-1.6 4.6 L-1.6 4 L-0.5 3.2 L-0.8 0.7 L-4 1.5 L-4 0.6 L-0.8 -1.2 Z"
										style:fill={TACTICAL.friend.icon}
									/>
								{:else}
									<path
										d="M-10 -0.5 H-3 L-4.2 2.5 H-8.8 Z M-7 -0.5 V-3.5 H-5.6 V-0.5"
										style:fill={TACTICAL.friend.icon}
									/>
								{/if}
								<text x="0" y="2.2" font-size="6" font-weight="bold" style:fill={TACTICAL.friend.text}>{u.glyph}</text>
								<text x="20" y="2.2" text-anchor="end" font-size="6" class="data" style:fill={TACTICAL.friend.text}>
									{u.count}
								</text>
							</g>
						{/each}
					</g>
				{/if}

				{#if overlays.recon && showLand}
					{#each reconMarkers as m (m.id)}
						<ReconSector
							x={m.x}
							y={m.y}
							r={Math.max(m.r * 1.2, 14 * k)}
							label={m.age}
							strength={m.strength}
							fontSize={9 * k}
						/>
					{/each}
					{#each inFlightMarkers as m, i (i)}
						<ReconSector x={m.c.x} y={m.c.y} r={Math.max(m.c.r * 1.3, 16 * k)} pending />
					{/each}
				{/if}

				{#if overlays.battles && showLand}
					{#each battleMarkers as b (b.id)}
						<RangeRing x={b.x} y={b.y} r={Math.max(b.r * 1.1, 16 * k)} />
					{/each}
					{#each battleMarkers as b (b.id)}
						{#if b.ox != null && b.oy != null}
							<AttackArrow x1={b.ox} y1={b.oy} x2={b.x} y2={b.y} headSize={8 * k} inset={Math.max(b.r * 0.4, 6 * k)} />
						{/if}
					{/each}
				{/if}

				{#if overlays.strikes && showLand}
					{#each strikeMarkers as m (m.id)}
						<!-- Impact burst, up and to the right of the region's centre -->
						<g
							transform="translate({m.x + Math.max(m.r * 0.5, 10 * k)} {m.y - Math.max(m.r * 0.5, 10 * k)}) scale({k})"
							class="pointer-events-none"
						>
							<title>{m.count} strike{m.count === 1 ? "" : "s"}, {m.casualties} civilians killed (24 h)</title>
							<path
								d="M0 -7 L2 -2 L7 -2 L3 1 L5 6 L0 3 L-5 6 L-3 1 L-7 -2 L-2 -2 Z"
								style:fill={m.casualties ? "var(--color-error)" : "var(--color-warning)"}
								style:stroke="var(--color-surface-0)"
								stroke-width="1"
							/>
							{#if m.count > 1}
								<text
									x="9"
									y="3"
									font-size="8"
									class="data"
									style:fill="var(--color-warning)"
									style:paint-order="stroke"
									style:stroke="var(--color-surface-0)"
									stroke-width="2"
								>
									{m.count}
								</text>
							{/if}
						</g>
					{/each}
				{/if}

				{#if overlays.friendly && showLand}
					{#each friendlyMarkers as m (m.id)}
						<UnitSymbol
							affiliation="friend"
							unitType={m.unitType}
							count={m.total}
							x={m.x - (overlays.hostile && hasHostileAt.has(m.id) ? 16 * k : 0)}
							y={m.y}
							scale={0.85 * k}
							dashed={m.ally}
						/>
					{/each}
				{/if}

				{#if overlays.hostile && showLand}
					{#each hostileMarkers as m (m.id)}
						<UnitSymbol
							affiliation={m.known ? "hostile" : "unknown"}
							unitType={m.dominant}
							count={m.known ? m.count : null}
							estimated={m.estimated}
							x={m.x + (overlays.friendly && hasFriendlyAt.has(m.id) ? 16 * k : 0)}
							y={m.y}
							scale={0.85 * k}
						/>
					{/each}
				{/if}

				<PingLayer pings={pings.shown} {k} {now} />
			</svg>
		</div>

		{#if strategicOpen}
			<StrategicMap
				regionMap={data.regionMap}
				stateColorMap={data.stateColorMap}
				states={data.states}
				{selectedId}
				ownStateIds={[...sideStates]}
				warAttackerStateIds={[...(data.warAttackerStateIds ?? [])]}
				warDefenderStateIds={[...(data.warDefenderStateIds ?? [])]}
				onselect={openRegion}
			/>
		{/if}
	</div>

	<!-- Chart-edge graticule: degrees on the neatline, fixed to the viewport -->
	{#if isDesktop && !strategicOpen && (edgeTicks.lon.length || edgeTicks.lat.length)}
		<div class="pointer-events-none absolute inset-0 z-[5]" aria-hidden="true">
			{#each edgeTicks.lon as t}
				<span class="chart-edge chart-edge-top" style:left="{t.at}px">{t.label}</span>
			{/each}
			{#each edgeTicks.lat as t}
				<span class="chart-edge chart-edge-right" style:top="{t.at}px">{t.label}</span>
			{/each}
		</div>
	{/if}

	<!-- Left rail: chart instruments (mode, base chart, overlays, ops) -->
	<nav
		class="map-instruments panel absolute top-2 left-2 z-10 flex max-h-[calc(100%_-_11rem)] w-40 flex-col gap-1 overflow-y-auto rounded-sm p-1.5 max-md:hidden"
		aria-label="Map layers and overlays"
		style:display={strategicOpen ? "none" : undefined}
	>
		<div class="flex items-center justify-between border-b border-line/20 px-0.5 pb-1">
			<p class="text-[9px] font-bold tracking-[0.18em] text-fg-muted uppercase">Instruments</p>
			<span class="data text-[9px] text-fg-faint">1/1</span>
		</div>

		<div class="map-instrument-group" role="group" aria-label="Map mode">
			<p class="map-instrument-label">Mode</p>
			{#each MODES as m (m.value)}
				<button
					type="button"
					class={buttonClass({
						variant: mode === m.value ? "soft-blue" : "ghost",
						size: "xs",
						class: "w-full justify-start gap-2 px-1.5 font-normal"
					})}
					aria-pressed={mode === m.value}
					data-tutorial={m.value === "naval" ? "naval-mode" : m.value === "aerial" ? "aerial-mode" : undefined}
					onclick={() => setMode(m.value)}
				>
					<m.icon class="size-4 shrink-0" />
					<span class="truncate">{m.label}</span>
				</button>
			{/each}
		</div>

		<div class="map-instrument-group" role="group" aria-label="Base chart">
			<p class="map-instrument-label">Chart</p>
			{#each BASE_LAYERS as l (l.value)}
				<button
					type="button"
					class={buttonClass({
						variant: base === l.value ? "soft-blue" : "ghost",
						size: "xs",
						class: "w-full justify-start gap-2 px-1.5 font-normal"
					})}
					aria-pressed={base === l.value}
					onclick={() => {
						base = l.value;
						heatOpen = false;
					}}
				>
					<l.icon class="size-4 shrink-0" />
					<span class="truncate">{l.label}</span>
				</button>
			{/each}
			<button
				type="button"
				class={buttonClass({
					variant: isHeat ? "soft-blue" : "ghost",
					size: "xs",
					class: "w-full justify-start gap-2 px-1.5 font-normal"
				})}
				aria-expanded={heatOpen}
				onclick={() => (heatOpen = !heatOpen)}
			>
				<IconHeat class="size-4 shrink-0" />
				<span class="truncate">Heatmap</span>
				<IconChevronRight
					class="ml-auto size-3 shrink-0 transition-transform motion-reduce:transition-none {heatOpen
						? 'rotate-90'
						: ''}"
				/>
			</button>
			{#if heatOpen}
				<div class="ml-2 flex flex-col gap-0.5 border-l border-line/20 pl-1.5">
					{#each HEAT_LAYERS as h (h.value)}
						<button
							type="button"
							class="rounded-sm px-1.5 py-0.5 text-left text-[10px] transition-colors {base === h.value
								? 'text-primary-fg font-semibold'
								: 'text-fg-muted hover:bg-surface-5 hover:text-fg'}"
							aria-pressed={base === h.value}
							onclick={() => {
								base = h.value;
								heatOpen = false;
							}}
						>
							{h.label}
						</button>
					{/each}
				</div>
			{/if}
		</div>

		<div class="map-instrument-group" role="group" aria-label="Tactical overlays">
			<p class="map-instrument-label">Overlays</p>
			{#each OVERLAYS as o (o.key)}
				<button
					type="button"
					class={buttonClass({
						variant: overlays[o.key] ? "soft-blue" : "ghost",
						size: "xs",
						class: "w-full justify-start gap-2 px-1.5 font-normal"
					})}
					aria-pressed={overlays[o.key]}
					onclick={() => (overlays[o.key] = !overlays[o.key])}
				>
					<o.icon class="size-4 shrink-0" />
					<span class="truncate">{o.label}</span>
				</button>
			{/each}
		</div>

		<div class="map-instrument-group" role="group" aria-label="Operations">
			<p class="map-instrument-label">Ops</p>
			<button
				type="button"
				class={buttonClass({
					variant: multiSelect ? "soft-blue" : "ghost",
					size: "xs",
					class: "w-full justify-start gap-2 px-1.5 font-normal"
				})}
				aria-pressed={multiSelect}
				onclick={() => (multiSelect = !multiSelect)}
			>
				<IconMultiSelect class="size-4 shrink-0" />
				<span class="truncate">Multi-select</span>
			</button>
			<a
				href="/intel"
				class={buttonClass({ variant: "ghost", size: "xs", class: "w-full justify-start gap-2 px-1.5 font-normal" })}
			>
				<IconDocument class="size-4 shrink-0" />
				<span class="truncate">Intel reports</span>
			</a>
		</div>
	</nav>

	<!-- Selected EEZ band (naval mode) -->
	{#if selectedEez}
		<div
			class="panel absolute right-14 top-28 z-20 w-64 rounded-sm p-3 text-xs shadow-lg animate-pop-in"
			data-testid="eez-panel"
		>
			<div class="flex items-center justify-between gap-2">
				<h2 class="font-semibold text-heading">EEZ · {selectedEez.name}</h2>
				<IconButton
					icon={IconDismiss}
					label="Close"
					size="xs"
					shape="square"
					variant="ghost"
					onclick={() => (selectedEezId = null)}
				/>
			</div>
			<div class="mt-1 text-fg-muted">
				{selectedEez.stateName} · {selectedEez.hexes} sea hex{selectedEez.hexes === 1 ? "" : "es"} from the coast to the open
				grid
			</div>
			{#if selectedEez.ports.length}
				<div class="mt-2">
					Port{selectedEez.ports.length === 1 ? "" : "s"}: {selectedEez.ports.map((p) => p.name).join(", ")}
				</div>
			{/if}
			<div class="mt-1">
				{#if selectedEez.ships.length}
					Ships: {selectedEez.ships.map((x) => SHIP_CLASSES[x.shipClass]?.short ?? x.shipClass).join(", ")}
				{:else}
					<span class="text-fg-muted">No ships in the zone.</span>
				{/if}
			</div>
			{#if selectedEez.mines}
				<div class="mt-1 text-error">{selectedEez.mines} minefield{selectedEez.mines === 1 ? "" : "s"}</div>
			{/if}
			<div class="mt-2 flex flex-wrap gap-x-3 gap-y-1 border-t border-line/20 pt-2">
				<button
					type="button"
					class="text-[11px] text-primary-fg hover:underline"
					onclick={() => {
						const id = selectedEez!.regionId;
						selectedEezId = null;
						openRegion(id);
					}}
				>
					Coastal region →
				</button>
				{#if selectedEezHexKey}
					{const key = $derived(selectedEezHexKey)}
					<button
						type="button"
						class="text-[11px] text-primary-fg hover:underline"
						onclick={() => {
							selectedEezId = null;
							selectedHexKeys = new Set([key]);
							selectedHexKey = key;
						}}
					>
						Hex {key} →
					</button>
				{/if}
			</div>
		</div>
	{/if}

	<!-- Selected hull -->
	{#if selectedShip}
		<div class="panel absolute right-14 top-28 z-20 w-64 rounded-sm p-3 text-xs shadow-lg animate-pop-in">
			<div class="flex items-center justify-between gap-2">
				<h2 class="font-semibold text-heading">{selectedShip.name ?? selectedShip.label}</h2>
				<IconButton
					icon={IconDismiss}
					label="Close"
					size="xs"
					shape="square"
					variant="ghost"
					onclick={() => (selectedShipId = null)}
				/>
			</div>
			<div class="mt-1 text-fg-muted">
				{selectedShip.label} · {selectedShip.short} · {stateById.get(selectedShip.stateId)?.name ??
					`State #${selectedShip.stateId}`}
			</div>
			{#if selectedShip.fleet}
				<div class="mt-0.5 text-fg-muted">Task force {selectedShip.fleet.name}</div>
			{/if}
			<div class="mt-2 space-y-1">
				<div class="flex items-center justify-between">
					<span class="text-fg-muted">Hull</span>
					<span class="data">{selectedShip.health}%</span>
				</div>
				<div class="h-1.5 rounded-full bg-surface-6">
					<div
						class="h-full rounded-full"
						style:width="{Math.max(0, Math.min(100, selectedShip.health))}%"
						style:background={selectedShip.health > 60
							? "var(--color-success)"
							: selectedShip.health > 30
								? "var(--color-warning)"
								: "var(--color-error)"}
					></div>
				</div>
				{#if selectedShip.fuel != null}
					<div class="flex items-center justify-between">
						<span class="text-fg-muted">Fuel</span>
						<span class="data">{selectedShip.fuel}</span>
					</div>
				{/if}
				<div class="flex items-center justify-between">
					<span class="text-fg-muted">Status</span>
					<Badge
						tone={selectedShip.status === "moving" ? "blue" : selectedShip.status === "repairing" ? "amber" : "neutral"}
						size="xs"
					>
						{selectedShip.status}
					</Badge>
				</div>
			</div>
			{#if selectedShip.experience != null}
				<ShipRankMeter
					experience={selectedShip.experience}
					kills={selectedShip.kills}
					compact
					class="mt-2 border-t border-line/20 pt-2"
				/>
			{/if}
			<div class="mt-2 border-t border-line/20 pt-2 text-fg-muted">
				Hex {selectedShip.q},{selectedShip.r} · {seaZoneName(seaZoneOf(selectedShip))}
			</div>
			<a
				href="/training?view=navy&hex={selectedShip.q},{selectedShip.r}"
				class="mt-2 inline-block text-[11px] text-primary-fg hover:underline"
			>
				Open in fleet console →
			</a>
		</div>
	{/if}

	<!-- Selected task force -->
	{#if selectedFleet}
		{const crew = $derived(
			aggregateShipRank(selectedFleet.ships.map((s) => s.experience).filter((xp): xp is number => xp != null))
		)}
		<div class="panel absolute right-14 top-28 z-20 w-64 rounded-sm p-3 text-xs shadow-lg animate-pop-in">
			<div class="flex items-center justify-between gap-2">
				<h2 class="font-semibold text-heading">{selectedFleet.name}</h2>
				<IconButton
					icon={IconDismiss}
					label="Close"
					size="xs"
					shape="square"
					variant="ghost"
					onclick={() => (selectedFleetId = null)}
				/>
			</div>
			<div class="mt-1 flex flex-wrap items-center gap-1 text-fg-muted">
				{#if selectedFleet.commander}
					<span>Commander {selectedFleet.commander.name}</span>
					<CommanderRankBadge experience={selectedFleet.commander.experience} size="xs" />
				{:else}
					<span>No commander</span>
				{/if}
				<span>· {selectedFleet.ships.length} ship{selectedFleet.ships.length === 1 ? "" : "s"}</span>
			</div>
			<div class="mt-1 flex items-center justify-between">
				<span class="text-fg-muted">Hull strength</span>
				<span class="data">{selectedFleet.strength.toLocaleString()}</span>
			</div>
			<div class="mt-1 flex flex-wrap items-center gap-1 text-fg-muted">
				<ShipRankBadge rank={crew.rank} />
				<span class="text-[10px]">{shipRankMix(crew) || "No hulls afloat"}</span>
			</div>
			<div class="mt-1 flex items-center justify-between">
				<span class="text-fg-muted">Held hexes</span>
				<span class="data">{selectedFleet.hexes.length}</span>
			</div>
			{#if selectedFleet.ships.length}
				<div class="mt-2 border-t border-line/20 pt-2">
					<div class="mb-1 font-semibold text-heading">Ships</div>
					<div class="max-h-40 space-y-0.5 overflow-y-auto">
						{#each selectedFleet.ships as ship (ship.id)}
							<button
								type="button"
								class="flex w-full items-center gap-2 rounded-sm px-1 py-0.5 text-left hover:bg-surface-5"
								onclick={() => {
									selectedShipId = ship.id;
									selectedFleetId = null;
								}}
							>
								<span class="data w-7 shrink-0 text-fg-muted">{ship.short}</span>
								<span class="min-w-0 flex-1 truncate">{ship.name ?? ship.label}</span>
								{#if ship.experience != null}
									<ShipRankBadge experience={ship.experience} showLabel={false} />
								{/if}
								<span class="data text-fg-muted">{ship.health}%</span>
							</button>
						{/each}
					</div>
				</div>
			{/if}
			{#if selectedFleet.hexes.length}
				<div class="mt-2 border-t border-line/20 pt-2">
					<div class="mb-1 font-semibold text-heading">Held hexes</div>
					<div class="max-h-24 overflow-y-auto font-mono text-[10px] text-fg-muted">
						{selectedFleet.hexes.map((h) => `${h.q},${h.r}`).join(" · ")}
					</div>
				</div>
			{/if}
			<div class="mt-2 border-t border-line/20 pt-2">
				<div class="mb-1 flex items-center justify-between">
					<span class="font-semibold text-heading">Naval sectors</span>
					<span class="data text-[10px] text-fg-muted">{selectedFleet.sectors.length}/{seaZoneIds().length}</span>
				</div>
				{#if data.canCommand}
					<div class="flex max-h-40 flex-wrap gap-1 overflow-y-auto">
						{#each seaZoneIds() as id (id)}
							{const on = $derived(selectedFleet.sectors.includes(id))}
							<form method="POST" action="?/toggleFleetSector" use:enhance={enhanceAction}>
								<input type="hidden" name="fleetId" value={selectedFleet.id} />
								<input type="hidden" name="sectorId" value={id} />
								<button
									type="submit"
									class="rounded-sm border px-1 py-0.5 font-mono text-[10px] transition-colors {on
										? 'border-warning/60 bg-warning/20 text-warning'
										: 'border-line/25 text-fg-muted hover:border-line/50 hover:text-fg'}"
									aria-pressed={on}
									title="{seaZoneName(id)} ({id})"
								>
									{id.replace("SZ-", "")}
								</button>
							</form>
						{/each}
					</div>
				{:else if selectedFleet.sectors.length}
					<div class="flex flex-wrap gap-1 font-mono text-[10px] text-fg-muted">
						{selectedFleet.sectors.join(" · ")}
					</div>
				{:else}
					<p class="text-fg-muted">No sector assigned.</p>
				{/if}
			</div>
			<a href="/training?view=navy" class="mt-2 inline-block text-[11px] text-primary-fg hover:underline">
				Open in fleet console →
			</a>
		</div>
	{/if}

	<!-- Selected sea zone -->
	{#if selectedZone}
		{const own = $derived(forceHullStrength(selectedZone.own))}
		{const enemy = $derived(forceHullStrength(selectedZone.enemy))}
		{const zoneFleetList = $derived(zoneFleets.get(selectedZone.id) ?? [])}
		{const freeFleets = $derived((data.sea.fleets ?? []).filter((f) => !zoneFleetList.some((a) => a.id === f.id)))}
		<div class="panel absolute right-14 top-28 z-20 w-64 rounded-sm p-3 text-xs shadow-lg animate-pop-in">
			<div class="flex items-center justify-between gap-2">
				<h2 class="font-semibold text-heading">{selectedZone.name}</h2>
				<IconButton
					icon={IconDismiss}
					label="Close"
					size="xs"
					shape="square"
					variant="ghost"
					onclick={() => (selectedZoneId = null)}
				/>
			</div>
			<div class="mt-1 text-fg-muted">
				{selectedZone.id} · {selectedZone.shape?.hexes ?? 0} sea hex{(selectedZone.shape?.hexes ?? 0) === 1 ? "" : "es"} ·
				open waters, no sovereignty
			</div>
			<div class="mt-2 space-y-1.5">
				<div class="flex items-center justify-between">
					<span class="text-fg-muted">Own hulls ({selectedZone.own.length})</span>
					<span class="data">{own.toLocaleString()}</span>
				</div>
				<div class="h-2 overflow-hidden rounded-full bg-surface-6">
					<div
						class="h-full rounded-full bg-success"
						style:width="{own + enemy > 0 ? Math.round((own / (own + enemy)) * 100) : 0}%"
					></div>
				</div>
				<div class="flex items-center justify-between">
					<span class="text-fg-muted">Known enemy hulls ({selectedZone.enemy.length})</span>
					<span class="data">{enemy.toLocaleString()}</span>
				</div>
				<div class="h-2 overflow-hidden rounded-full bg-surface-6">
					<div
						class="h-full rounded-full bg-error"
						style:width="{own + enemy > 0 ? Math.round((enemy / (own + enemy)) * 100) : 0}%"
					></div>
				</div>
				{#if selectedZone.neutral.length}
					<div class="text-fg-muted">{selectedZone.neutral.length} neutral hull(s) in the zone</div>
				{/if}
				{#if !selectedZone.own.length && !selectedZone.enemy.length}
					<p class="text-fg-muted">No warships sighted in this zone.</p>
				{/if}
			</div>
			{#if data.sea.ports.some((p) => seaZoneOf(p) === selectedZone.id)}
				<div class="mt-2 border-t border-line/20 pt-2 text-fg-muted">
					Ports:
					{data.sea.ports
						.filter((p) => seaZoneOf(p) === selectedZone.id)
						.map((p) => p.name)
						.join(", ")}
				</div>
			{/if}
			<div class="mt-2 border-t border-line/20 pt-2">
				<div class="mb-1 flex items-center justify-between">
					<span class="font-semibold text-heading">Task forces here</span>
					<span class="data text-[10px] text-fg-muted">{zoneFleetList.length}</span>
				</div>
				{#if zoneFleetList.length}
					<div class="flex flex-wrap gap-1">
						{#each zoneFleetList as f (f.id)}
							<form method="POST" action="?/toggleFleetSector" use:enhance={enhanceAction}>
								<input type="hidden" name="fleetId" value={f.id} />
								<input type="hidden" name="sectorId" value={selectedZone.id} />
								<span
									class="inline-flex items-center gap-1 rounded-sm border border-warning/50 bg-warning/15 py-0.5 pr-0.5 pl-1.5 text-[10px] text-warning"
								>
									{f.name}
									<button
										type="submit"
										class="grid size-4 place-items-center rounded-sm hover:bg-error/15 hover:text-error"
										title="Release {f.name} from {selectedZone.id}"
										aria-label="Release {f.name} from {selectedZone.id}"
									>
										×
									</button>
								</span>
							</form>
						{/each}
					</div>
				{:else}
					<p class="text-fg-muted">No task force assigned to this sector.</p>
				{/if}
				{#if data.canCommand && freeFleets.length}
					<form
						method="POST"
						action="?/toggleFleetSector"
						use:enhance={enhanceAction}
						class="mt-1 flex items-center gap-1"
					>
						<input type="hidden" name="sectorId" value={selectedZone.id} />
						<select
							name="fleetId"
							required
							aria-label="Fleet to assign"
							class="min-w-0 flex-1 rounded border border-line/30 bg-surface-2 px-1.5 py-1 text-[11px]"
						>
							<option value="">Fleet…</option>
							{#each freeFleets as f (f.id)}
								<option value={f.id}>{f.name}</option>
							{/each}
						</select>
						<Button type="submit" size="xs" variant="ghost">Assign</Button>
					</form>
				{/if}
			</div>
		</div>
	{/if}

	<!-- Fleet log -->
	{#if eventsOpen}
		<div class="panel absolute right-14 top-14 z-20 max-h-96 w-72 overflow-y-auto rounded-sm p-3 text-xs shadow-lg">
			<div class="flex items-center justify-between">
				<h2 class="section-title text-sm">Fleet log</h2>
				<IconButton
					icon={IconDismiss}
					label="Close fleet log"
					size="xs"
					shape="square"
					onclick={() => (eventsOpen = false)}
				/>
			</div>
			{#if eventMarkers.length}
				<ul class="mt-2 space-y-1.5">
					{#each eventMarkers.slice(0, 20) as e (e.id)}
						<li class="flex items-start gap-2">
							<span class="mt-1 size-1.5 shrink-0 rounded-full" style:background={eventTone(e.kind)}></span>
							<div class="min-w-0 flex-1">
								<div class="text-fg-soft">{e.message ?? e.kind}</div>
								<div class="font-mono text-[10px] text-fg-faint">
									{e.q},{e.r} · {ageLabel(e.createdAt, now)}
								</div>
							</div>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="mt-2 text-fg-muted">No fleet activity logged for your side.</p>
			{/if}
		</div>
	{/if}

	<!-- Selected sea hex -->
	{#if selectedHexInfo}
		<div class="panel absolute right-14 top-28 z-20 w-64 rounded-sm p-3 text-xs shadow-lg animate-pop-in">
			<div class="flex items-center justify-between gap-2">
				<h2 class="font-semibold text-heading">Sea hex {selectedHexInfo.q},{selectedHexInfo.r}</h2>
				<IconButton
					icon={IconDismiss}
					label="Close"
					size="xs"
					shape="square"
					variant="ghost"
					onclick={() => (selectedHexKey = null)}
				/>
			</div>
			<div class="mt-1 text-fg-muted">
				{#if selectedHexInfo.owner}
					EEZ of {selectedHexInfo.owner.stateName} · region #{selectedHexInfo.owner.regionId}
				{:else}
					Outside a coastal EEZ
				{/if}
			</div>
			<div class="mt-1">
				{seaHexes.find((h) => h.key === selectedHexKey)?.condition === "icy"
					? "Icy waters"
					: seaHexes.find((h) => h.key === selectedHexKey)?.condition === "stormy"
						? "Stormy seas"
						: "Calm seas"}
			</div>
			<button
				type="button"
				class="mt-1 flex w-full items-center justify-between gap-2 rounded-sm border border-line/15 px-1.5 py-1 text-left hover:border-friendly/50"
				onclick={() => {
					selectedZoneId = selectedHexInfo!.zone.id;
					selectedHexKey = null;
				}}
			>
				<span class="min-w-0 truncate">Sea zone · {selectedHexInfo.zone.name}</span>
				<span class="data shrink-0 text-fg-muted">
					{forceHullStrength(selectedHexInfo.zone.own)} vs {forceHullStrength(selectedHexInfo.zone.enemy)}
				</span>
			</button>
			{#if selectedHexKeys.size > 1}
				<div class="mt-1 text-primary-fg">{selectedHexKeys.size} hexes selected for a fleet order</div>
			{/if}
			{#if selectedHexInfo.port}
				{const port = $derived(selectedHexInfo.port)}
				<div class="mt-2 rounded-sm border border-line/20 p-1.5">
					<div class="flex items-center justify-between gap-2">
						<span class="font-medium">Port {port.name}</span>
						<Badge tone={port.blockaded ? "red" : "blue"} size="xs">
							{port.blockaded ? "Blockaded" : `Port L${port.level}`}
						</Badge>
					</div>
					<div class="mt-0.5 text-fg-muted">
						Dock {port.dock ? `L${port.dock.level}` : "none"}{port.queue.length
							? ` · ${port.queue.length} job${port.queue.length === 1 ? "" : "s"}`
							: ""}
					</div>
					{#each port.queue as job (job.id)}
						<div class="text-[10px] text-fg-muted">
							{job.kind}
							{job.shipClass ? (SHIP_CLASSES[job.shipClass]?.short ?? job.shipClass) : ""}
							· {job.status}{job.completesAt ? ` · ${countdown(job.completesAt, now) ?? "done"}` : ""}
						</div>
					{/each}
					{#if port.blockaded}
						<div class="mt-0.5 text-error">Enemy mines close the approach.</div>
					{/if}
				</div>
			{/if}
			{#if selectedHexInfo.ships.length}
				<div class="mt-1">
					Ships: {selectedHexInfo.ships.map((s) => SHIP_CLASSES[s.shipClass]?.short ?? s.shipClass).join(", ")}
				</div>
			{/if}
			{#if selectedHexInfo.mines.length}
				<div class="mt-1 text-error">
					{selectedHexInfo.mines.length} minefield{selectedHexInfo.mines.length === 1 ? "" : "s"}
				</div>
			{/if}
			<div class="mt-2 border-t border-line/20 pt-2">
				<div class="mb-1 font-semibold text-heading">Sea intel</div>
				{#if selectedHexInfo.intel}
					<div class="text-fg-muted">
						{selectedHexInfo.intel.sensor} · {Object.entries(selectedHexInfo.intel.contacts ?? {})
							.map(([kind, n]) => `${kind} ×${n}`)
							.join(", ") || "no contacts"} ·
						{selectedHexInfo.intel.mines} mines · {selectedHexInfo.intel.confidence}% confidence
					</div>
				{:else}
					<div class="text-fg-muted">No fresh pass over this hex.</div>
				{/if}
				{#if seaImagery}
					<button
						type="button"
						class="mt-1 text-[11px] text-primary-fg hover:underline"
						onclick={() => (showSeaImage = !showSeaImage)}
					>
						{showSeaImage ? "Hide imagery" : "View imagery"} →
					</button>
					{#if showSeaImage}
						<div class="mt-1 overflow-hidden rounded-sm border border-line/20">
							<SensorImage input={seaImagery.input} scene={seaImagery.scene} variant="mini" />
						</div>
					{/if}
				{/if}
				{#if data.sea.sensors?.length}
					<form
						method="POST"
						action="?/launchSeaIntel"
						use:enhance={() =>
							async ({ result, update }) => {
								await update();
								toastResult(result);
							}}
						class="mt-2 space-y-1.5"
					>
						<input type="hidden" name="q" value={selectedHexInfo.q} />
						<input type="hidden" name="r" value={selectedHexInfo.r} />
						<select
							name="sensor"
							bind:value={seaSensor}
							aria-label="Sea sensor"
							class="w-full rounded border border-line/30 bg-surface-2 px-2 py-1 text-xs"
						>
							{#each data.sea.sensors as sensor (sensor.id)}
								<option value={sensor.id} disabled={!!sensor.cooldownEndsAt}>
									{sensor.label} · ${sensor.cost.toLocaleString()} · {sensor.durationMinutes}m{sensor.cooldownEndsAt
										? " · cooling down"
										: ""}
								</option>
							{/each}
						</select>
						<p class="text-[10px] leading-tight text-fg-muted">
							EO names hulls · IR sees at night · SAR sees through cloud · sonar finds submarines · radar sweeps wide.
						</p>
						<Button type="submit" size="sm" variant="ghost" block>Collect intel</Button>
					</form>
				{/if}
			</div>
			{#if data.canCommand && data.sea.fleets?.length && assignedHexes.length}
				<form
					method="POST"
					action="?/assignFleet"
					use:enhance={() =>
						async ({ result, update }) => {
							await update();
							toastResult(result);
						}}
					class="mt-2 space-y-1 border-t border-line/20 pt-2"
				>
					<div class="font-semibold text-heading">Hold area with a fleet</div>
					<input type="hidden" name="hexes" value={JSON.stringify(assignedHexes)} />
					<select
						name="fleetId"
						required
						aria-label="Fleet to hold area"
						class="w-full rounded border border-line/30 bg-surface-2 px-2 py-1 text-xs"
					>
						<option value="">Fleet…</option>
						{#each data.sea.fleets as fleet (fleet.id)}
							<option value={fleet.id}>{fleet.name}</option>
						{/each}
					</select>
					<Button type="submit" size="sm" variant="ghost" block>Assign {assignedHexes.length} hex(es)</Button>
				</form>
			{/if}
			<a
				href="/training?view=navy&hex={selectedHexInfo.q},{selectedHexInfo.r}"
				class="mt-3 inline-block rounded-sm bg-primary/20 px-2 py-1 text-primary-fg hover:bg-primary/30"
			>
				Open in fleet console →
			</a>
		</div>
	{/if}

	<!-- Search, top right -->
	<form
		class="map-search panel absolute top-2 right-2 left-2 z-20 rounded-sm md:left-auto md:w-80"
		onsubmit={(e) => {
			e.preventDefault();
			if (results[0]) pick(results[0]);
		}}
	>
		<label class="flex items-center gap-2 px-3">
			<IconSearch class="size-4 shrink-0 text-fg-muted" />
			<input
				type="search"
				bind:value={query}
				onfocus={() => (searchFocused = true)}
				placeholder="Search regions, states…"
				aria-label="Search regions and states"
				class="w-full min-w-0 bg-transparent py-2 text-sm text-fg outline-none placeholder:text-fg-faint"
			/>
		</label>
		{#if searchFocused && results.length}
			<ul class="max-h-72 overflow-y-auto border-t border-line/15">
				{#each results as r (r.kind + r.id)}
					<li>
						<button
							type="button"
							class="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-surface-5"
							onclick={() => pick(r)}
						>
							<span class="font-mono text-[10px] uppercase text-fg-faint w-10">
								{r.kind === "state" ? "STATE" : "RGN"}
							</span>
							<span class="min-w-0 flex-1">
								<span class="block truncate text-sm text-fg">{r.name}</span>
								{#if r.kind === "region"}<span class="block truncate text-xs text-fg-muted">{r.sub}</span>{/if}
							</span>
						</button>
					</li>
				{/each}
			</ul>
		{/if}
	</form>

	<!-- Right rail: view instruments -->
	<div
		class="map-instruments panel absolute top-14 right-2 z-10 hidden w-32 flex-col gap-1 rounded-sm p-1.5 md:flex"
		role="group"
		aria-label="View instruments"
	>
		<p class="map-instrument-label px-0.5">View</p>
		<button
			type="button"
			class={buttonClass({
				variant: strategicOpen ? "soft-blue" : "ghost",
				size: "xs",
				class: "w-full justify-start gap-2 px-1.5 font-normal"
			})}
			aria-pressed={strategicOpen}
			aria-label={strategicOpen ? "Command map" : "Strategic view · the same regions as a MapLibre vector map"}
			data-testid="strategic-toggle"
			onclick={() => {
				strategicOpen = !strategicOpen;
				if (strategicOpen) closeSelections();
			}}
		>
			<IconGlobe class="size-4 shrink-0" />
			<span class="truncate">Strategic</span>
		</button>
		<button
			type="button"
			class={buttonClass({
				variant: data.history?.requested || historyOpen ? "soft-blue" : "ghost",
				size: "xs",
				class: "w-full justify-start gap-2 px-1.5 font-normal"
			})}
			aria-pressed={historyOpen || !!data.history?.requested}
			aria-label="Map history · replay a saved day"
			data-tutorial="map-history"
			onclick={() => (historyOpen = !historyOpen)}
		>
			<IconHistory class="size-4 shrink-0" />
			<span class="truncate">History</span>
		</button>
		{#if mode !== "land"}
			<button
				type="button"
				class={buttonClass({
					variant: eventsOpen ? "soft-blue" : "ghost",
					size: "xs",
					class: "w-full justify-start gap-2 px-1.5 font-normal"
				})}
				aria-pressed={eventsOpen}
				onclick={() => (eventsOpen = !eventsOpen)}
			>
				<IconFlash class="size-4 shrink-0" />
				<span class="truncate">Fleet log</span>
			</button>
		{/if}
		{#if !strategicOpen}
			<div class="my-0.5 h-px bg-line/20"></div>
			{#if pings.available}
				<button
					type="button"
					class={buttonClass({
						variant: pings.open ? "soft-blue" : "ghost",
						size: "xs",
						class: "w-full justify-start gap-2 px-1.5 font-normal"
					})}
					aria-pressed={pings.open}
					onclick={() => pings.toggle()}
				>
					<IconPing class="size-4 shrink-0" />
					<span class="truncate">Ping</span>
					{#if pings.shown.length}<span class="data ml-auto text-[10px]">{pings.shown.length}</span>{/if}
				</button>
			{/if}
			<p class="map-instrument-label px-0.5">Navigate</p>
			<button
				type="button"
				class={buttonClass({ variant: "ghost", size: "xs", class: "w-full justify-start gap-2 px-1.5 font-normal" })}
				onclick={() => zoomBy(1.6)}
			>
				<IconZoomIn class="size-4 shrink-0" />
				<span class="truncate">Zoom in</span>
			</button>
			<button
				type="button"
				class={buttonClass({ variant: "ghost", size: "xs", class: "w-full justify-start gap-2 px-1.5 font-normal" })}
				onclick={() => zoomBy(1 / 1.6)}
			>
				<IconZoomOut class="size-4 shrink-0" />
				<span class="truncate">Zoom out</span>
			</button>
			{#if data.currentUserRegionId}
				<button
					type="button"
					class={buttonClass({ variant: "ghost", size: "xs", class: "w-full justify-start gap-2 px-1.5 font-normal" })}
					onclick={() => data.currentUserRegionId && focusRegion(data.currentUserRegionId, false)}
				>
					<IconMyLocation class="size-4 shrink-0" />
					<span class="truncate">Locate</span>
				</button>
			{/if}
			<button
				type="button"
				class={buttonClass({ variant: "ghost", size: "xs", class: "w-full justify-start gap-2 px-1.5 font-normal" })}
				onclick={resetView}
			>
				<IconReset class="size-4 shrink-0" />
				<span class="truncate">Reset</span>
			</button>
		{/if}
	</div>

	{#if pings.open && !strategicOpen}
		<PingTool
			{pings}
			{now}
			onlocate={(ping) => flyTo({ x: ping.x - 20, y: ping.y - 20, w: 40, h: 40 }, 8)}
			oncentre={() =>
				pings.place((viewW / 2 - transform.x) / transform.scale, (viewH / 2 - transform.y) / transform.scale)}
		/>
	{/if}

	<!-- Phone: one compact cluster; the full set lives in the layers sheet -->
	<div class="panel absolute right-2 bottom-9 z-10 flex flex-col gap-0.5 rounded-sm p-1 md:hidden">
		<IconButton
			icon={IconLayers}
			label="Layers and view tools"
			size="sm"
			shape="square"
			onclick={() => (layersOpen = true)}
		/>
		{#if pings.available && !strategicOpen}
			<IconButton
				icon={IconPing}
				label="Mark the map for your state"
				size="sm"
				shape="square"
				aria-pressed={pings.open}
				onclick={() => pings.toggle()}
			/>
		{/if}
		<IconButton icon={IconZoomIn} label="Zoom in" size="sm" shape="square" onclick={() => zoomBy(1.6)} />
		<IconButton icon={IconZoomOut} label="Zoom out" size="sm" shape="square" onclick={() => zoomBy(1 / 1.6)} />
		{#if data.currentUserRegionId}
			<IconButton
				icon={IconMyLocation}
				label="Locate me"
				size="sm"
				shape="square"
				onclick={() => data.currentUserRegionId && focusRegion(data.currentUserRegionId, false)}
			/>
		{/if}
		<IconButton icon={IconReset} label="Reset view" size="sm" shape="square" onclick={resetView} />
	</div>

	{#if data.history?.requested}
		<div
			class="panel absolute bottom-20 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 rounded-sm px-3 py-1.5 text-xs {data
				.history.nearest
				? 'text-warning'
				: 'text-fg-body'}"
		>
			<IconHistory class="size-3.5 shrink-0" />
			<span>
				{data.history.nearest ? "Nearest saved day" : "Historic map"} ·
				<span class="font-mono">{data.history.selected?.at.slice(0, 10) ?? data.history.requested}</span>
			</span>
			<Button href="/map" size="xs" variant="ghost">Back to live</Button>
		</div>
	{/if}

	{#if historyOpen && data.history}
		<div class="panel absolute right-14 top-14 z-20 w-72 space-y-2 rounded-sm p-3">
			<div class="flex items-center justify-between">
				<h2 class="section-title text-sm">Map history</h2>
				<IconButton
					icon={IconDismiss}
					label="Close history"
					size="xs"
					shape="square"
					onclick={() => (historyOpen = false)}
				/>
			</div>
			<form method="GET" action="/map" class="flex items-end gap-2">
				<label class="min-w-0 flex-1">
					<span class="section-title text-[10px] uppercase tracking-wide">Saved day</span>
					<DatePicker
						name="history"
						value={data.history.requested || data.history.selected?.at.slice(0, 10) || ""}
						min={data.history.minDate || undefined}
						max={data.history.maxDate || undefined}
					/>
				</label>
				<Button type="submit" size="sm">Show</Button>
			</form>
			{#if data.history.nearest && data.history.requested}
				<p class="text-xs text-fg-muted">
					No snapshot for {data.history.requested} — showing {data.history.selected?.at.slice(0, 10)}.
				</p>
			{/if}
			<div class="flex gap-1 overflow-x-auto pb-1">
				{#each data.history.dates as date (date)}
					<a
						href="/map?history={date}"
						class="press-spring shrink-0 rounded-sm border px-2 py-1 text-xs {data.history.selected?.at.startsWith(date)
							? 'border-primary bg-primary/12 text-primary-fg'
							: 'border-line/20 text-fg-muted hover:border-primary/40'}"
					>
						{date}
					</a>
				{/each}
			</div>
			{#if !data.history.dates.length}
				<p class="text-xs text-fg-muted">No snapshots yet — the first is captured at midnight.</p>
			{/if}
		</div>
	{/if}

	<!-- Chart key: grouped, collapsible symbol key -->
	<div
		class="chart-key absolute bottom-9 left-1/2 z-10 hidden w-[22rem] max-w-[92vw] -translate-x-1/2 md:block lg:w-[30rem]"
		style:display={strategicOpen ? "none" : undefined}
	>
		{#if keyGroup}
			<div
				id="chart-key-body"
				class="panel animate-pop-in mb-1.5 rounded-sm p-2.5"
				role="region"
				aria-label="Chart key · {keyGroup}"
			>
				{#if keyGroup === "base"}
					<div class="chart-key-grid">
						<span class="chart-key-item">
							<span class="chart-swatch" style:background="var(--color-secondary)"></span>Political · state colour
						</span>
						<span class="chart-key-item">
							<span class="chart-swatch" style:background="var(--color-politics)"></span>Blocs · alliance colour
						</span>
						<span class="chart-key-item">
							<span class="chart-swatch" style:background="var(--color-friendly)"></span>Wars · own side
						</span>
						<span class="chart-key-item">
							<span class="chart-swatch" style:background="var(--color-error)"></span>Wars · hostile
						</span>
						<span class="chart-key-item">
							<span class="chart-swatch" style:background="var(--color-warning)"></span>Wars · at war
						</span>
						<span class="chart-key-item"><span class="chart-swatch chart-swatch-heat"></span>Heat · low → high</span>
					</div>
					<p class="chart-key-note">
						Weather: clear base · grey cloud/fog · blue rain. Terrain: green forest · grey urban · amber mountain.
					</p>
				{:else if keyGroup === "tactical"}
					<div class="chart-key-grid">
						<span class="chart-key-item"><UnitBadge affiliation="friend" size={14} />Own forces</span>
						<span class="chart-key-item"><UnitBadge affiliation="hostile" size={14} />Known hostile</span>
						<span class="chart-key-item"><UnitBadge affiliation="unknown" size={14} />Unknown / no intel</span>
						<span class="chart-key-item"><span class="chart-swatch chart-swatch-ring"></span>Battle range ring</span>
						<span class="chart-key-item"><span class="chart-swatch chart-swatch-arrow"></span>Axis of attack</span>
						<span class="chart-key-item"><span class="chart-swatch chart-swatch-recon"></span>Recon coverage</span>
						<span class="chart-key-item">
							<span class="chart-swatch chart-swatch-strike"></span>Airstrike (24 h)
						</span>
						<span class="chart-key-item">
							<span class="chart-swatch" style:background="var(--color-politics)"></span>Air sector tint
						</span>
					</div>
				{:else if keyGroup === "naval"}
					<div class="chart-key-grid">
						<span class="chart-key-item"><span class="chart-swatch chart-swatch-zone"></span>Sea zone</span>
						<span class="chart-key-item"><span class="chart-swatch chart-swatch-eez"></span>EEZ band</span>
						<span class="chart-key-item"><span class="chart-swatch chart-swatch-hex"></span>Open sea hex</span>
						<span class="chart-key-item"><span class="chart-swatch chart-swatch-port"></span>Port</span>
						<span class="chart-key-item"><span class="chart-swatch chart-swatch-mine"></span>Minefield</span>
						<span class="chart-key-item"><span class="chart-swatch chart-swatch-taskforce"></span>Task force</span>
						<span class="chart-key-item"><span class="chart-swatch chart-swatch-event"></span>Fleet event</span>
						<span class="chart-key-item"><span class="chart-swatch chart-swatch-ice"></span>Ice</span>
						<span class="chart-key-item"><span class="chart-swatch chart-swatch-storm"></span>Storm</span>
					</div>
				{:else}
					<div class="chart-key-grid">
						<span class="chart-key-item">
							<span class="chart-swatch" style:background="var(--color-politics)"></span>Sector tint
						</span>
						<span class="chart-key-item"><span class="chart-swatch chart-swatch-airbase"></span>Airbase</span>
						<span class="chart-key-item"><span class="chart-swatch chart-swatch-radar"></span>Radar</span>
						<span class="chart-key-item"
							><span class="chart-swatch chart-swatch-superiority"></span>Air superiority</span
						>
						<span class="chart-key-item"><span class="chart-swatch chart-swatch-wing"></span>Wing assigned</span>
					</div>
				{/if}
			</div>
		{/if}
		<div class="panel flex items-center gap-0.5 rounded-sm p-1">
			<span class="px-1.5 text-[9px] font-bold tracking-[0.18em] text-fg-muted uppercase">Key</span>
			{#each KEY_GROUPS as g (g.id)}
				<button
					type="button"
					class="rounded-sm px-2 py-0.5 font-mono text-[10px] tracking-wide uppercase transition-colors {keyGroup ===
					g.id
						? 'bg-primary/15 text-primary-fg'
						: 'text-fg-muted hover:bg-surface-5 hover:text-fg'}"
					aria-expanded={keyGroup === g.id}
					aria-controls="chart-key-body"
					onclick={() => toggleKey(g.id)}
				>
					{g.label}
				</button>
			{/each}
			<span class="ml-auto px-1.5 text-[9px] tracking-[0.14em] text-fg-faint uppercase">{mode}</span>
		</div>
	</div>

	<!-- Chart title block -->
	{#if isDesktop && !strategicOpen}
		<div class="chart-titleblock pointer-events-none absolute bottom-9 left-2 z-10 rounded-sm">
			<p class="chart-titleblock-title">Situation Map</p>
			<p class="chart-titleblock-sub">Sheet 1 · {mode} series</p>
			<dl class="chart-titleblock-rows">
				<div>
					<dt>DTG</dt>
					<dd>{dtg}</dd>
				</div>
				<div>
					<dt>Scale</dt>
					<dd>{formatScale(scaleDenominator)}</dd>
				</div>
				<div>
					<dt>Proj</dt>
					<dd>Eq rect · WGS 84</dd>
				</div>
				<div>
					<dt>Graticule</dt>
					<dd>50 map units</dd>
				</div>
				<div>
					<dt>Source</dt>
					<dd>{data.history?.requested ? "Archive snapshot" : "Ops feed · live"}</dd>
				</div>
			</dl>
		</div>
	{/if}

	<!-- Compass rose -->
	{#if isDesktop && !strategicOpen}
		<div class="pointer-events-none absolute right-1.5 bottom-9 z-10" aria-hidden="true">
			<svg viewBox="-50 -50 100 100" class="size-14">
				<circle r="46" class="chart-compass-ring" />
				<circle r="38" class="chart-compass-ring-inner" />
				{#each Array.from({ length: 72 }, (_, i) => i * 5) as deg}
					<line
						x1="0"
						y1="-46"
						x2="0"
						y2={deg % 45 === 0 ? -38 : deg % 15 === 0 ? -41 : -43}
						transform="rotate({deg})"
						class="chart-compass-tick"
					/>
				{/each}
				<path d="M0 -24 L6 6 L0 1 L-6 6 Z" class="chart-compass-needle" />
				<circle r="2.5" class="chart-compass-hub" />
				<text x="0" y="-27" text-anchor="middle" class="chart-compass-label chart-compass-north">N</text>
				<text x="31" y="3" text-anchor="middle" class="chart-compass-label">E</text>
				<text x="0" y="34" text-anchor="middle" class="chart-compass-label">S</text>
				<text x="-31" y="3" text-anchor="middle" class="chart-compass-label">W</text>
			</svg>
		</div>
	{/if}

	<!-- Status bar: plotting readout -->
	<div
		class="map-status absolute inset-x-0 bottom-0 z-10 flex h-7 items-center gap-2 border-t border-line/15 bg-surface-2/90 px-3 font-mono text-[11px] text-fg-soft"
		style:display={strategicOpen ? "none" : undefined}
	>
		<span class="shrink-0 font-semibold tracking-[0.16em] text-fg uppercase" aria-hidden="true">Situation map</span>
		<span class="map-status-rule" aria-hidden="true"></span>
		<span class="shrink-0 text-fg-muted uppercase max-sm:hidden">
			Mode <span class="text-fg-soft">{mode}</span>
		</span>
		<span class="map-status-rule max-sm:hidden" aria-hidden="true"></span>
		<span class="min-w-0 truncate">
			<span class="text-fg-faint">LAT/LON</span>
			{statusCoords ? formatLatLon(statusCoords.lat, statusCoords.lon) : "—"}
		</span>
		<span class="hidden shrink-0 text-fg-muted sm:inline">
			GRID <span class="text-fg-soft">{cursor ? `${Math.round(cursor.x)}/${Math.round(cursor.y)}` : "—"}</span>
		</span>
		{#if hoverSector}
			{const sector = $derived(airspaces.find((x) => x.id === hoverSector))}
			{#if sector}
				<span class="hidden min-w-0 truncate sm:inline" style:color={sector.hue}>
					{sector.id} · {sector.regions.length} regions · {sector.airControl}% air · {sector.air} own / {sector.enemyAir}
					enemy sorties · {sector.ships} ships
				</span>
			{/if}
		{/if}
		{#if hoverHexKey}
			<span class="min-w-0 truncate text-fg-faint">
				HEX {hoverHexKey}
				· {eezByHex.has(hoverHexKey) ? "EEZ" : "open sea"}
				· {seaZoneName(seaZoneOf(parseHexKey(hoverHexKey)))}
				· {SEA_CONDITION_LABEL[seaHexes.find((h) => h.key === hoverHexKey)?.condition ?? "calm"].toLowerCase()}
				{selectedHexKeys.has(hoverHexKey) ? " · in order" : ""}
			</span>
		{/if}
		<span class="ml-auto flex shrink-0 items-center gap-1.5" title="Scale bar">
			<span class="inline-block h-1.5 border-x border-b border-fg-soft" style:width="{scaleBar.px}px"></span>
			{scaleBar.km >= 1 ? `${scaleBar.km.toLocaleString()} km` : "<1 km"}
		</span>
		<span class="shrink-0 text-fg-muted max-sm:hidden">{formatScale(scaleDenominator)}</span>
		<span class="shrink-0" title="Zoom">Z {transform.scale.toFixed(1)}×</span>
	</div>

	<!-- Desktop side panel -->
	{#if isDesktop && sel && selectedId != null}
		<aside
			bind:this={panelEl}
			class="panel absolute right-14 top-14 bottom-9 z-10 w-80 overflow-y-auto rounded-sm p-4 animate-pop-in"
		>
			{@render regionPanel()}
		</aside>
	{:else if isDesktop && selSector}
		<aside
			class="panel absolute right-14 top-14 bottom-9 z-10 w-80 overflow-y-auto rounded-sm p-4 animate-pop-in"
			aria-label="Air sector {selSector.id}"
		>
			{@render sectorPanel(selSector)}
		</aside>
	{/if}
</div>

{#if !isDesktop}
	<BottomSheet bind:open={sheetOpen} ariaLabel="Region details">
		<div bind:this={panelEl}>
			{#if sel && selectedId != null}{@render regionPanel()}
			{:else if selSector}{@render sectorPanel(selSector)}{/if}
		</div>
	</BottomSheet>

	<!-- Phone: every layer and view control in one sheet, opened from the map cluster -->
	<BottomSheet bind:open={layersOpen} title="Chart instruments">
		<div class="space-y-5 pb-2">
			<section>
				<h3 class="section-title mb-2">Mode</h3>
				<div class="grid grid-cols-3 gap-1.5">
					{#each MODES as m (m.value)}
						<button
							type="button"
							class="flex flex-col items-center gap-1 rounded-sm border px-2 py-2.5 text-xs font-medium transition-colors {mode ===
							m.value
								? 'border-primary bg-primary/12 text-primary-fg'
								: 'border-line/20 text-fg-muted hover:border-primary/40'}"
							aria-pressed={mode === m.value}
							onclick={() => setMode(m.value)}
						>
							<m.icon class="size-4" />
							{m.label}
						</button>
					{/each}
				</div>
			</section>

			<section>
				<h3 class="section-title mb-2">Base layer</h3>
				<div class="flex flex-wrap gap-1.5">
					{#each BASE_LAYERS as l (l.value)}
						<button
							type="button"
							class="rounded-full border px-3 py-1.5 text-xs transition-colors {base === l.value
								? 'border-primary bg-primary/12 text-primary-fg'
								: 'border-line/20 text-fg-muted hover:border-primary/40'}"
							aria-pressed={base === l.value}
							onclick={() => (base = l.value)}
						>
							{l.label}
						</button>
					{/each}
				</div>
			</section>

			<section>
				<h3 class="section-title mb-2">Heatmaps</h3>
				<div class="flex flex-wrap gap-1.5">
					{#each HEAT_LAYERS as h (h.value)}
						<button
							type="button"
							class="rounded-full border px-3 py-1.5 text-xs transition-colors {base === h.value
								? 'border-primary bg-primary/12 text-primary-fg'
								: 'border-line/20 text-fg-muted hover:border-primary/40'}"
							aria-pressed={base === h.value}
							onclick={() => (base = h.value)}
						>
							{h.label}
						</button>
					{/each}
				</div>
			</section>

			<section>
				<h3 class="section-title mb-2">Overlays</h3>
				<div class="flex flex-wrap gap-1.5">
					{#each OVERLAYS as o (o.key)}
						<button
							type="button"
							class="rounded-full border px-3 py-1.5 text-xs transition-colors {overlays[o.key]
								? 'border-primary bg-primary/12 text-primary-fg'
								: 'border-line/20 text-fg-muted hover:border-primary/40'}"
							aria-pressed={overlays[o.key]}
							onclick={() => (overlays[o.key] = !overlays[o.key])}
						>
							{o.label}
						</button>
					{/each}
				</div>
			</section>

			<section>
				<h3 class="section-title mb-2">View</h3>
				<div class="divide-y divide-line/10 overflow-hidden rounded-sm border border-line/15">
					<button
						type="button"
						class="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm text-fg-soft"
						aria-pressed={strategicOpen}
						onclick={() => {
							strategicOpen = !strategicOpen;
							if (strategicOpen) closeSelections();
						}}
					>
						Strategic view
						<span class="text-xs text-fg-muted">{strategicOpen ? "On" : "Off"}</span>
					</button>
					<button
						type="button"
						class="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm text-fg-soft"
						onclick={() => {
							layersOpen = false;
							historyOpen = !historyOpen;
						}}
					>
						Map history
						<span class="text-xs text-fg-muted">{data.history?.requested ? "Replaying" : "Live"}</span>
					</button>
					{#if mode !== "land"}
						<button
							type="button"
							class="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm text-fg-soft"
							aria-pressed={eventsOpen}
							onclick={() => (eventsOpen = !eventsOpen)}
						>
							Fleet log
							<span class="text-xs text-fg-muted">{eventsOpen ? "Open" : "Closed"}</span>
						</button>
					{/if}
				</div>
			</section>
		</div>
	</BottomSheet>
{/if}

{#snippet sectorPanel(s: (typeof airspaces)[number])}
	{const tone = $derived({ contested: "amber", ours: "blue", hostile: "red", neutral: "neutral" } as const)}
	{const label = $derived({
		contested: "Contested",
		ours: "Our airspace",
		hostile: "Hostile airspace",
		neutral: "Neutral"
	})}
	{const sectorWings = $derived(wingsBySector.get(s.id) ?? [])}
	<div class="flex items-start gap-3">
		<span
			class="grid size-10 shrink-0 place-items-center rounded-sm border font-mono text-sm font-semibold"
			style:border-color={s.hue}
			style:color={s.hue}
			style:background="color-mix(in oklab, {s.hue} 14%, transparent)"
		>
			{s.id.replace("LR-", "")}
		</span>
		<div class="min-w-0 flex-1">
			<p class="section-title">Air sector</p>
			<h2 class="truncate text-lg font-bold text-fg">{s.id}</h2>
		</div>
		{#if isDesktop}
			<IconButton icon={IconDismiss} label="Close" size="xs" shape="square" onclick={() => (selectedSectorId = null)} />
		{/if}
	</div>
	<div class="mt-2"><Badge tone={tone[s.control]} size="xs">{label[s.control]}</Badge></div>

	<dl class="mt-3 grid grid-cols-3 gap-px overflow-hidden rounded-sm border border-line/15 bg-line/15 text-center">
		{#each [{ k: "Regions", v: s.regions.length }, { k: "EEZ cells", v: s.eezHexes.length }, { k: "Open sea", v: s.openHexes.length }, { k: "Own air", v: s.air }, { k: "Enemy air", v: s.enemyAir }, { k: "Ships", v: s.ships }] as st (st.k)}
			<div class="bg-surface-1 px-2 py-2">
				<dd class="data text-base text-fg">{st.v}</dd>
				<dt class="text-[10px] tracking-wide text-fg-muted uppercase">{st.k}</dt>
			</div>
		{/each}
	</dl>

	<div class="mt-3">
		<div class="flex items-center justify-between">
			<span class="section-title">Air superiority</span>
			<span class="data text-xs text-fg">{s.airControl}%</span>
		</div>
		<div class="mt-1 flex h-2 overflow-hidden rounded-full bg-surface-6">
			<div class="h-full bg-success" style:width="{s.airControl}%"></div>
			<div class="h-full bg-error" style:width="{100 - s.airControl}%"></div>
		</div>
		<div class="mt-1 flex justify-between text-[10px] text-fg-muted">
			<span>Own strength {s.ownAirStrength}</span>
			<span>Known enemy {s.enemyAirStrength}</span>
		</div>
		<p class="mt-1 text-[10px] leading-tight text-fg-muted">
			Own share of air strength in the sector: attack × health × fuel, only for aircraft that can reach it from their
			airbase.
		</p>
	</div>

	<div class="mt-3 grid grid-cols-2 gap-2 text-xs">
		<div class="rounded-sm border border-line/15 p-1.5">
			<div class="text-[10px] uppercase tracking-wide text-fg-muted">Weather</div>
			<div class="text-fg-soft">{WEATHER_LABEL[s.weather as keyof typeof WEATHER_LABEL] ?? s.weather}</div>
		</div>
		<div class="rounded-sm border border-line/15 p-1.5">
			<div class="text-[10px] uppercase tracking-wide text-fg-muted">Night</div>
			<div class="text-fg-soft">{Math.round(s.nightShare * 100)}% of regions</div>
		</div>
	</div>

	{#if s.states.length}
		<h3 class="section-title mt-4 mb-1.5">Who holds the ground</h3>
		<ul class="space-y-1.5">
			{#each s.states.slice(0, 5) as st (st.stateId)}
				<li class="text-xs">
					<div class="flex items-center justify-between gap-2">
						<span class="flex min-w-0 items-center gap-1.5 text-fg-soft">
							<span
								class="size-2 shrink-0 rounded-full"
								style:background={data.stateColorMap[st.stateId] ?? "var(--color-fg-muted)"}
							></span>
							<span class="truncate">{st.name}</span>
						</span>
						<span class="data text-fg-muted">{st.count}</span>
					</div>
					<div class="mt-0.5 h-1 rounded-full bg-surface-6">
						<div
							class="h-full rounded-full"
							style:width="{Math.round((st.count / s.regions.length) * 100)}%"
							style:background={data.stateColorMap[st.stateId] ?? "var(--color-fg-muted)"}
						></div>
					</div>
				</li>
			{/each}
		</ul>
	{/if}

	{#if s.regions.length}
		<h3 class="section-title mt-4 mb-1.5">Regions in sector</h3>
		<ul class="max-h-64 divide-y divide-line/10 overflow-y-auto rounded-sm border border-line/15">
			{#each s.regions
				.map((id) => ({ id, name: getRegionName(id), stateId: data.regionMap[id]?.stateId ?? null }))
				.sort((a, b) => a.name.localeCompare(b.name)) as r (r.id)}
				<li>
					<button
						type="button"
						class="flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs text-fg-soft hover:bg-surface-5 hover:text-fg"
						onclick={() => focusRegion(r.id)}
					>
						<span
							class="size-1.5 shrink-0 rounded-full"
							style:background={r.stateId
								? (data.stateColorMap[r.stateId] ?? "var(--color-fg-faint)")
								: "var(--color-fg-faint)"}
						></span>
						<span class="min-w-0 flex-1 truncate">{r.name}</span>
						{#if coastalIds.has(r.id)}<span class="text-[10px] text-friendly-fg">coast</span>{/if}
					</button>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="mt-4 text-xs text-fg-muted">Open sea only: no land in this sector.</p>
	{/if}

	<div class="mt-4 border-t border-line/15 pt-3">
		<div class="flex items-center justify-between">
			<span class="section-title">Air wings here</span>
			<span class="data text-xs text-fg-muted">{sectorWings.length}</span>
		</div>
		{#if sectorWings.length}
			<ul class="mt-1 space-y-1">
				{#each sectorWings as w (w.id)}
					<li class="flex items-center justify-between gap-2 text-xs">
						<span class="min-w-0 flex-1 truncate text-fg-soft">{w.name}</span>
						<form method="POST" action="?/assignAirSector" use:enhance={enhanceAction}>
							<input type="hidden" name="wingId" value={w.id} />
							<input type="hidden" name="sectorId" value="" />
							<button
								type="submit"
								class="rounded-sm px-1 text-[10px] text-fg-muted hover:bg-error/10 hover:text-error"
								title="Release {w.name} from {s.id}"
							>
								Release
							</button>
						</form>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="mt-1 text-[11px] text-fg-muted">No wing stationed in this sector.</p>
		{/if}
		{#if data.canCommand && airWings.length}
			<div
				class="mt-2 flex rounded-sm border border-line/20 p-0.5 text-[11px]"
				role="group"
				aria-label="Assignment target"
			>
				<button
					type="button"
					class="flex-1 rounded-sm px-1.5 py-0.5 {airAssignMode === 'sector'
						? 'bg-primary/18 text-primary-fg'
						: 'text-fg-muted hover:text-fg'}"
					aria-pressed={airAssignMode === "sector"}
					onclick={() => (airAssignMode = "sector")}
				>
					This sector
				</button>
				<button
					type="button"
					class="flex-1 rounded-sm px-1.5 py-0.5 {airAssignMode === 'division'
						? 'bg-primary/18 text-primary-fg'
						: 'text-fg-muted hover:text-fg'}"
					aria-pressed={airAssignMode === "division"}
					onclick={() => (airAssignMode = "division")}
				>
					Division
				</button>
			</div>
			{#if airAssignMode === "sector"}
				<form method="POST" action="?/assignAirSector" use:enhance={enhanceAction} class="mt-1 space-y-1">
					<input type="hidden" name="sectorId" value={s.id} />
					<select
						name="wingId"
						required
						bind:value={airAssignWingId}
						aria-label="Wing to assign to sector"
						class="w-full rounded border border-line/30 bg-surface-2 px-2 py-1 text-xs"
					>
						<option value="">Wing…</option>
						{#each airWings as w (w.id)}
							<option value={w.id}>{w.name}{w.airSectorId ? ` · ${w.airSectorId}` : ""}</option>
						{/each}
					</select>
					<Button type="submit" size="xs" variant="ghost" block>Assign wing to {s.id}</Button>
				</form>
			{:else if airDivisions.length}
				<form method="POST" action="?/assignAirSupport" use:enhance={enhanceAction} class="mt-1 space-y-1">
					<select
						name="wingId"
						required
						bind:value={airAssignWingId}
						aria-label="Wing to assign"
						class="w-full rounded border border-line/30 bg-surface-2 px-2 py-1 text-xs"
					>
						<option value="">Wing…</option>
						{#each airWings as w (w.id)}
							<option value={w.id}>{w.name}{w.airSectorId ? ` · ${w.airSectorId}` : ""}</option>
						{/each}
					</select>
					<select
						name="divisionId"
						required
						bind:value={airAssignDivisionId}
						aria-label="Division to assign wing to"
						class="w-full rounded border border-line/30 bg-surface-2 px-2 py-1 text-xs"
					>
						<option value="">Division…</option>
						{#each airDivisions as dv (dv.id)}
							<option value={dv.id}>{dv.name}</option>
						{/each}
					</select>
					<Button type="submit" size="xs" variant="ghost" block>Assign wing to division</Button>
				</form>
			{:else}
				<p class="mt-1 text-[11px] text-fg-muted">No division formed yet.</p>
			{/if}
		{/if}
	</div>
{/snippet}

{#snippet regionPanel()}
	{#if sel && selectedId != null}
		<article class="contact-card">
			<header class="contact-head">
				<div class="flex items-start gap-3">
					<Logo
						src={regionCoatUrl(selectedId, 96)}
						alt={getRegionName(selectedId)}
						class="contact-coat size-14 shrink-0 rounded-sm object-cover"
					/>
					<div class="min-w-0 flex-1">
						<p class="contact-kicker">Region contact · plate {String(selectedId).padStart(3, "0")}</p>
						<h2 class="truncate text-lg font-bold text-fg">{getRegionName(selectedId)}</h2>
						{#if selState}
							<a
								href="/state/{selState.id}"
								class="mt-0.5 flex items-center gap-1.5 text-sm text-fg-soft hover:text-primary-fg"
							>
								<span class="size-2.5 shrink-0" style:background={data.stateColorMap[selState.id]}></span>
								<span class="truncate">{selState.name}</span>
								{#if selOwn}
									<Badge tone="blue" size="xs">own side</Badge>
								{:else if sel.stateId && enemyStates.has(sel.stateId)}
									<Badge tone="red" size="xs">hostile</Badge>
								{/if}
							</a>
						{:else}
							<p class="text-sm text-fg-muted italic">Unclaimed</p>
						{/if}
					</div>
					{#if isDesktop}
						<IconButton icon={IconDismiss} label="Close" size="xs" shape="square" onclick={closeRegion} />
					{/if}
				</div>
				<div class="mt-2 flex items-end justify-between gap-2">
					<span class="contact-stamp animate-stamp {selStamp.tone}" style="--stamp-tilt: -2.5deg">
						{selStamp.label}
					</span>
					<span class="data text-[9px] tracking-[0.14em] text-fg-faint uppercase">Sheet 1 · {selectedId}</span>
				</div>
			</header>

			{#if selConditions}
				<dl class="contact-ruled">
					<div>
						<dt>Terrain</dt>
						<dd>{titleCase(sel.terrain)}</dd>
					</div>
					<div>
						<dt>Cover</dt>
						<dd>{COVER_LABEL[selConditions.cover]}</dd>
					</div>
					<div>
						<dt>Weather</dt>
						<dd>{WEATHER_LABEL[selConditions.weather]}</dd>
					</div>
					<div>
						<dt>Sky</dt>
						<dd>
							{selConditions.night ? "Night" : "Day"}
							<span class="text-fg-faint">· {skyState(selConditions.weather, selConditions.night)}</span>
						</dd>
					</div>
					<div>
						<dt>Fix</dt>
						<dd>{formatLatLon(sel.latitude, sel.longitude, 1)}</dd>
					</div>
				</dl>
			{/if}

			<div class="contact-tabs" role="tablist" aria-label="Region record">
				{#each REGION_TABS as t, i (t.id)}
					<button
						type="button"
						role="tab"
						id="region-tab-{t.id}"
						aria-selected={regionTab === t.id}
						aria-controls="region-tabpanel"
						tabindex={regionTab === t.id ? 0 : -1}
						class="contact-tab"
						onclick={() => (regionTab = t.id)}
						onkeydown={(e) => onRegionTabKey(e, i)}
					>
						{t.label}
					</button>
				{/each}
			</div>

			<div id="region-tabpanel" role="tabpanel" aria-labelledby="region-tab-{regionTab}" class="contact-body">
				{#if regionTab === "situation"}
					{#if selBattle}
						<a
							href="/battle/{selBattle.id}"
							class="flex items-center gap-2 rounded-sm border border-error/30 bg-error/10 px-3 py-2 text-sm hover:border-error/60"
						>
							<span class="size-2 motion-safe:animate-pulse rounded-full bg-error"></span>
							<span class="min-w-0 flex-1 truncate text-hostile-fg">
								Battle · {stateById.get(selBattle.attackerStateId)?.name} → {stateById.get(selBattle.defenderStateId)
									?.name}
							</span>
							<IconChevronRight class="size-4 text-fg-muted" />
						</a>
					{/if}

					<section class="mt-3">
						<h3 class="contact-section-title">Plot</h3>
						<dl class="grid grid-cols-3 gap-px overflow-hidden rounded-sm border border-line/15 bg-line/15 text-center">
							{#each [["FORT", sel.fortifications], ["INFRA", sel.infrastructure], ["PWR", sel.economy], ["EDU", sel.education], ["MED", sel.hospitals], ["RADAR", sel.radar], ["AIRBASE", sel.airbase]] as [label, v] (label)}
								<div class="bg-surface-1 px-1 py-1.5">
									<dt class="text-[9px] tracking-wide text-fg-muted uppercase">{label}</dt>
									<dd class="data text-sm text-fg">{v ?? "?"}</dd>
								</div>
							{/each}
						</dl>
						{#if isHeat}
							<p class="mt-1.5 text-xs text-fg-muted">
								{HEAT_LAYERS.find((h) => h.value === base)?.label}:
								<span class="data text-fg">{heatValue(sel).toLocaleString()}</span>
							</p>
						{:else if base === "weather" && selConditions}
							<p class="mt-1.5 text-xs text-fg-muted">{WEATHER_LABEL[selConditions.weather]} for up to 3 h.</p>
						{:else if base === "terrain" && selConditions}
							<p class="mt-1.5 text-xs text-fg-muted">
								{titleCase(sel.terrain)} · {COVER_LABEL[selConditions.cover]} cover.
							</p>
						{/if}
					</section>

					{#if coastalImagery}
						<section class="contact-block">
							<button
								type="button"
								class="text-xs font-semibold text-primary-fg hover:underline"
								onclick={() => (showCoastImage = !showCoastImage)}
							>
								{showCoastImage ? "Hide coastal imagery" : "View coastal imagery"} →
							</button>
							{#if showCoastImage}
								<div class="mt-2 overflow-hidden rounded-sm border border-line/20">
									<SensorImage input={coastalImagery.input} scene={coastalImagery.scene} variant="mini" />
								</div>
							{/if}
						</section>
					{/if}
				{:else if regionTab === "forces"}
					<section class="space-y-2">
						<h3 class="contact-section-title">Own forces</h3>
						{#if selFriendly}
							<div class="flex flex-wrap gap-2">
								{#each Object.entries(selFriendly.byType) as [t, n] (t)}
									<span class="inline-flex items-center gap-1 text-xs text-fg-soft" title={LABEL[t]}>
										<UnitBadge affiliation="friend" unitType={t} count={n} size={18} />
									</span>
								{/each}
							</div>
						{:else if selOwn}
							<p class="text-xs text-fg-muted">No own units stationed.</p>
						{/if}
					</section>

					<section class="contact-block space-y-2">
						<h3 class="contact-section-title">Hostile picture</h3>
						{#if !selOwn || selBattle}
							{#if selPicture}
								<div class="flex flex-wrap gap-2">
									{#each UNIT_CATEGORIES as c}
										{const cat = $derived(selPicture.categories[c])}
										{#if !cat?.coverage}
											<UnitBadge affiliation="unknown" size={18} title="{LABEL[c]}: not observed" />
										{:else if cat.count}
											<UnitBadge
												affiliation="hostile"
												unitType={c}
												count={cat.count}
												estimated={cat.estimated}
												size={18}
												title={LABEL[c]}
											/>
										{/if}
									{/each}
									{#if !selPicture.knownUnits}<span class="text-xs text-fg-muted">No hostile units seen.</span>{/if}
								</div>
								{#if selPicture.firing}
									<p class="text-xs text-hostile-fg">
										{selPicture.firing} firing position{selPicture.firing === 1 ? "" : "s"} (thermal)
									</p>
								{/if}
							{:else if sel.stateId && !selOwn}
								<p class="flex items-center gap-2 text-xs text-fg-muted">
									<UnitBadge affiliation="unknown" size={18} /> Hostile forces unknown: no fresh intel.
								</p>
							{/if}
						{:else}
							<p class="text-xs text-fg-muted">Own region: no hostile picture.</p>
						{/if}
					</section>

					{#if coastalIds.has(selectedId) && data.canCommand}
						<section class="contact-block">
							<h3 class="contact-section-title">Beach operations</h3>
							<p class="text-[10px] leading-tight text-fg-muted">
								Landings need sea dominance; paradrops need air dominance. Beach AA and fortifications raise the failure
								risk.
							</p>
							<form
								method="POST"
								action="?/navalLanding"
								use:enhance={() =>
									async ({ result, update }) => {
										await update();
										toastResult(result);
									}}
								class="mt-2 space-y-1"
							>
								<input type="hidden" name="regionId" value={selectedId} />
								<div class="max-h-16 overflow-y-auto rounded border border-line/20 p-1">
									{#each data.sea.ships.filter((s) => sideStates.has(s.stateId)) as ship (ship.id)}
										<label class="flex items-center gap-1 text-[11px]">
											<input type="checkbox" name="shipIds" value={ship.id} />
											{SHIP_CLASSES[ship.shipClass]?.short ?? ship.shipClass}
										</label>
									{:else}
										<p class="px-1 text-[10px] text-fg-muted">No ships ready for a landing.</p>
									{/each}
								</div>
								<Button
									type="submit"
									size="xs"
									variant="ghost"
									block
									disabled={!data.sea.ships.some((s) => sideStates.has(s.stateId))}
								>
									Naval landing
								</Button>
							</form>
							<form
								method="POST"
								action="?/paradrop"
								use:enhance={() =>
									async ({ result, update }) => {
										await update();
										toastResult(result);
									}}
								class="mt-1.5 space-y-1"
							>
								<input type="hidden" name="regionId" value={selectedId} />
								<div class="max-h-16 overflow-y-auto rounded border border-line/20 p-1">
									{#each data.sea.paratroopers as unit (unit.id)}
										<label class="flex items-center gap-1 text-[11px]">
											<input type="checkbox" name="unitIds" value={unit.id} />
											{unit.name}
										</label>
									{:else}
										<p class="px-1 text-[10px] text-fg-muted">No ready paratroopers.</p>
									{/each}
								</div>
								<p class="text-[10px] text-fg-muted">
									{data.sea.transportsReady > 0
										? `${data.sea.transportsReady} transport aircraft ready.`
										: "Needs a ready transport aircraft."}
								</p>
								<Button
									type="submit"
									size="xs"
									variant="ghost"
									block
									disabled={!data.sea.paratroopers.length || data.sea.transportsReady === 0}
								>
									Paradrop
								</Button>
							</form>
						</section>
					{/if}
				{:else}
					<section class="space-y-2">
						<h3 class="contact-section-title">Intel</h3>
						{#if selPicture}
							<div class="flex flex-wrap items-center gap-2 text-xs">
								<Badge tone={levelTone[selPicture.level as keyof typeof levelTone] ?? "neutral"} size="xs">
									Intel {selPicture.level} · {Math.round(selPicture.confidence * 100)}%
								</Badge>
								{#if selPicture.observedAt}
									<span class="font-mono text-fg-muted">
										{ageLabel(selPicture.observedAt, now) === "now"
											? "just now"
											: `${ageLabel(selPicture.observedAt, now)} ago`}
									</span>
								{/if}
							</div>
						{:else}
							<p class="text-xs text-fg-muted">No intel picture for this region.</p>
						{/if}
					</section>

					{#if selCanRecon && sa}
						<section class="contact-block space-y-2">
							<h3 class="contact-section-title">Launch recon</h3>
							<form
								method="POST"
								action="?/launchRecon"
								class="flex gap-2"
								use:enhance={() => {
									launching = true;
									return async ({ result }) => {
										launching = false;
										toastResult(result);
										if (result.type === "success") {
											await invalidateAll();
											await tick();
											celebrate(panelEl);
										}
									};
								}}
							>
								<input type="hidden" name="regionId" value={selectedId} />
								<select
									name="sensor"
									bind:value={sensor}
									aria-label="Recon sensor"
									class="field-control min-w-0 flex-1 rounded-sm px-2 py-1.5 text-xs"
								>
									{#each sa.sensors as s (s.id)}
										<option value={s.id} disabled={!!s.blockedReason}>
											{s.short} · ${s.cost.toLocaleString()} · {s.durationMinutes}m{s.blockedReason
												? ` · ${s.blockedReason}`
												: ""}
										</option>
									{/each}
								</select>
								<Button
									type="submit"
									size="sm"
									icon={IconRadar}
									loading={launching}
									disabled={!!chosenCooldown || !!chosenBlocked}
								>
									{chosenCooldown ?? "Launch"}
								</Button>
							</form>
							{#if chosenBlocked}
								<p class="field-hint text-hostile-fg">{chosenBlocked}</p>
							{:else if chosen}
								<p class="field-hint">{chosen.label}</p>
							{/if}
							<p class="text-[10px] text-fg-muted">
								Satellites reach any enemy region. Fresh UAV passes spot for artillery near the front.
							</p>
							{#each selInFlight as m, i (i)}
								<p class="font-mono text-xs text-primary-fg">
									{sa.sensors.find((s) => s.id === m.sensor)?.short ?? m.sensor} en route · {countdown(
										m.completesAt,
										now
									) ?? "landing"}
								</p>
							{/each}
						</section>
					{/if}
				{/if}
			</div>

			<footer class="contact-foot">
				<Button href="/region/{selectedId}" size="sm" variant="secondary" grow>Region page</Button>
			</footer>
		</article>
	{/if}
{/snippet}

<Tutorial id="map" title="Map guide" steps={mapSteps} />

<style>
	:global(#panzoom-element) {
		display: block;
		width: 100%;
		height: 100%;
	}
	.map-viewport {
		background: var(--color-surface-0);
	}
	:global(#panzoom-element path) {
		stroke-width: 0.3;
		transition: filter 0.15s ease;
	}
	:global(#panzoom-element path.region-inert) {
		pointer-events: none;
	}
	:global(#panzoom-element path:hover) {
		filter: brightness(1.3);
		cursor: pointer;
	}
	/* Naval mode: inland regions still cover the EEZ shapes beneath them (so
	   a click there never reaches the sea) but do not react themselves. */
	:global(#panzoom-element path.region-inland:hover) {
		filter: none;
		cursor: default;
	}
	:global(#panzoom-element path.region-highlight) {
		animation: region-pulse 900ms ease-in-out 3;
	}
	/* Selection ring: one path over every region, so shared borders do not
	   clip it. `non-scaling-stroke` keeps it 0.75 px wide at any zoom. */
	:global(#panzoom-element .region-outline) {
		stroke-width: 0.75px;
		stroke-linejoin: round;
		stroke-linecap: round;
		pointer-events: none;
	}
	@keyframes region-pulse {
		50% {
			filter: brightness(1.7);
		}
	}
	.graticule line {
		stroke: var(--color-base-content);
		stroke-opacity: 0.05;
		stroke-width: calc(var(--k, 1) * 1px);
	}
	/* Recent fleet events pulse once per cycle; the ring fades as it widens. */
	.event-pulse {
		animation: event-pulse 2.4s ease-out infinite;
	}
	@keyframes event-pulse {
		0% {
			stroke-opacity: 0.9;
			stroke-width: 0.8px;
		}
		70%,
		100% {
			stroke-opacity: 0;
			stroke-width: 3.6px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.event-pulse {
			animation: none;
			stroke-opacity: 0.5;
		}
		:global(#panzoom-element path.region-highlight) {
			animation: none;
		}
	}

	/* ── Chart frame and instrument furniture ─────────────────────── */
	/* Plain component styles: scoped by Svelte, kept free of utility conflicts. */
	.chart-neatline {
		border: 1px solid color-mix(in oklab, var(--color-line) 34%, transparent);
	}
	.chart-neatline::before {
		content: "";
		position: absolute;
		inset: 3px;
		border: 1px solid color-mix(in oklab, var(--color-line) 15%, transparent);
	}
	.chart-neatline::after {
		content: "";
		position: absolute;
		inset: -1px;
		opacity: 0.55;
		background:
			linear-gradient(var(--color-line), var(--color-line)) left top / 14px 1px no-repeat,
			linear-gradient(var(--color-line), var(--color-line)) left top / 1px 14px no-repeat,
			linear-gradient(var(--color-line), var(--color-line)) right top / 14px 1px no-repeat,
			linear-gradient(var(--color-line), var(--color-line)) right top / 1px 14px no-repeat,
			linear-gradient(var(--color-line), var(--color-line)) left bottom / 14px 1px no-repeat,
			linear-gradient(var(--color-line), var(--color-line)) left bottom / 1px 14px no-repeat,
			linear-gradient(var(--color-line), var(--color-line)) right bottom / 14px 1px no-repeat,
			linear-gradient(var(--color-line), var(--color-line)) right bottom / 1px 14px no-repeat;
		pointer-events: none;
	}

	.chart-edge {
		position: absolute;
		padding: 0 3px;
		border: 1px solid color-mix(in oklab, var(--color-line) 14%, transparent);
		border-radius: 2px;
		background: color-mix(in oklab, var(--color-surface-0) 84%, transparent);
		color: var(--color-fg-muted);
		font-family: var(--font-mono);
		font-size: 9px;
		letter-spacing: 0.08em;
		line-height: 1.35;
		white-space: nowrap;
	}
	.chart-edge-top {
		top: 10px;
		transform: translateX(-50%);
	}
	.chart-edge-right {
		right: 10px;
		transform: translateY(-50%);
	}

	.map-instrument-group {
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
	}
	.map-instrument-label {
		padding: 0.25rem 0.375rem 0.125rem;
		color: var(--color-fg-faint);
		font-family: var(--font-mono);
		font-size: 9px;
		letter-spacing: 0.16em;
		text-transform: uppercase;
	}

	.map-status-rule {
		display: inline-block;
		width: 1px;
		height: 0.75rem;
		flex: none;
		background: color-mix(in oklab, var(--color-line) 25%, transparent);
	}

	/* Chart key */
	.chart-key-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.375rem 1rem;
		color: var(--color-fg-soft);
		font-size: 11px;
	}
	.chart-key-item {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		min-width: 0;
		white-space: nowrap;
	}
	.chart-key-note {
		margin-top: 0.5rem;
		padding-top: 0.375rem;
		border-top: 1px dotted color-mix(in oklab, var(--color-line) 22%, transparent);
		color: var(--color-fg-muted);
		font-size: 10px;
		line-height: 1.4;
	}
	.chart-swatch {
		display: inline-block;
		width: 14px;
		height: 10px;
		flex: none;
		border: 1px solid color-mix(in oklab, var(--color-line) 32%, transparent);
		border-radius: 1px;
	}
	.chart-swatch-heat {
		border-color: transparent;
		background: linear-gradient(
			90deg,
			color-mix(in oklab, var(--color-primary) 18%, transparent),
			var(--color-primary)
		);
	}
	.chart-swatch-ring {
		border-color: var(--color-error);
		border-radius: 999px;
		background: none;
	}
	.chart-swatch-recon {
		border-color: color-mix(in oklab, var(--color-primary) 45%, transparent);
		border-radius: 999px;
		background: color-mix(in oklab, var(--color-primary) 22%, transparent);
	}
	.chart-swatch-arrow {
		position: relative;
		border: 0;
		background: none;
	}
	.chart-swatch-arrow::before {
		content: "";
		position: absolute;
		top: 50%;
		left: 1px;
		right: 3px;
		height: 1px;
		background: var(--color-error);
		transform: rotate(-18deg);
	}
	.chart-swatch-arrow::after {
		content: "";
		position: absolute;
		top: 50%;
		right: 1px;
		width: 4px;
		height: 4px;
		border-top: 1px solid var(--color-error);
		border-right: 1px solid var(--color-error);
		transform: translateY(-60%) rotate(45deg);
	}
	.chart-swatch-eez {
		border-color: color-mix(in oklab, var(--color-friendly) 45%, transparent);
		background: color-mix(in oklab, var(--color-friendly) 18%, transparent);
	}
	.chart-swatch-hex {
		border-color: color-mix(in oklab, var(--color-friendly) 55%, transparent);
		clip-path: polygon(25% 0, 75% 0, 100% 50%, 75% 100%, 25% 100%, 0 50%);
	}
	.chart-swatch-taskforce {
		border-color: color-mix(in oklab, var(--color-friendly) 60%, transparent);
		clip-path: polygon(0 20%, 100% 20%, 82% 100%, 18% 100%);
	}
	.chart-swatch-storm {
		border-color: color-mix(in oklab, var(--color-warning) 50%, transparent);
		background: repeating-linear-gradient(
			45deg,
			color-mix(in oklab, var(--color-warning) 55%, transparent) 0 1px,
			transparent 1px 3px
		);
	}
	.chart-swatch-airbase {
		border: 0;
		border-top: 1px solid var(--color-politics);
		border-bottom: 1px solid var(--color-politics);
		background: none;
	}
	.chart-swatch-radar {
		border-color: color-mix(in oklab, var(--color-positive) 70%, transparent);
		border-radius: 999px 999px 0 0;
	}
	.chart-swatch-superiority {
		border-color: transparent;
		background: linear-gradient(90deg, var(--color-positive) 50%, var(--color-hostile) 50%);
	}

	/* Title block */
	.chart-titleblock {
		width: 12.5rem;
		padding: 0.4rem 0.55rem;
		border: 1px solid color-mix(in oklab, var(--color-line) 32%, transparent);
		background: color-mix(in oklab, var(--color-surface-1) 88%, transparent);
		box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--color-line) 8%, transparent);
		font-family: var(--font-mono);
	}
	.chart-titleblock-title {
		color: var(--color-fg);
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.18em;
		text-transform: uppercase;
	}
	.chart-titleblock-sub {
		margin-bottom: 0.25rem;
		padding-bottom: 0.25rem;
		border-bottom: 1px solid color-mix(in oklab, var(--color-line) 28%, transparent);
		color: var(--color-fg-muted);
		font-size: 9px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
	}
	.chart-titleblock-rows > div {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.5rem;
		font-size: 9px;
		line-height: 1.5;
	}
	.chart-titleblock-rows dt {
		color: var(--color-fg-faint);
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}
	.chart-titleblock-rows dd {
		color: var(--color-fg-soft);
		text-align: right;
	}

	/* Compass rose */
	.chart-compass-ring {
		fill: color-mix(in oklab, var(--color-surface-1) 75%, transparent);
		stroke: color-mix(in oklab, var(--color-line) 40%, transparent);
		stroke-width: 0.6;
	}
	.chart-compass-ring-inner {
		fill: none;
		stroke: color-mix(in oklab, var(--color-line) 20%, transparent);
		stroke-width: 0.5;
	}
	.chart-compass-tick {
		stroke: color-mix(in oklab, var(--color-fg-muted) 55%, transparent);
		stroke-width: 0.5;
	}
	.chart-compass-needle {
		fill: var(--color-primary);
	}
	.chart-compass-hub {
		fill: var(--color-fg);
	}
	.chart-compass-label {
		fill: var(--color-fg-muted);
		font-family: var(--font-mono);
		font-size: 11px;
	}
	.chart-compass-north {
		fill: var(--color-fg);
		font-size: 13px;
		font-weight: 700;
	}

	/* Region contact card */
	.contact-card {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}
	.contact-head {
		padding-bottom: 0.5rem;
		border-bottom: 1px solid color-mix(in oklab, var(--color-line) 22%, transparent);
	}
	.contact-kicker {
		color: var(--color-fg-muted);
		font-family: var(--font-mono);
		font-size: 9px;
		letter-spacing: 0.16em;
		text-transform: uppercase;
	}
	.contact-coat {
		border: 1px solid color-mix(in oklab, var(--color-line) 25%, transparent);
		background: var(--color-surface-2);
	}
	.contact-stamp {
		display: inline-block;
		padding: 1px 6px;
		border: 1px solid;
		font-family: var(--font-mono);
		font-size: 9px;
		font-weight: 700;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		transform: rotate(var(--stamp-tilt, -2deg));
		opacity: 0.9;
	}
	.contact-ruled > div {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.25rem 0;
		border-bottom: 1px dotted color-mix(in oklab, var(--color-line) 25%, transparent);
		font-size: 11px;
	}
	.contact-ruled > div:first-child {
		border-top: 1px solid color-mix(in oklab, var(--color-line) 22%, transparent);
	}
	.contact-ruled dt {
		color: var(--color-fg-muted);
		font-family: var(--font-mono);
		font-size: 9px;
		letter-spacing: 0.14em;
		text-transform: uppercase;
	}
	.contact-ruled dd {
		color: var(--color-fg-soft);
		font-family: var(--font-mono);
		text-align: right;
	}
	.contact-tabs {
		display: flex;
		border-bottom: 1px solid color-mix(in oklab, var(--color-line) 22%, transparent);
	}
	.contact-tab {
		flex: 1;
		margin-bottom: -1px;
		padding: 0.35rem 0.25rem;
		border-bottom: 2px solid transparent;
		color: var(--color-fg-muted);
		font-family: var(--font-mono);
		font-size: 10px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}
	.contact-tab:hover {
		color: var(--color-fg);
	}
	.contact-tab[aria-selected="true"] {
		border-bottom-color: var(--color-primary);
		color: var(--color-primary-fg);
	}
	.contact-tab:focus-visible {
		outline: 2px solid var(--color-primary);
		outline-offset: -2px;
	}
	.contact-section-title {
		margin-bottom: 0.375rem;
		color: var(--color-fg-muted);
		font-family: var(--font-mono);
		font-size: 9px;
		letter-spacing: 0.16em;
		text-transform: uppercase;
	}
	.contact-block {
		margin-top: 0.75rem;
		padding-top: 0.75rem;
		border-top: 1px solid color-mix(in oklab, var(--color-line) 18%, transparent);
	}
	.contact-foot {
		padding-top: 0.5rem;
		border-top: 1px solid color-mix(in oklab, var(--color-line) 18%, transparent);
	}
	.chart-swatch-zone {
		border-style: dashed;
		border-color: color-mix(in oklab, var(--color-friendly) 60%, transparent);
	}
	.chart-swatch-port {
		border-color: var(--color-friendly);
		border-radius: 999px;
	}
	.chart-swatch-mine {
		border-color: var(--color-error);
		border-radius: 999px;
		background: var(--color-surface-1);
	}
	.chart-swatch-event {
		border: 0;
		border-radius: 999px;
		background: var(--color-error);
	}
	.chart-swatch-ice {
		border-color: color-mix(in oklab, var(--color-primary) 30%, transparent);
		background: color-mix(in oklab, var(--color-primary) 15%, transparent);
	}
	.chart-swatch-strike {
		border-color: var(--color-warning);
		background: color-mix(in oklab, var(--color-warning) 30%, transparent);
		transform: rotate(45deg) scale(0.8);
	}
	.chart-swatch-wing {
		border: 0;
		border-radius: 999px;
		background: var(--color-primary);
	}
</style>
