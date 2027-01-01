<!-- src/lib/component/battle/BattleMap.svelte -->
<!-- Canvas battle map: baked topographic/terrain/road layers, posture
     footprints, NATO counters, range rings, pan/zoom and March targeting.
     The static map is baked once per style into an offscreen canvas, so a
     frame is one drawImage plus the handful of live units. -->
<script lang="ts">
	import { onMount } from "svelte";
	import { prefersReducedMotion } from "svelte/motion";
	import FluentAdd20Filled from "~icons/fluent/add-20-filled";
	import FluentSubtract20Filled from "~icons/fluent/subtract-20-filled";
	import FluentMyLocation20Filled from "~icons/fluent/my-location-20-filled";
	import {
		EXTENT,
		TERRAIN_FILL,
		TERRAIN_LABEL,
		TERRAIN_SWATCH,
		clamp,
		geoJsonPolygonRings,
		projectLocal,
		type BattleMapModel,
		type BattleUnit,
		type Pt,
		type RoadClass
	} from "#lib/tactical/index.js";
	import { loadWorldRegionFeatures } from "./world-regions";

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
	}

	let { model, selectedKey, marchKey = null, mapStyle, showAir, showRange, onselect, onmarch }: Props = $props();

	const PPK = 16;
	const WORLD_W = Math.round(EXTENT.halfW * 2 * PPK);
	const WORLD_H = Math.round(EXTENT.halfH * 2 * PPK);
	const wx = (x: number) => (x + EXTENT.halfW) * PPK;
	const wy = (y: number) => (y + EXTENT.halfH) * PPK;

	const SIDE = {
		attacker: {
			counter: "#ef6a6a",
			stroke: "#991b1b",
			ink: "#4c0d0d",
			footprint: "rgba(220, 60, 60, 0.17)",
			footprintStrong: "rgba(220, 60, 60, 0.30)",
			line: "#c0392b",
			text: "#fee2e2",
			pill: "#7f1d1d"
		},
		defender: {
			counter: "#78c2ef",
			stroke: "#155e8a",
			ink: "#0b2a45",
			footprint: "rgba(47, 127, 193, 0.17)",
			footprintStrong: "rgba(47, 127, 193, 0.30)",
			line: "#2b7bbd",
			text: "#e0f2fe",
			pill: "#164e75"
		}
	} as const;

	const ROUTE_COLOR: Record<string, string> = {
		green: "#15803d",
		amber: "#b45309",
		red: "#b91c1c",
		black: "#111827"
	};

	function pointAtKm(line: Pt[], km: number): Pt | null {
		if (line.length < 2 || !Number.isFinite(km) || km <= 0) return null;
		let remaining = km;
		for (let i = 0; i < line.length - 1; i++) {
			const a = line[i]!;
			const b = line[i + 1]!;
			const seg = Math.hypot(b.x - a.x, b.y - a.y);
			if (seg >= remaining) {
				const t = seg > 0 ? remaining / seg : 0;
				return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
			}
			remaining -= seg;
		}
		return line[line.length - 1] ?? null;
	}

	const ROAD_STYLE: Record<RoadClass, { core: string; casing: string; width: number; casingW: number }> = {
		motorway: { core: "#dc3d4e", casing: "#fbc7cc", width: 7, casingW: 10 },
		trunk: { core: "#7c3aed", casing: "#ddd6fe", width: 5.5, casingW: 8.5 },
		primary: { core: "#2563eb", casing: "#bfdbfe", width: 4, casingW: 6.5 },
		secondary: { core: "#64748b", casing: "#e2e8f0", width: 2.4, casingW: 4 }
	};

	let wrap: HTMLDivElement;
	let canvas: HTMLCanvasElement;
	let ctx: CanvasRenderingContext2D | null = null;
	let W = 0;
	let H = 0;
	let dpr = 1;
	let fitScale = 8;

	const camState = { cx: 0, cy: 0, zoom: 1 };
	const camTarget = { cx: 0, cy: 0, zoom: 1 };
	let camTweening = false;

	let hoveredKey: string | null = null;
	let pointerWorld: Pt | null = null;
	let dragging = false;
	let dragStart = { x: 0, y: 0, cx: 0, cy: 0 };
	let moved = 0;

	const reducedMotion = prefersReducedMotion;
	let visible = true;
	let mounted = false;
	let raf: number | null = null;
	let lastFrame = 0;
	let lastDraw = 0;

	// Offscreen baked map layers, keyed by style.
	const baked = new Map<string, HTMLCanvasElement>();
	let bakedVersion = $state(0);
	let regionPolys: { id: number; rings: Pt[][]; isBattle: boolean }[] = [];
	let polysReady = $state(false);

	// Small pop animation when a posture/footprint changes.
	const pops = new Map<string, number>();
	let lastPostures = new Map<string, string>();

	const clampZoom = (z: number) => clamp(z, 0.75, 5.5);

	function tracePath(c: CanvasRenderingContext2D, poly: Pt[]) {
		if (!poly.length) return;
		c.beginPath();
		c.moveTo(poly[0]!.x, poly[0]!.y);
		for (let i = 1; i < poly.length; i++) c.lineTo(poly[i]!.x, poly[i]!.y);
		c.closePath();
	}

	function buildBaked(style: "topo" | "terrain" | "roads"): HTMLCanvasElement {
		const off = document.createElement("canvas");
		off.width = WORLD_W;
		off.height = WORLD_H;
		const c = off.getContext("2d")!;
		const env = model.env;

		c.fillStyle = style === "terrain" ? "#dfe5d5" : style === "roads" ? "#edf0e7" : "#e6ebda";
		c.fillRect(0, 0, WORLD_W, WORLD_H);

		// Real region polygons (lazy loaded), faint political outline.
		if (regionPolys.length) {
			for (const rp of regionPolys) {
				c.beginPath();
				for (const ring of rp.rings) {
					if (!ring.length) continue;
					c.moveTo(wx(ring[0]!.x), wy(ring[0]!.y));
					for (let i = 1; i < ring.length; i++) c.lineTo(wx(ring[i]!.x), wy(ring[i]!.y));
					c.closePath();
				}
				c.fillStyle = rp.isBattle ? "rgba(255,255,255,0.30)" : "rgba(255,255,255,0.16)";
				c.fill("evenodd");
				c.strokeStyle = rp.isBattle ? "rgba(71,85,105,0.55)" : "rgba(120,132,120,0.35)";
				c.lineWidth = rp.isBattle ? 2.4 : 1.1;
				c.setLineDash(rp.isBattle ? [] : [5, 5]);
				c.stroke();
				c.setLineDash([]);
			}
		}

		// Terrain cells.
		const grid = env.grid;
		for (const cell of grid.cells) {
			const x = wx(cell.x - grid.cellW / 2);
			const y = wy(cell.y - grid.cellH / 2);
			const w = grid.cellW * PPK + 0.6;
			const h = grid.cellH * PPK + 0.6;
			if (style === "terrain") {
				c.fillStyle = TERRAIN_SWATCH[cell.cls];
				c.fillRect(x, y, w, h);
			} else if (style === "topo") {
				c.globalAlpha = 0.55;
				c.fillStyle = TERRAIN_FILL[cell.cls];
				c.fillRect(x, y, w, h);
				c.globalAlpha = 1;
			} else {
				c.globalAlpha = 0.22;
				c.fillStyle = TERRAIN_FILL[cell.cls];
				c.fillRect(x, y, w, h);
				c.globalAlpha = 1;
			}
		}

		// Topo contours.
		if (style === "topo" || style === "roads") {
			const alpha = style === "topo" ? 0.4 : 0.14;
			c.strokeStyle = `rgba(122, 103, 70, ${alpha})`;
			c.lineWidth = 1.1;
			c.beginPath();
			for (const s of env.contours) {
				c.moveTo(wx(s.a.x), wy(s.a.y));
				c.lineTo(wx(s.b.x), wy(s.b.y));
			}
			c.stroke();
		}

		// Rivers (drawn before roads, above terrain).
		for (const river of env.rivers) {
			const draw = (width: number, color: string) => {
				c.beginPath();
				c.moveTo(wx(river.points[0]!.x), wy(river.points[0]!.y));
				for (let i = 1; i < river.points.length; i++) c.lineTo(wx(river.points[i]!.x), wy(river.points[i]!.y));
				c.strokeStyle = color;
				c.lineWidth = width;
				c.lineJoin = "round";
				c.lineCap = "round";
				c.stroke();
			};
			const w = river.widthKm * PPK;
			draw(w + 3.2, style === "terrain" ? "#5d8fb8" : "#4c86bd");
			draw(Math.max(1.6, w * 0.55), "#9bc9ee");
		}

		// Settlements built-up blocks.
		for (const s of env.settlements) {
			if (s.kind !== "city" && s.kind !== "town" && s.kind !== "village") continue;
			const clusters = s.kind === "city" ? 22 : s.kind === "town" ? 12 : 5;
			for (let i = 0; i < clusters; i++) {
				const h1 = ((Math.imul(i + 7, 2654435761) ^ Math.imul(s.id.length + 3, 40503)) >>> 0) / 4294967296;
				const h2 = ((Math.imul(i + 13, 2246822519) ^ Math.imul(s.id.charCodeAt(0), 3266489917)) >>> 0) / 4294967296;
				const a = h1 * Math.PI * 2;
				const r = (s.kind === "city" ? 4.6 : s.kind === "town" ? 3.0 : 1.8) * Math.sqrt(h2);
				const bx = wx(s.point.x + Math.cos(a) * r);
				const by = wy(s.point.y + Math.sin(a) * r * 0.8);
				const size = 4 + ((i * 7) % 5);
				c.fillStyle = style === "roads" ? "rgba(190,198,188,0.7)" : s.kind === "city" ? "#d4b9c8" : "#ddcdb9";
				c.fillRect(bx - size / 2, by - size / 2, size, size);
				c.strokeStyle = "rgba(90,84,90,0.35)";
				c.lineWidth = 0.8;
				c.strokeRect(bx - size / 2, by - size / 2, size, size);
			}
		}

		// Roads: secondary first, motorway last.
		const order: RoadClass[] = ["secondary", "primary", "trunk", "motorway"];
		const roadBoost = style === "roads";
		for (const cls of order) {
			const st = ROAD_STYLE[cls];
			const edges = env.network.edges.filter((e) => e.roadClass === cls);
			const widthK = roadBoost ? 1 : style === "topo" ? 0.62 : 0.6;
			for (const pass of ["casing", "core"] as const) {
				c.beginPath();
				for (const e of edges) {
					c.moveTo(wx(e.points[0]!.x), wy(e.points[0]!.y));
					for (let i = 1; i < e.points.length; i++) c.lineTo(wx(e.points[i]!.x), wy(e.points[i]!.y));
				}
				c.strokeStyle = pass === "casing" ? st.casing : st.core;
				c.lineWidth = (pass === "casing" ? st.casingW : st.width) * widthK;
				c.lineJoin = "round";
				c.lineCap = "round";
				c.globalAlpha = style === "topo" && cls === "secondary" ? 0.55 : 1;
				c.stroke();
				c.globalAlpha = 1;
			}
		}

		// Road shields.
		if (style !== "terrain") {
			c.font = "700 12px ui-monospace, SFMono-Regular, monospace";
			c.textAlign = "center";
			c.textBaseline = "middle";
			for (const e of env.network.edges) {
				if (e.roadClass === "secondary" && style === "topo") continue;
				const mid = e.points[Math.floor(e.points.length / 2)]!;
				const label = e.number;
				const tw = c.measureText(label).width + 8;
				const x = wx(mid.x);
				const y = wy(mid.y);
				c.fillStyle = "rgba(255,255,255,0.88)";
				c.strokeStyle = ROAD_STYLE[e.roadClass].core;
				c.lineWidth = 1;
				c.beginPath();
				c.roundRect(x - tw / 2, y - 8, tw, 15, 3);
				c.fill();
				c.stroke();
				c.fillStyle = "#334155";
				c.fillText(label, x, y + 0.5);
			}
		}

		// Settlement and installation labels.
		const drawLabel = (text: string, x: number, y: number, size: number, bold = false) => {
			c.font = `${bold ? 700 : 600} ${size}px "IBM Plex Sans", system-ui, sans-serif`;
			c.textAlign = "center";
			c.textBaseline = "middle";
			c.lineWidth = 3.5;
			c.strokeStyle = "rgba(255,255,255,0.85)";
			c.strokeText(text, x, y);
			c.fillStyle = "#334155";
			c.fillText(text, x, y);
		};
		const denseLabels = env.settlements.filter((s) => s.kind === "village" || s.kind === "town").length > 80;
		for (const s of env.settlements) {
			const x = wx(s.point.x);
			const y = wy(s.point.y);
			if (s.kind === "city") {
				drawLabel(s.name, x, y - 26, 23, true);
				c.fillStyle = "#1e293b";
				c.beginPath();
				c.arc(x, y, 5, 0, Math.PI * 2);
				c.fill();
			} else if (s.kind === "town") {
				drawLabel(s.name, x, y - 20, 17, true);
			} else if (s.kind === "village") {
				if (!denseLabels) drawLabel(s.name, x, y - 14, 13, false);
			} else {
				const label = s.kind === "airfield" ? "AIR BASE" : s.kind === "radar" ? "RADAR" : "PORT";
				drawLabel(label, x, y + 26, 12, true);
				c.save();
				c.translate(x, y);
				c.fillStyle = s.kind === "radar" ? "#0f766e" : s.kind === "airfield" ? "#1d4ed8" : "#0e7490";
				c.strokeStyle = "#ffffff";
				c.lineWidth = 1.6;
				if (s.kind === "airfield") {
					c.beginPath();
					c.arc(0, 0, 11, 0, Math.PI * 2);
					c.fill();
					c.stroke();
					c.fillStyle = "#ffffff";
					c.beginPath();
					c.moveTo(0, -6);
					c.lineTo(6, 5);
					c.lineTo(0, 2.5);
					c.lineTo(-6, 5);
					c.closePath();
					c.fill();
				} else if (s.kind === "radar") {
					c.beginPath();
					c.arc(0, 0, 4, 0, Math.PI * 2);
					c.fill();
					for (const r of [8, 13]) {
						c.beginPath();
						c.arc(0, 0, r, -Math.PI * 0.8, -Math.PI * 0.2);
						c.strokeStyle = "#0f766e";
						c.lineWidth = 2;
						c.stroke();
					}
				} else {
					c.beginPath();
					c.arc(0, 0, 10, 0, Math.PI * 2);
					c.fill();
					c.stroke();
					c.strokeStyle = "#ffffff";
					c.lineWidth = 2;
					c.beginPath();
					c.moveTo(0, -5);
					c.lineTo(0, 6);
					c.moveTo(-4, 1);
					c.lineTo(4, 1);
					c.arc(0, -3, 3, 0, Math.PI * 2);
					c.stroke();
				}
				c.restore();
			}
		}

		// Map inner frame.
		c.strokeStyle = "rgba(51,65,85,0.28)";
		c.lineWidth = 4;
		c.strokeRect(2, 2, WORLD_W - 4, WORLD_H - 4);
		return off;
	}

	function getBaked(style: "topo" | "terrain" | "roads"): HTMLCanvasElement {
		const key = `${style}:${bakedVersion}`;
		let layer = baked.get(key);
		if (!layer) {
			layer = buildBaked(style);
			// Keep at most the current and previous style; release the backing store.
			while (baked.size >= 2) {
				const oldestKey = baked.keys().next().value!;
				const old = baked.get(oldestKey);
				if (old) {
					old.width = 1;
					old.height = 1;
				}
				baked.delete(oldestKey);
			}
			baked.set(key, layer);
		} else {
			// Refresh recency for the small LRU.
			baked.delete(key);
			baked.set(key, layer);
		}
		return layer;
	}

	function clearBaked() {
		for (const layer of baked.values()) {
			layer.width = 1;
			layer.height = 1;
		}
		baked.clear();
	}

	// ── Drawing ─────────────────────────────────────────────────────────────

	function drawUnitSymbol(c: CanvasRenderingContext2D, u: BattleUnit, ink: string) {
		const sym = u.meta.symbol;
		const s = 1.05;
		c.strokeStyle = ink;
		c.fillStyle = ink;
		c.lineWidth = 0.24;
		c.lineCap = "round";
		c.lineJoin = "round";
		const line = (x1: number, y1: number, x2: number, y2: number) => {
			c.beginPath();
			c.moveTo(x1 * s, y1 * s);
			c.lineTo(x2 * s, y2 * s);
			c.stroke();
		};
		if (sym === "infantry" || sym === "marine" || sym === "paratrooper" || sym === "mountaineer") {
			line(-1, -0.75, 1, 0.75);
			line(-1, 0.75, 1, -0.75);
			if (sym === "paratrooper") {
				c.beginPath();
				c.arc(0, 0.9 * s, 1.0 * s, Math.PI * 1.15, Math.PI * 1.85);
				c.stroke();
			} else if (sym === "mountaineer") {
				c.beginPath();
				c.moveTo(-0.9 * s, 0.7 * s);
				c.lineTo(0, -1.05 * s);
				c.lineTo(0.9 * s, 0.7 * s);
				c.stroke();
			}
		} else if (sym === "armor") {
			c.beginPath();
			c.ellipse(0, 0, 1.25 * s, 0.72 * s, 0, 0, Math.PI * 2);
			c.stroke();
		} else if (sym === "mechanized") {
			line(-1, -0.8, 1, 0.8);
			line(-1, 0.8, 1, -0.8);
			c.beginPath();
			c.ellipse(0, 0, 1.15 * s, 0.62 * s, 0, 0, Math.PI * 2);
			c.stroke();
		} else if (sym === "artillery") {
			c.beginPath();
			c.arc(0, 0, 0.36 * s, 0, Math.PI * 2);
			c.fill();
		} else if (sym === "air_defence") {
			c.beginPath();
			c.arc(0, 0.5 * s, 1.15 * s, Math.PI * 1.1, Math.PI * 1.9);
			c.stroke();
			c.beginPath();
			c.arc(0, 0.1 * s, 0.3 * s, 0, Math.PI * 2);
			c.fill();
		} else if (sym === "air") {
			c.beginPath();
			c.moveTo(-1.3 * s, -0.6 * s);
			c.lineTo(1.3 * s, 0.6 * s);
			c.moveTo(-1.3 * s, 0.6 * s);
			c.lineTo(1.3 * s, -0.6 * s);
			c.moveTo(0, -0.8 * s);
			c.lineTo(0, 0.8 * s);
			c.stroke();
		} else if (sym === "recon") {
			line(-1.2, 0.9, 1.2, -0.9);
			c.beginPath();
			c.arc(0, 0, 0.36 * s, 0, Math.PI * 2);
			c.fill();
		} else if (sym === "engineer") {
			c.beginPath();
			c.moveTo(-1 * s, -0.9 * s);
			c.lineTo(0.8 * s, -0.9 * s);
			c.lineTo(0.8 * s, 0.9 * s);
			c.lineTo(-1 * s, 0.9 * s);
			c.moveTo(-1 * s, -0.15 * s);
			c.lineTo(0.4 * s, -0.15 * s);
			c.moveTo(-1 * s, 0.3 * s);
			c.lineTo(0.4 * s, 0.3 * s);
			c.stroke();
		} else if (sym === "commando") {
			line(-1, 0.8, 0.9, -0.8);
			line(-0.2, -0.8, 0.9, -0.8);
			line(0.9, -0.8, 0.9, 0.1);
		} else {
			c.beginPath();
			c.moveTo(-0.9 * s, 0.75 * s);
			c.lineTo(-0.9 * s, -0.75 * s);
			c.lineTo(1.0 * s, -0.75 * s);
			c.lineTo(1.0 * s, 0.2 * s);
			c.lineTo(-0.9 * s, 0.2 * s);
			c.stroke();
		}
	}

	function drawCounter(c: CanvasRenderingContext2D, u: BattleUnit, scale: number, now: number) {
		const st = SIDE[u.side];
		const pop = pops.get(u.key);
		let k = 1;
		if (pop != null) {
			const age = now - pop;
			if (age < 340) {
				const t = Math.min(1, age / 340);
				k = 0.86 + 0.14 * (1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2));
				if (k > 1.14) k = 1.14;
			} else {
				pops.delete(u.key);
			}
		}
		const isSelected = u.key === selectedKey;
		const alpha = u.destroyed ? 0.42 : 1;
		c.save();
		c.globalAlpha = alpha;
		c.translate(u.position.x, u.position.y);
		c.scale(k, k);

		// Counter shadow and frame.
		const w = 5.5;
		const h = 3.35;
		c.save();
		c.shadowColor = "rgba(15,23,42,0.45)";
		c.shadowBlur = 5;
		c.shadowOffsetY = 1.2;
		c.fillStyle = st.counter;
		c.strokeStyle = st.stroke;
		c.lineWidth = 0.28;
		c.beginPath();
		if (u.side === "attacker") {
			// Hostile diamond.
			const r = 2.55;
			c.moveTo(0, -r);
			c.lineTo(r * 1.18, 0);
			c.lineTo(0, r);
			c.lineTo(-r * 1.18, 0);
			c.closePath();
		} else {
			c.roundRect(-w / 2, -h / 2, w, h, 0.35);
		}
		c.fill();
		c.stroke();
		c.restore();

		// Inner frame / symbol.
		c.beginPath();
		if (u.side === "attacker") {
			const r = 2.05;
			c.moveTo(0, -r);
			c.lineTo(r * 1.22, 0);
			c.lineTo(0, r);
			c.lineTo(-r * 1.22, 0);
			c.closePath();
		} else {
			c.roundRect(-w / 2 + 0.38, -h / 2 + 0.38, w - 0.76, h - 0.76, 0.18);
		}
		c.strokeStyle = "rgba(12,32,54,0.28)";
		c.lineWidth = 0.12;
		c.stroke();
		drawUnitSymbol(c, u, st.ink);

		// Echelon mark above the counter.
		c.font = '700 0.98px "IBM Plex Mono", ui-monospace, monospace';
		c.textAlign = "center";
		c.textBaseline = "middle";
		c.lineWidth = 0.28;
		c.strokeStyle = "rgba(255,255,255,0.9)";
		c.strokeText(u.echelon, 0, -h / 2 - 0.85);
		c.fillStyle = "#1e293b";
		c.fillText(u.echelon, 0, -h / 2 - 0.85);

		// Strength pips below the counter.
		const pipW = 0.62;
		const pipGap = 0.18;
		const totalW = 5 * pipW + 4 * pipGap;
		const pipY = h / 2 + 0.55;
		for (let i = 0; i < 5; i++) {
			const px = -totalW / 2 + i * (pipW + pipGap);
			c.fillStyle = i < u.pips ? (u.pips <= 2 ? "#f59e0b" : "#22c55e") : "rgba(255,255,255,0.55)";
			c.strokeStyle = "rgba(15,23,42,0.55)";
			c.lineWidth = 0.14;
			c.beginPath();
			c.roundRect(px, pipY, pipW, 0.56, 0.1);
			c.fill();
			c.stroke();
		}

		// Tags.
		const tags = u.destroyed ? ["DEST"] : [...u.tags];
		if (!reducedMotion.current && u.posture === "march" && !tags.includes("NO-FIRE")) tags.push("NO-FIRE");
		if (!u.destroyed && u.posture === "reserve" && !tags.includes("NO-FIRE")) tags.push("NO-FIRE");
		c.font = '700 0.86px "IBM Plex Sans", system-ui, sans-serif';
		let tagY = pipY + 1.75;
		let tagX = 0;
		const tagW = tags.map((t) => Math.max(2.3, c.measureText(t).width + 0.9));
		const rowW = tagW.reduce((a, b) => a + b + 0.24, 0);
		tagX = -rowW / 2;
		for (let i = 0; i < tags.length; i++) {
			const t = tags[i]!;
			const tw = tagW[i]!;
			let bg: string = st.pill;
			let fg: string = st.text;
			if (t === "NO-FIRE" || t === "DEST") {
				bg = "#7f1d1d";
				fg = "#fee2e2";
			} else if (t === "MAR" || t === "ADV") {
				bg = "#0e7490";
				fg = "#e0f2fe";
			} else if (t === "DIS" || t === "EMP") {
				bg = "#b45309";
				fg = "#fef3c7";
			}
			c.fillStyle = bg;
			c.beginPath();
			c.roundRect(tagX, tagY, tw, 1.3, 0.18);
			c.fill();
			c.fillStyle = fg;
			c.fillText(t, tagX + tw / 2, tagY + 0.68);
			tagX += tw + 0.24;
		}

		// Name plate.
		const label = u.name.length > 24 ? `${u.name.slice(0, 23)}…` : u.name;
		c.font = '700 1.16px "IBM Plex Sans", system-ui, sans-serif';
		const labelW = c.measureText(label).width + 1.5;
		const labelY = tagY + (tags.length ? 2.55 : 1.5);
		c.fillStyle = "rgba(15, 23, 42, 0.86)";
		c.beginPath();
		c.roundRect(-labelW / 2, labelY, labelW, 1.75, 0.3);
		c.fill();
		c.fillStyle = u.isMine ? "#86efac" : "#f8fafc";
		c.fillText(label, 0, labelY + 0.92);

		// Selection halo.
		if (isSelected) {
			const pulse = reducedMotion.current ? 0 : 0.5 + 0.5 * Math.sin(now / 260);
			c.strokeStyle = `rgba(255,255,255,${0.55 + pulse * 0.3})`;
			c.lineWidth = 0.42;
			c.beginPath();
			c.arc(0, 0, 4.05 + pulse * 0.35, 0, Math.PI * 2);
			c.stroke();
			c.strokeStyle = st.line;
			c.lineWidth = 0.2;
			c.beginPath();
			c.arc(0, 0, 4.05 + pulse * 0.35, 0, Math.PI * 2);
			c.stroke();
		} else if (hoveredKey === u.key) {
			c.strokeStyle = "rgba(255,255,255,0.85)";
			c.lineWidth = 0.3;
			c.beginPath();
			c.arc(0, 0, 3.9, 0, Math.PI * 2);
			c.stroke();
		}
		c.restore();
		void scale;
	}

	function drawDynamic(c: CanvasRenderingContext2D, scale: number, now: number) {
		const modelUnits = model.units;
		const px = (n: number) => n / scale;

		// Air layer: airbase reach rings and strike arcs.
		if (showAir) {
			c.save();
			for (const s of model.env.settlements) {
				if (s.kind !== "airfield") continue;
				c.beginPath();
				c.arc(s.point.x, s.point.y, Math.min(44, 34), 0, Math.PI * 2);
				c.fillStyle = "rgba(59,130,246,0.06)";
				c.fill();
				c.setLineDash([px(5), px(5)]);
				c.lineDashOffset = reducedMotion.current ? 0 : -((now / 40) % 10);
				c.strokeStyle = "rgba(29,78,216,0.55)";
				c.lineWidth = px(1.3);
				c.stroke();
			}
			for (const u of modelUnits) {
				if (u.destroyed || u.meta.symbol !== "air") continue;
				const target = u.side === "attacker" ? model.defenderCentroid : model.attackerCentroid;
				c.setLineDash([px(6), px(4)]);
				c.lineDashOffset = reducedMotion.current ? 0 : -((now / 30) % 10);
				c.strokeStyle = u.side === "attacker" ? "rgba(185,28,28,0.65)" : "rgba(21,94,138,0.65)";
				c.lineWidth = px(1.5);
				c.beginPath();
				c.moveTo(u.position.x, u.position.y);
				c.lineTo(target.x, target.y);
				c.stroke();
				const r = Math.min(52, u.rangeKm * 0.42);
				c.setLineDash([px(4), px(4)]);
				c.beginPath();
				c.arc(u.position.x, u.position.y, r, 0, Math.PI * 2);
				c.stroke();
			}
			c.restore();
		}

		// Range circles.
		if (showRange) {
			c.save();
			for (const u of modelUnits) {
				if (u.destroyed) continue;
				const st = SIDE[u.side];
				const r = Math.min(55, u.rangeKm);
				c.beginPath();
				c.arc(u.position.x, u.position.y, r, 0, Math.PI * 2);
				c.setLineDash([px(4), px(5)]);
				c.strokeStyle = st.line;
				c.globalAlpha = u.key === selectedKey ? 0.8 : 0.38;
				c.lineWidth = px(u.key === selectedKey ? 1.6 : 1.1);
				c.stroke();
				c.globalAlpha = 1;
			}
			c.restore();
		}

		// Footprints.
		for (const u of modelUnits) {
			if (u.destroyed) {
				c.beginPath();
				c.arc(u.position.x, u.position.y, 2.4, 0, Math.PI * 2);
				c.setLineDash([px(3), px(3)]);
				c.strokeStyle = "rgba(100,116,139,0.55)";
				c.lineWidth = px(1.2);
				c.stroke();
				c.setLineDash([]);
				continue;
			}
			const st = SIDE[u.side];
			const selected = u.key === selectedKey;
			const hovered = hoveredKey === u.key;
			const pop = pops.get(u.key);
			let popScale = 1;
			let popAlpha = 1;
			if (pop != null) {
				const age = now - pop;
				if (age < 340) {
					const t = age / 340;
					popScale = 0.9 + 0.1 * (1 - Math.pow(1 - t, 3));
					popAlpha = 0.45 + 0.55 * t;
				}
			}
			c.save();
			if (popScale !== 1) {
				c.translate(u.position.x, u.position.y);
				c.scale(popScale, popScale);
				c.translate(-u.position.x, -u.position.y);
			}
			c.globalAlpha = popAlpha;
			tracePath(c, u.footprint.polygon);
			c.fillStyle = selected || hovered ? st.footprintStrong : st.footprint;
			c.fill();
			if (selected) {
				c.strokeStyle = "rgba(255,255,255,0.92)";
				c.lineWidth = px(3.4);
				c.stroke();
			}
			c.strokeStyle = st.line;
			c.globalAlpha = selected ? 0.95 : 0.68;
			c.lineWidth = px(selected ? 1.8 : 1.3);
			c.stroke();
			c.globalAlpha = 1;
			c.setLineDash([]);

			// March route centerline, gently animated dashes.
			if (u.posture === "march" && u.footprint.route && u.footprint.route.length > 1) {
				const routeColor = (u.routeStatus && ROUTE_COLOR[u.routeStatus]) || st.line;
				c.beginPath();
				const r = u.footprint.route;
				c.moveTo(r[0]!.x, r[0]!.y);
				for (let i = 1; i < r.length; i++) c.lineTo(r[i]!.x, r[i]!.y);
				c.strokeStyle = routeColor;
				c.lineWidth = px(selected ? 2.4 : 1.8);
				c.setLineDash([px(7), px(5)]);
				c.lineDashOffset = reducedMotion.current ? 0 : -((now / 55) % 12);
				c.stroke();
				c.setLineDash([]);
				// Checkpoints and halt points from the March plan.
				for (const cp of u.marchPlan?.checkpoints ?? []) {
					if (cp.kind === "start" || cp.kind === "release") continue;
					const p = pointAtKm(r, cp.atKm);
					if (!p) continue;
					c.save();
					c.translate(p.x, p.y);
					c.rotate(Math.PI / 4);
					c.fillStyle = "#ffffff";
					c.strokeStyle = cp.kind === "halt" ? "#d97706" : "#475569";
					c.lineWidth = px(1.4);
					c.fillRect(-0.7, -0.7, 1.4, 1.4);
					c.strokeRect(-0.7, -0.7, 1.4, 1.4);
					c.restore();
				}
				// Destination marker.
				const end = r[r.length - 1]!;
				c.beginPath();
				c.arc(end.x, end.y, 1.15, 0, Math.PI * 2);
				c.fillStyle = routeColor;
				c.fill();
				c.strokeStyle = "#ffffff";
				c.lineWidth = px(2);
				c.stroke();
			}
			c.restore();
		}

		// Objectives: a small flag whose colour shows who holds the ground.
		for (const o of model.objectives) {
			const col =
				o.owner === "attacker"
					? "#dc2626"
					: o.owner === "defender"
						? "#2563eb"
						: o.owner === "contested"
							? "#d97706"
							: "#64748b";
			c.save();
			c.translate(o.point.x, o.point.y);
			c.fillStyle = "rgba(255,255,255,0.92)";
			c.strokeStyle = col;
			c.lineWidth = 0.26;
			c.beginPath();
			c.roundRect(-1.3, -1.3, 2.6, 2.6, 0.5);
			c.fill();
			c.stroke();
			c.beginPath();
			c.moveTo(0, -0.95);
			c.lineTo(0, 0.95);
			c.strokeStyle = col;
			c.lineWidth = 0.28;
			c.stroke();
			c.beginPath();
			c.moveTo(0, -0.95);
			c.lineTo(0.95, -0.45);
			c.lineTo(0, 0.05);
			c.closePath();
			c.fillStyle = col;
			c.fill();
			c.restore();
		}

		// Units: draw selected unit last so its label stays on top.
		const ordered = [...modelUnits].sort((a, b) => {
			if (a.key === selectedKey) return 1;
			if (b.key === selectedKey) return -1;
			return 0;
		});
		for (const u of ordered) drawCounter(c, u, scale, now);

		// Pending March target ghost.
		if (marchKey && pointerWorld) {
			const unit = modelUnits.find((u) => u.key === marchKey);
			const st = unit ? SIDE[unit.side] : SIDE.defender;
			c.save();
			c.strokeStyle = st.line;
			c.fillStyle = st.line;
			c.globalAlpha = 0.9;
			c.lineWidth = px(1.6);
			c.setLineDash([px(6), px(4)]);
			c.beginPath();
			if (unit) c.moveTo(unit.position.x, unit.position.y);
			c.lineTo(pointerWorld.x, pointerWorld.y);
			c.stroke();
			c.setLineDash([]);
			c.beginPath();
			c.arc(pointerWorld.x, pointerWorld.y, 1.6, 0, Math.PI * 2);
			c.stroke();
			c.beginPath();
			c.moveTo(pointerWorld.x - 2.4, pointerWorld.y);
			c.lineTo(pointerWorld.x + 2.4, pointerWorld.y);
			c.moveTo(pointerWorld.x, pointerWorld.y - 2.4);
			c.lineTo(pointerWorld.x, pointerWorld.y + 2.4);
			c.stroke();
			c.font = '700 1.2px "IBM Plex Sans", system-ui, sans-serif';
			c.textAlign = "left";
			c.textBaseline = "middle";
			const label = "MARCH TARGET";
			const tw = c.measureText(label).width + 1.2;
			c.fillStyle = "rgba(15,23,42,0.88)";
			c.beginPath();
			c.roundRect(pointerWorld.x + 2, pointerWorld.y - 2.7, tw, 1.7, 0.3);
			c.fill();
			c.fillStyle = "#f8fafc";
			c.fillText(label, pointerWorld.x + 2.6, pointerWorld.y - 1.82);
			c.restore();
		}
	}

	function draw(now: number) {
		const c = ctx;
		if (!c || !W || !H) return;
		lastDraw = now;
		c.setTransform(dpr, 0, 0, dpr, 0, 0);
		c.clearRect(0, 0, W, H);
		const scale = fitScale * camState.zoom;
		const bakedLayer = getBaked(mapStyle);
		c.save();
		c.translate(W / 2, H / 2);
		c.scale(scale, scale);
		c.translate(-camState.cx, -camState.cy);
		c.imageSmoothingEnabled = true;
		c.imageSmoothingQuality = "high";
		c.drawImage(bakedLayer, -EXTENT.halfW, -EXTENT.halfH, EXTENT.halfW * 2, EXTENT.halfH * 2);
		drawDynamic(c, scale, now);
		c.restore();
	}

	function kick() {
		if (!mounted || raf != null) return;
		raf = requestAnimationFrame(tick);
	}

	function tick(now: number) {
		raf = null;
		if (!mounted || !visible) return;
		const dt = lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 0.016;
		lastFrame = now;
		let busy = false;

		if (camTweening) {
			const k = reducedMotion.current ? 1 : 1 - Math.exp(-dt * 11);
			camState.cx += (camTarget.cx - camState.cx) * k;
			camState.cy += (camTarget.cy - camState.cy) * k;
			camState.zoom += (camTarget.zoom - camState.zoom) * k;
			const done =
				Math.abs(camTarget.cx - camState.cx) < 0.05 &&
				Math.abs(camTarget.cy - camState.cy) < 0.05 &&
				Math.abs(camTarget.zoom - camState.zoom) < 0.002;
			if (done) {
				camState.cx = camTarget.cx;
				camState.cy = camTarget.cy;
				camState.zoom = camTarget.zoom;
				camTweening = false;
			} else busy = true;
		}

		const hasPop = [...pops.values()].some((start) => now - start < 400);
		const marching = selectedKey != null && model.units.some((u) => u.key === selectedKey && u.posture === "march");
		const pulsing = selectedKey != null && !reducedMotion.current;
		const animate = !reducedMotion.current && (hasPop || marching || pulsing);
		const due = busy || animate || now - lastDraw > 500;
		// While only pulsing, draw at ~30 fps to keep the CPU cool.
		if (due && (!animate || busy || now - lastDraw >= 28)) draw(now);
		if (busy || animate) raf = requestAnimationFrame(tick);
	}

	function requestDraw() {
		if (!mounted) return;
		kick();
	}

	// ── Input ───────────────────────────────────────────────────────────────

	function toWorld(clientX: number, clientY: number): Pt {
		const rect = canvas.getBoundingClientRect();
		const sx = clientX - rect.left;
		const sy = clientY - rect.top;
		const scale = fitScale * camState.zoom;
		return {
			x: camState.cx + (sx - W / 2) / scale,
			y: camState.cy + (sy - H / 2) / scale
		};
	}

	function findUnitAt(p: Pt): BattleUnit | null {
		const scale = fitScale * camState.zoom;
		const hit = Math.max(2.8, 15 / scale);
		let best: BattleUnit | null = null;
		let bestD = Infinity;
		for (const u of model.units) {
			const d = Math.hypot(u.position.x - p.x, u.position.y - p.y);
			if (d <= hit && d < bestD) {
				best = u;
				bestD = d;
			}
		}
		return best;
	}

	function onPointerDown(event: PointerEvent) {
		if (event.button !== 0) return;
		dragging = true;
		moved = 0;
		dragStart = { x: event.clientX, y: event.clientY, cx: camState.cx, cy: camState.cy };
		canvas.setPointerCapture(event.pointerId);
	}

	function onPointerMove(event: PointerEvent) {
		if (dragging) {
			const dx = event.clientX - dragStart.x;
			const dy = event.clientY - dragStart.y;
			moved = Math.max(moved, Math.hypot(dx, dy));
			if (moved > 4) {
				const scale = fitScale * camState.zoom;
				camState.cx = dragStart.cx - dx / scale;
				camState.cy = dragStart.cy - dy / scale;
				camTarget.cx = camState.cx;
				camTarget.cy = camState.cy;
				camTweening = false;
				requestDraw();
			}
			return;
		}
		const p = toWorld(event.clientX, event.clientY);
		pointerWorld = p;
		const hit = findUnitAt(p);
		const key = hit?.key ?? null;
		if (key !== hoveredKey) {
			hoveredKey = key;
			requestDraw();
		} else if (marchKey) {
			requestDraw();
		}
		canvas.style.cursor = marchKey ? "crosshair" : key ? "pointer" : dragging ? "grabbing" : "grab";
	}

	function onPointerUp(event: PointerEvent) {
		if (!dragging) return;
		dragging = false;
		if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
		if (moved > 5) return;
		const p = toWorld(event.clientX, event.clientY);
		if (marchKey) {
			onmarch?.(marchKey, { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 });
			return;
		}
		const hit = findUnitAt(p);
		onselect(hit?.key ?? null);
	}

	function onPointerLeave() {
		hoveredKey = null;
		pointerWorld = null;
		requestDraw();
	}

	function onWheel(event: WheelEvent) {
		event.preventDefault();
		const rect = canvas.getBoundingClientRect();
		const sx = event.clientX - rect.left;
		const sy = event.clientY - rect.top;
		const oldScale = fitScale * camState.zoom;
		const wxBefore = camState.cx + (sx - W / 2) / oldScale;
		const wyBefore = camState.cy + (sy - H / 2) / oldScale;
		const next = clampZoom(camState.zoom * Math.exp(-event.deltaY * 0.0014));
		camTarget.zoom = next;
		camTarget.cx = wxBefore - (sx - W / 2) / (fitScale * next);
		camTarget.cy = wyBefore - (sy - H / 2) / (fitScale * next);
		// Smoothly glide to the new view.
		camTweening = true;
		kick();
	}

	function zoomBy(factor: number) {
		camTarget.zoom = clampZoom(camTarget.zoom * factor);
		camTweening = true;
		kick();
	}

	function resetView() {
		camTarget.cx = 0;
		camTarget.cy = 0;
		camTarget.zoom = 1;
		camTweening = true;
		kick();
	}

	function onKeydown(event: KeyboardEvent) {
		const step = 8 / camTarget.zoom;
		if (event.key === "+" || event.key === "=") {
			zoomBy(1.25);
			event.preventDefault();
		} else if (event.key === "-") {
			zoomBy(0.8);
			event.preventDefault();
		} else if (event.key === "0") {
			resetView();
		} else if (event.key === "ArrowLeft") {
			camTarget.cx -= step;
			camTweening = true;
			kick();
			event.preventDefault();
		} else if (event.key === "ArrowRight") {
			camTarget.cx += step;
			camTweening = true;
			kick();
			event.preventDefault();
		} else if (event.key === "ArrowUp") {
			camTarget.cy -= step;
			camTweening = true;
			kick();
			event.preventDefault();
		} else if (event.key === "ArrowDown") {
			camTarget.cy += step;
			camTweening = true;
			kick();
			event.preventDefault();
		} else if (event.key === "Escape") {
			onselect(null);
		}
	}

	onMount(() => {
		ctx = canvas.getContext("2d", { alpha: false });
		mounted = true;

		const resize = () => {
			const rect = wrap.getBoundingClientRect();
			W = Math.max(1, rect.width);
			H = Math.max(1, rect.height);
			dpr = Math.min(2, window.devicePixelRatio || 1);
			canvas.width = Math.round(W * dpr);
			canvas.height = Math.round(H * dpr);
			fitScale = Math.min(W / (EXTENT.halfW * 2), H / (EXTENT.halfH * 2)) * 1.02;
			draw(performance.now());
		};
		const ro = new ResizeObserver(resize);
		ro.observe(wrap);
		resize();

		const io = new IntersectionObserver(
			(entries) => {
				visible = entries.some((e) => e.isIntersecting);
				if (visible) requestDraw();
			},
			{ threshold: 0.05 }
		);
		io.observe(wrap);

		const onVis = () => {
			if (!document.hidden) requestDraw();
		};
		document.addEventListener("visibilitychange", onVis);
		canvas.addEventListener("wheel", onWheel, { passive: false });

		// Load real region polygons in the background; fall back gracefully.
		const geo = model.env.geo;
		const ids = new Set<number>([geo.regionId, ...geo.neighbors.map((n) => n.id)]);
		const timer = window.setTimeout(async () => {
			try {
				const features = await loadWorldRegionFeatures();
				const polys: { id: number; rings: Pt[][]; isBattle: boolean }[] = [];
				for (const feature of features) {
					const id = feature.properties?.regionId;
					if (id == null || !ids.has(id)) continue;
					const rings = geoJsonPolygonRings(feature.geometry)
						.map((ring) =>
							ring
								.map(([lon, lat]) => projectLocal(geo.center, { lat: lat!, lon: lon! }))
								.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y))
						)
						.filter((ring) => ring.length >= 3 && ring.some((p) => Math.abs(p.x) < 90 && Math.abs(p.y) < 70));
					if (rings.length) polys.push({ id, rings, isBattle: id === geo.regionId });
				}
				if (polys.length) {
					regionPolys = polys;
					polysReady = true;
					bakedVersion++;
					clearBaked();
					requestDraw();
				}
			} catch {
				// No map artwork: the generated terrain map is complete on its own.
			}
		}, 30);

		return () => {
			mounted = false;
			window.clearTimeout(timer);
			ro.disconnect();
			io.disconnect();
			document.removeEventListener("visibilitychange", onVis);
			canvas.removeEventListener("wheel", onWheel);
			if (raf != null) cancelAnimationFrame(raf);
			raf = null;
			clearBaked();
			regionPolys = [];
		};
	});

	// React to model/layer/selection changes: trigger pop on changed postures and redraw.
	$effect(() => {
		const layer = mapStyle;
		const air = showAir;
		const range = showRange;
		const sel = selectedKey;
		const mk = marchKey;
		const units = model.units;
		void layer;
		void air;
		void range;
		void sel;
		void mk;
		if (!mounted) return;
		const next = new Map<string, string>();
		for (const u of units) {
			const sig = `${u.posture}:${u.footprint.polygon.length}:${u.footprint.routeKm?.toFixed(1) ?? ""}:${u.footprint.clippedByRiver}`;
			next.set(u.key, sig);
			const prev = lastPostures.get(u.key);
			if (prev != null && prev !== sig) pops.set(u.key, performance.now());
		}
		lastPostures = next;
		requestDraw();
	});
</script>

<div bind:this={wrap} class="relative h-full w-full overflow-hidden bg-[#e6ebda]">
	<canvas
		bind:this={canvas}
		class="absolute inset-0 h-full w-full touch-none select-none outline-none"
		aria-label="Battle map. Click a unit marker to inspect it; drag to pan, scroll to zoom."
		tabindex="0"
		onpointerdown={onPointerDown}
		onpointermove={onPointerMove}
		onpointerup={onPointerUp}
		onpointercancel={onPointerUp}
		onpointerleave={onPointerLeave}
		onkeydown={onKeydown}
	></canvas>

	<!-- Zoom controls -->
	<div class="absolute top-2 left-2 flex flex-col gap-1">
		<button
			type="button"
			class="tap-target grid size-8 place-items-center rounded-sm border border-slate-900/20 bg-white/90 text-slate-800 shadow-sm backdrop-blur transition hover:bg-white active:scale-95"
			aria-label="Zoom in"
			onclick={() => zoomBy(1.25)}
		>
			<FluentAdd20Filled class="size-4" />
		</button>
		<button
			type="button"
			class="tap-target grid size-8 place-items-center rounded-sm border border-slate-900/20 bg-white/90 text-slate-800 shadow-sm backdrop-blur transition hover:bg-white active:scale-95"
			aria-label="Zoom out"
			onclick={() => zoomBy(0.8)}
		>
			<FluentSubtract20Filled class="size-4" />
		</button>
		<button
			type="button"
			class="tap-target grid size-8 place-items-center rounded-sm border border-slate-900/20 bg-white/90 text-slate-800 shadow-sm backdrop-blur transition hover:bg-white active:scale-95"
			aria-label="Reset view"
			onclick={resetView}
		>
			<FluentMyLocation20Filled class="size-4" />
		</button>
	</div>

	{#if marchKey}
		<div
			class="pointer-events-none absolute top-2 left-1/2 z-10 -translate-x-1/2 rounded-sm border border-primary/40 bg-surface-1/95 px-3 py-1.5 text-xs font-semibold text-primary-fg shadow-lg"
		>
			Click the map to set the March target — the footprint will stretch along the road network.
		</div>
	{/if}

	<!-- Legend / scale -->
	<div
		class="pointer-events-none absolute bottom-2 left-2 max-w-[calc(100%-1rem)] rounded-sm border border-slate-900/15 bg-white/88 px-2.5 py-1.5 text-[10px] text-slate-700 shadow-sm backdrop-blur sm:max-w-[calc(100%-8rem)]"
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
		class="pointer-events-none absolute right-2 bottom-2 hidden rounded-sm bg-white/75 px-1.5 py-0.5 font-mono text-[9px] text-slate-500 sm:block"
	>
		{polysReady ? "Topo base · region borders" : "Generated topo base"}
	</p>
</div>
