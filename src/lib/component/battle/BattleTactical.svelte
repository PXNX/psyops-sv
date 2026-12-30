<!-- src/lib/component/battle/BattleTactical.svelte -->
<!-- Squad-level tactical view: a stylised 2.5D battlefield with objective
     flags, ground share, air operations, squad card and orders. The scene is
     a cached background plus a small analytic particle pass; it only runs a
     frame loop while playing and visible. -->
<script lang="ts">
	import { onMount, untrack } from "svelte";
	import { prefersReducedMotion } from "svelte/motion";
	import FluentNavigation20Filled from "~icons/fluent/navigation-20-filled";
	import FluentFlash20Filled from "~icons/fluent/flash-20-filled";
	import FluentStop20Filled from "~icons/fluent/stop-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentTarget20Filled from "~icons/fluent/target-20-filled";
	import FluentLockClosed20Filled from "~icons/fluent/lock-closed-20-filled";
	import FluentAirplane20Filled from "~icons/fluent/airplane-20-filled";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentDismiss20Regular from "~icons/fluent/dismiss-20-regular";
	import {
		EXTENT,
		TERRAIN_SWATCH,
		clamp,
		commandCycleMinutes,
		hash32,
		orderEffects,
		sopFromStance,
		unitTypeMeta,
		type BattleMapModel,
		type BattleUnit,
		type Side,
		type SceneOrder,
		type SopStance,
		type WeGoOrder
	} from "#lib/tactical/index.js";

	interface Props {
		model: BattleMapModel;
		selectedKey: string | null;
		playing: boolean;
		speed: number;
		ourSide: Side;
		clock: string;
		turn: number;
		onorder: (key: string, order: SceneOrder) => void;
		onselect: (key: string | null) => void;
		onmode: (mode: "map" | "globe") => void;
	}

	let { model, selectedKey, playing, speed, ourSide, clock, turn, onorder, onselect, onmode }: Props = $props();

	const ORDERS: { id: SceneOrder; label: string; icon: typeof FluentNavigation20Filled }[] = [
		{ id: "move", label: "Move", icon: FluentNavigation20Filled },
		{ id: "fast", label: "Fast", icon: FluentFlash20Filled },
		{ id: "stop", label: "Stop", icon: FluentStop20Filled },
		{ id: "hold_fire", label: "Hold Fire", icon: FluentShield20Filled },
		{ id: "hunt", label: "Hunt", icon: FluentTarget20Filled },
		{ id: "garrison", label: "Garrison", icon: FluentLockClosed20Filled }
	];

	let wrap: HTMLDivElement;
	let canvas: HTMLCanvasElement;
	let miniCanvas: HTMLCanvasElement;
	let ctx: CanvasRenderingContext2D | null = null;
	let bgCanvas: HTMLCanvasElement | null = null;
	let W = 0;
	let H = 0;
	let dpr = 1;
	let mounted = false;
	let visible = true;
	let raf: number | null = null;
	let lastFrame = 0;
	let simTime = 0;
	let hiddenTab = false;
	let miniBase: HTMLCanvasElement | null = null;

	let showRoster = $state(false);
	let showFlags = $state(true);
	let showRequest = $state(true);
	let detailsOpen = $state(false);
	let airMission = $state(false);
	let sopStance = $state<SopStance>(untrack(() => (ourSide === "attacker" ? "substantial" : "moderate")));
	const reduced = prefersReducedMotion;

	const our = $derived(ourSide);
	const enemy: Side = $derived(our === "attacker" ? "defender" : "attacker");
	const sop = $derived(sopFromStance(sopStance));
	const commandCycle = $derived(commandCycleMinutes(ourSide, turn, model.env.seed, 30));
	const ourGround = $derived(our === "attacker" ? model.ground.attacker : model.ground.defender);
	const enemyGround = $derived(our === "attacker" ? model.ground.defender : model.ground.attacker);
	const ourUnits = $derived(model.units.filter((u) => u.side === our && !u.destroyed));
	const enemyUnits = $derived(model.units.filter((u) => u.side === enemy && !u.destroyed));
	const ourStrength = $derived(ourUnits.reduce((s, u) => s + u.strength, 0));
	const enemyStrength = $derived(enemyUnits.reduce((s, u) => s + u.strength, 0));
	const rp = $derived(Math.round(ourStrength / 10) + 140);
	const selected = $derived(
		model.units.find((u) => u.key === selectedKey) ??
			ourUnits[0] ??
			model.units.find((u) => u.side === "attacker") ??
			model.units[0] ??
			null
	);
	const flags = $derived(
		[...model.objectives].sort((a, b) => b.points - a.points || a.id.localeCompare(b.id)).slice(0, 4)
	);
	const ownedFlags = $derived(flags.filter((f) => f.owner === our).length);
	const airUnits = $derived(model.units.filter((u) => u.meta.symbol === "air" && !u.destroyed));
	const airfield = $derived(model.env.settlements.find((s) => s.kind === "airfield") ?? null);
	const combatIntensity = $derived.by(() => {
		const last = model.units.reduce((s, u) => s + (u.destroyed ? 1 : 0), 0);
		const damage = model.units.reduce((s, u) => s + Math.max(0, u.maxStrength - u.strength), 0);
		return Math.min(1, last * 0.25 + damage / 240 + (ourUnits.length + enemyUnits.length ? 0.35 : 0));
	});
	const statusText = $derived.by(() => {
		if (!selected) return "No unit";
		if (selected.destroyed) return "DESTROYED";
		const order = selected.sceneOrder ?? defaultOrder(selected);
		if (order === "hold_fire") return "HOLDING FIRE";
		if (order === "stop" || order === "garrison") return "HOLDING";
		if (order === "move" || order === "fast") return "MOVING";
		if (order === "hunt") return "ENGAGING";
		return "READY";
	});
	const statusTone = $derived(
		statusText === "ENGAGING" || statusText === "HOLDING FIRE"
			? "text-amber-300"
			: statusText === "DESTROYED"
				? "text-red-400"
				: statusText === "MOVING"
					? "text-sky-300"
					: "text-emerald-300"
	);
	const weapons = $derived(selected ? weaponsFor(selected) : []);
	const fireWeapons = $derived(
		playing && combatIntensity > 0 && statusText !== "HOLDING FIRE" && statusText !== "HOLDING"
	);
	const airLabel = $derived(airUnits[0]?.name ?? (airfield ? `${airfield.name} wing` : "No air wing on station"));
	const turnLabel = $derived(`TURN ${turn} / 24`);
	const quote = $derived.by(() => {
		if (!selected) return null;
		if (selected.destroyed) return `${selected.name}: “Unit destroyed.”`;
		if (combatIntensity > 0.4 && playing) return `${selected.name}: “Engaging — hold the line.”`;
		if (ourUnits.length === 0) return `${selected.name}: “Waiting for orders.”`;
		return null;
	});

	function defaultOrder(u: BattleUnit): SceneOrder {
		if (u.destroyed) return "stop";
		if (u.posture === "march") return "move";
		if (u.posture === "attack") return "hunt";
		if (u.posture === "reserve") return "stop";
		if (u.posture === "screen") return "hold_fire";
		return "garrison";
	}

	function orderActive(id: SceneOrder) {
		return selected ? (selected.sceneOrder ?? defaultOrder(selected)) === id : false;
	}

	function wegoOrderFor(order: SceneOrder): WeGoOrder {
		if (order === "move") return "move_deliberate";
		if (order === "fast") return "move_hasty";
		if (order === "stop" || order === "garrison") return "hold";
		if (order === "hold_fire") return "screen";
		return "hunt";
	}

	const selectedEffects = $derived(
		selected ? orderEffects(wegoOrderFor(selected.sceneOrder ?? defaultOrder(selected))) : null
	);

	function weaponsFor(u: BattleUnit): { name: string; status: string }[] {
		const sym = u.meta.symbol;
		const names: [string, string][] =
			sym === "armor"
				? [
						["120 mm main gun", "120 mm"],
						["7.62 mm coaxial MG", "7.62"]
					]
				: sym === "mechanized"
					? [
							["25 mm autocannon", "25 mm"],
							["7.62 mm coax MG", "7.62"]
						]
					: sym === "artillery"
						? [
								["155 mm howitzer", "155"],
								["12.7 mm MG", "12.7"]
							]
						: sym === "air_defence"
							? [
									["SAM launcher", "SAM"],
									["Search radar", "RDR"]
								]
							: sym === "air"
								? [
										["Air-to-ground missiles", "AGM"],
										["Gun pods", "30 mm"]
									]
								: [
										["Service rifle", "5.56"],
										["Squad MG", "7.62"]
									];
		return names.map(([name], i) => ({
			name,
			status: u.destroyed
				? "LOST"
				: (u.sceneOrder ?? defaultOrder(u)) === "hold_fire"
					? "HOLDING FIRE"
					: i === 0 && fireWeapons
						? "FIRING"
						: i === 1 && fireWeapons
							? "RELOADING"
							: "READY"
		}));
	}

	// ── Screen layout of units in the scene ─────────────────────────────────
	interface Placed {
		unit: BattleUnit;
		x: number;
		y: number;
		scale: number;
	}
	let placed: Placed[] = [];
	const burns: { x: number; y: number; side: Side }[] = [];

	function layoutUnits() {
		placed = [];
		burns.length = 0;
		const bySide: Record<Side, BattleUnit[]> = { attacker: [], defender: [] };
		for (const u of model.units) bySide[u.side].push(u);
		for (const side of ["attacker", "defender"] as const) {
			const list = bySide[side];
			const n = Math.max(1, list.length);
			list.forEach((u, i) => {
				const h = hash32(hash32(0x9e37, i + 1), u.key.length * 31 + i, side === "attacker" ? 17 : 53);
				const fx = ((h & 0xffff) / 0xffff - 0.5) * 0.28;
				const fy = (((h >>> 16) & 0xffff) / 0xffff - 0.5) * 0.24;
				const baseX = side === "attacker" ? 0.27 + (i / n) * 0.16 : 0.68 + (i / n) * 0.16;
				const baseY = side === "attacker" ? 0.66 + (i / n) * 0.16 : 0.47 + (i / n) * 0.14;
				const nx = clamp(baseX + fx, 0.1, 0.9);
				const ny = clamp(baseY + fy, 0.4, 0.86);
				placed.push({ unit: u, x: nx, y: ny, scale: 0.78 + (ny - 0.4) * 1.15 });
			});
		}
		placed.sort((a, b) => a.y - b.y);
		// Burning spots on the front between the lines.
		if (combatIntensity > 0.05) {
			burns.push({ x: 0.57, y: 0.55, side: "attacker" }, { x: 0.44, y: 0.68, side: "defender" });
		}
	}

	// ── Background scene (cached) ───────────────────────────────────────────
	function buildBackground() {
		const off = document.createElement("canvas");
		off.width = Math.max(1, Math.round(W * dpr));
		off.height = Math.max(1, Math.round(H * dpr));
		const c = off.getContext("2d")!;
		c.scale(dpr, dpr);
		const horizon = H * 0.3;

		// Hazy tropical sky.
		const sky = c.createLinearGradient(0, 0, 0, horizon + 20);
		sky.addColorStop(0, "#8eb5d2");
		sky.addColorStop(0.65, "#c3d8df");
		sky.addColorStop(1, "#e7ecdf");
		c.fillStyle = sky;
		c.fillRect(0, 0, W, horizon + 20);
		// Soft sun haze.
		const haze = c.createRadialGradient(W * 0.72, horizon * 0.35, 10, W * 0.72, horizon * 0.35, W * 0.4);
		haze.addColorStop(0, "rgba(255,246,214,0.55)");
		haze.addColorStop(1, "rgba(255,246,214,0)");
		c.fillStyle = haze;
		c.fillRect(0, 0, W, horizon + 10);

		// Distant ridge.
		c.fillStyle = "#7d9a80";
		c.beginPath();
		c.moveTo(0, horizon + 6);
		for (let i = 0; i <= 32; i++) {
			const u = i / 32;
			const y = horizon - 8 - Math.sin(u * 5.2 + 0.8) * 9 - Math.sin(u * 13) * 3;
			c.lineTo(u * W, y);
		}
		c.lineTo(W, horizon + 8);
		c.closePath();
		c.fill();
		c.fillStyle = "rgba(220,232,214,0.24)";
		c.fillRect(0, horizon - 2, W, 10);

		// Ground base.
		const ground = c.createLinearGradient(0, horizon, 0, H);
		ground.addColorStop(0, "#86ad68");
		ground.addColorStop(0.45, "#5f924c");
		ground.addColorStop(1, "#3c6b34");
		c.fillStyle = ground;
		c.fillRect(0, horizon, W, H - horizon);

		// Perspective field patches — painted into a vanishing fan.
		const vpX = W * 0.54;
		const vpY = horizon;
		const rows = 7;
		for (let r = 0; r < rows; r++) {
			const t0 = Math.pow(r / rows, 1.9);
			const t1 = Math.pow((r + 1) / rows, 1.9);
			const y0 = horizon + (H - horizon) * t0;
			const y1 = horizon + (H - horizon) * t1;
			const cols = 6;
			for (let col = 0; col < cols; col++) {
				const h = hash32(11, r, col, 0x51);
				if (h % 100 > 62) continue;
				// trapezoid between rays from vanishing point
				const spread0 = 0.2 + t0 * 1.15;
				const spread1 = 0.2 + t1 * 1.15;
				const a0 = (col / cols - 0.5) * 2;
				const a1 = ((col + 1) / cols - 0.5) * 2;
				const x00 = vpX + a0 * W * spread0;
				const x10 = vpX + a1 * W * spread0;
				const x01 = vpX + a0 * W * spread1;
				const x11 = vpX + a1 * W * spread1;
				const palette = ["#6c9c4c", "#86b15a", "#5a8b42", "#9cae5d", "#4f7f3c", "#a4b068"];
				c.fillStyle = palette[h % palette.length]!;
				c.globalAlpha = 0.6;
				c.beginPath();
				c.moveTo(x00, y0);
				c.lineTo(x10, y0);
				c.lineTo(x11, y1);
				c.lineTo(x01, y1);
				c.closePath();
				c.fill();
				// Crop rows texture.
				if (r > 1 && r < 6) {
					c.globalAlpha = 0.16;
					c.strokeStyle = "#243f1f";
					c.lineWidth = 1;
					for (let k = 1; k < 5; k++) {
						const yk = y0 + ((y1 - y0) * k) / 5;
						const sk = 0.2 + (t0 + ((t1 - t0) * k) / 5) * 1.15;
						c.beginPath();
						c.moveTo(vpX + a0 * W * sk, yk);
						c.lineTo(vpX + a1 * W * sk, yk);
						c.stroke();
					}
				}
				c.globalAlpha = 1;
			}
		}

		// River band on the right, catching the sky.
		c.save();
		c.beginPath();
		c.moveTo(W * 0.68, horizon + 20);
		c.bezierCurveTo(W * 0.6, H * 0.42, W * 0.78, H * 0.5, W * 0.64, H * 0.62);
		c.bezierCurveTo(W * 0.56, H * 0.7, W * 0.72, H * 0.8, W * 0.68, H * 0.88);
		c.lineTo(W * 0.78, H * 0.88);
		c.bezierCurveTo(W * 0.82, H * 0.78, W * 0.68, H * 0.7, W * 0.76, H * 0.62);
		c.bezierCurveTo(W * 0.88, H * 0.5, W * 0.72, H * 0.44, W * 0.8, horizon + 20);
		c.closePath();
		c.fillStyle = "#5d8ea3";
		c.fill();
		c.strokeStyle = "rgba(210,232,238,0.45)";
		c.lineWidth = 1.5;
		for (let i = 0; i < 5; i++) {
			const yy = horizon + 40 + i * (H * 0.09);
			c.beginPath();
			c.moveTo(W * (0.63 + i * 0.015), yy);
			c.lineTo(W * (0.7 + i * 0.03), yy + 4);
			c.stroke();
		}
		c.restore();

		// Dirt road sweeping from the foreground to the village.
		c.save();
		c.fillStyle = "#b7a07b";
		c.beginPath();
		c.moveTo(W * 0.16, H);
		c.lineTo(W * 0.36, H);
		c.bezierCurveTo(W * 0.44, H * 0.74, W * 0.49, H * 0.56, W * 0.53, horizon + 16);
		c.lineTo(W * 0.555, horizon + 16);
		c.bezierCurveTo(W * 0.52, H * 0.55, W * 0.49, H * 0.74, W * 0.47, H);
		c.closePath();
		c.fill();
		c.strokeStyle = "rgba(120,102,74,0.55)";
		c.lineWidth = 1.2;
		for (const off of [0.18, 0.32]) {
			c.beginPath();
			c.moveTo(W * (0.16 + off * 0.3) + 4, H);
			c.bezierCurveTo(W * (0.38 + off * 0.12), H * 0.74, W * (0.48 + off * 0.05), H * 0.55, W * 0.54, horizon + 18);
			c.stroke();
		}
		c.restore();

		// Village houses and trees along the middle band.
		const houses = [
			{ x: 0.2, y: 0.5, s: 1.1, roof: "#b55b3e" },
			{ x: 0.3, y: 0.44, s: 0.75, roof: "#8d8f92" },
			{ x: 0.4, y: 0.5, s: 0.95, roof: "#c06a45" },
			{ x: 0.63, y: 0.43, s: 0.85, roof: "#8d8f92" },
			{ x: 0.76, y: 0.48, s: 1.05, roof: "#a9503a" },
			{ x: 0.86, y: 0.56, s: 1.2, roof: "#8a8d90" },
			{ x: 0.12, y: 0.62, s: 1.35, roof: "#b05f43" }
		];
		for (const h of houses) {
			const baseW = 74 * h.s * (0.55 + h.y * 0.65);
			const baseH = 40 * h.s * (0.5 + h.y * 0.7);
			const hx = W * h.x;
			const hy = H * h.y;
			// Shadow.
			c.fillStyle = "rgba(20,35,20,0.25)";
			c.beginPath();
			c.ellipse(hx + baseW * 0.3, hy + baseH * 0.15, baseW * 0.8, baseH * 0.28, 0.1, 0, Math.PI * 2);
			c.fill();
			// Walls.
			c.fillStyle = "#d9cdb8";
			c.fillRect(hx - baseW * 0.5, hy - baseH * 0.45, baseW, baseH);
			c.fillStyle = "#b8ab93";
			c.beginPath();
			c.moveTo(hx + baseW * 0.5, hy - baseH * 0.45);
			c.lineTo(hx + baseW * 0.72, hy - baseH * 0.58);
			c.lineTo(hx + baseW * 0.72, hy + baseH * 0.3);
			c.lineTo(hx + baseW * 0.5, hy + baseH * 0.55);
			c.closePath();
			c.fill();
			// Windows.
			c.fillStyle = "#46555c";
			for (let wx = 0; wx < 2; wx++) {
				for (let wy = 0; wy < 2; wy++) {
					c.fillRect(
						hx - baseW * 0.32 + wx * baseW * 0.42,
						hy - baseH * 0.26 + wy * baseH * 0.36,
						baseW * 0.17,
						baseH * 0.2
					);
				}
			}
			// Pitched roof.
			c.fillStyle = h.roof;
			c.beginPath();
			c.moveTo(hx - baseW * 0.58, hy - baseH * 0.45);
			c.lineTo(hx + baseW * 0.02, hy - baseH * 1.04);
			c.lineTo(hx + baseW * 0.62, hy - baseH * 0.45);
			c.closePath();
			c.fill();
			c.fillStyle = "rgba(255,255,255,0.14)";
			c.beginPath();
			c.moveTo(hx - baseW * 0.58, hy - baseH * 0.45);
			c.lineTo(hx + baseW * 0.02, hy - baseH * 1.04);
			c.lineTo(hx + baseW * 0.02, hy - baseH * 0.45);
			c.closePath();
			c.fill();
		}

		// Trees and palms.
		const trees = [
			{ x: 0.08, y: 0.52, s: 1.0, palm: true },
			{ x: 0.25, y: 0.58, s: 1.15, palm: false },
			{ x: 0.36, y: 0.48, s: 0.75, palm: true },
			{ x: 0.52, y: 0.52, s: 0.85, palm: false },
			{ x: 0.59, y: 0.64, s: 1.3, palm: true },
			{ x: 0.9, y: 0.46, s: 0.8, palm: true },
			{ x: 0.72, y: 0.7, s: 1.25, palm: false },
			{ x: 0.05, y: 0.74, s: 1.5, palm: true }
		];
		for (const tree of trees) {
			const tx = W * tree.x;
			const ty = H * tree.y;
			const s = tree.s * (0.7 + tree.y * 0.5);
			c.fillStyle = "rgba(18,32,18,0.26)";
			c.beginPath();
			c.ellipse(tx + 14 * s, ty + 4 * s, 22 * s, 6 * s, 0.1, 0, Math.PI * 2);
			c.fill();
			if (tree.palm) {
				c.strokeStyle = "#7a6546";
				c.lineWidth = 4 * s;
				c.beginPath();
				c.moveTo(tx, ty);
				c.quadraticCurveTo(tx + 4 * s, ty - 28 * s, tx + 1 * s, ty - 54 * s);
				c.stroke();
				c.fillStyle = "#3f7038";
				for (let k = 0; k < 7; k++) {
					const a = -Math.PI * 0.95 + (k / 6) * Math.PI * 0.9;
					c.beginPath();
					c.ellipse(
						tx + Math.cos(a) * 22 * s,
						ty - 54 * s + Math.sin(a) * 15 * s + 6 * s,
						18 * s,
						5 * s,
						a + 0.15,
						0,
						Math.PI * 2
					);
					c.fill();
				}
			} else {
				c.fillStyle = "#6d5940";
				c.fillRect(tx - 2.5 * s, ty - 26 * s, 5 * s, 26 * s);
				const blob = ["#376432", "#44763a", "#2f5a2c"];
				for (let k = 0; k < 4; k++) {
					c.fillStyle = blob[k % blob.length]!;
					c.beginPath();
					c.arc(tx + (k - 1.5) * 9 * s, ty - 40 * s - (k % 2) * 9 * s, 15 * s, 0, Math.PI * 2);
					c.fill();
				}
			}
		}

		// Vignette for readable HUD edges.
		const vig = c.createRadialGradient(W / 2, H * 0.55, Math.min(W, H) * 0.25, W / 2, H / 2, Math.max(W, H) * 0.72);
		vig.addColorStop(0, "rgba(0,0,0,0)");
		vig.addColorStop(1, "rgba(4,12,8,0.42)");
		c.fillStyle = vig;
		c.fillRect(0, 0, W, H);
		bgCanvas = off;
	}

	// ── Frame drawing ───────────────────────────────────────────────────────
	let unitHits: { x: number; y: number; r: number; key: string }[] = [];
	let hoveredKey: string | null = null;

	function drawUnit(c: CanvasRenderingContext2D, p: Placed, t: number) {
		const u = p.unit;
		const x = p.x * W;
		const y = p.y * H;
		const s = p.scale * (H / 560);
		if (u.destroyed) {
			// Wreck: dark hull and smoke wisp.
			c.fillStyle = "rgba(24,24,24,0.72)";
			c.beginPath();
			c.ellipse(x, y, 26 * s, 8 * s, 0.05, 0, Math.PI * 2);
			c.fill();
			c.fillStyle = "rgba(40,40,40,0.55)";
			for (let i = 0; i < 3; i++) {
				const ph = (((t * 0.08 + i / 3) % 1) + 1) % 1;
				c.beginPath();
				c.arc(x + ph * 26 * s, y - 8 * s - ph * 48 * s, (4 + ph * 14) * s, 0, Math.PI * 2);
				c.fill();
			}
			return;
		}
		const sym = u.meta.symbol;
		const vehicle = ["armor", "mechanized", "artillery", "air_defence"].includes(sym);
		const selectedU = u.key === selected?.key;
		const isOurs = u.side === our;

		// Ground shadow.
		c.fillStyle = "rgba(16,30,16,0.34)";
		c.beginPath();
		c.ellipse(x + 5 * s, y + 5 * s, (vehicle ? 32 : 20) * s, (vehicle ? 9 : 7) * s, 0.08, 0, Math.PI * 2);
		c.fill();

		// Selection box on the ground (like a squad marker).
		if (selectedU) {
			const pulse = reduced.current ? 0 : Math.sin(t * 3.2) * 0.5 + 0.5;
			const bw = 66 * s;
			const bh = 30 * s;
			c.save();
			c.translate(x, y + 4 * s);
			c.strokeStyle = `rgba(56,189,248,${0.75 + pulse * 0.25})`;
			c.lineWidth = 2.4 * s;
			c.shadowColor = "rgba(56,189,248,0.8)";
			c.shadowBlur = 8 + pulse * 6;
			c.beginPath();
			c.roundRect(-bw / 2, -bh / 2, bw, bh, 5 * s);
			c.stroke();
			c.restore();
		} else if (hoveredKey === u.key) {
			c.save();
			c.strokeStyle = "rgba(255,255,255,0.55)";
			c.lineWidth = 1.4 * s;
			c.beginPath();
			c.ellipse(x, y + 3 * s, (vehicle ? 34 : 22) * s, (vehicle ? 12 : 9) * s, 0.05, 0, Math.PI * 2);
			c.stroke();
			c.restore();
		}

		// Silhouettes.
		if (vehicle) {
			const bodyW = (sym === "artillery" ? 52 : 48) * s;
			const bodyH = 16 * s;
			c.fillStyle = isOurs ? "#2d4a32" : "#4a3a2c";
			c.beginPath();
			c.roundRect(x - bodyW / 2, y - bodyH - 2 * s, bodyW, bodyH, 3 * s);
			c.fill();
			c.fillStyle = isOurs ? "#3d6342" : "#64503a";
			c.beginPath();
			c.roundRect(x - bodyW * 0.26, y - bodyH - 11 * s, bodyW * 0.52, 11 * s, 3 * s);
			c.fill();
			c.fillStyle = "#1d2b1e";
			c.fillRect(x - bodyW * 0.48, y - 4 * s, bodyW * 0.96, 5 * s);
			c.strokeStyle = isOurs ? "#3d6342" : "#64503a";
			c.lineWidth = 3.2 * s;
			c.beginPath();
			c.moveTo(x + (sym === "artillery" ? bodyW * 0.18 : bodyW * 0.46), y - bodyH - 6 * s);
			c.lineTo(x + bodyW * (sym === "artillery" ? 0.72 : 0.95), y - bodyH - 9 * s);
			c.stroke();
		} else {
			// Squad of tiny riflemen.
			const figures = 4;
			for (let i = 0; i < figures; i++) {
				const fx = x - 17 * s + i * 11 * s + ((i % 2) * 3 - 1.5) * s;
				const fy = y - (i % 2) * 2.5 * s;
				c.fillStyle = isOurs ? "#263f2a" : "#463628";
				c.beginPath();
				c.ellipse(fx, fy - 8 * s, 3.4 * s, 5.6 * s, 0, 0, Math.PI * 2);
				c.fill();
				c.beginPath();
				c.arc(fx, fy - 16 * s, 2.7 * s, 0, Math.PI * 2);
				c.fill();
				c.strokeStyle = "#1b2a1c";
				c.lineWidth = 1.2 * s;
				c.beginPath();
				c.moveTo(fx + 1.5 * s, fy - 11 * s);
				c.lineTo(fx + 7 * s, fy - 13 * s);
				c.stroke();
			}
		}

		// Floating NATO badge.
		const by = y - (vehicle ? 46 : 38) * s;
		const bw = 20 * s;
		const bh = 13 * s;
		c.save();
		c.translate(x, by);
		c.fillStyle = isOurs ? "#3b82c4" : "#c0392b";
		c.strokeStyle = isOurs ? "#e0f2fe" : "#fee2e2";
		c.lineWidth = 1.5 * s;
		c.beginPath();
		if (u.side === "attacker") {
			const r = 9.5 * s;
			c.moveTo(0, -r);
			c.lineTo(r, 0);
			c.lineTo(0, r);
			c.lineTo(-r, 0);
			c.closePath();
		} else {
			c.roundRect(-bw / 2, -bh / 2, bw, bh, 2 * s);
		}
		c.fill();
		c.stroke();
		// Inner symbol.
		c.strokeStyle = "#ffffff";
		c.fillStyle = "#ffffff";
		c.lineWidth = 1.2 * s;
		if (sym === "armor") {
			c.beginPath();
			c.ellipse(0, 0, 5.2 * s, 3.2 * s, 0, 0, Math.PI * 2);
			c.stroke();
		} else if (sym === "artillery") {
			c.beginPath();
			c.arc(0, 0, 2.2 * s, 0, Math.PI * 2);
			c.fill();
		} else if (sym === "mechanized") {
			c.beginPath();
			c.moveTo(-4.5 * s, -3 * s);
			c.lineTo(4.5 * s, 3 * s);
			c.moveTo(-4.5 * s, 3 * s);
			c.lineTo(4.5 * s, -3 * s);
			c.stroke();
		} else if (sym === "air") {
			c.beginPath();
			c.moveTo(-5 * s, -2.5 * s);
			c.lineTo(5 * s, 2.5 * s);
			c.moveTo(-5 * s, 2.5 * s);
			c.lineTo(5 * s, -2.5 * s);
			c.stroke();
		} else {
			c.beginPath();
			c.moveTo(-4.5 * s, -3.2 * s);
			c.lineTo(4.5 * s, 3.2 * s);
			c.moveTo(-4.5 * s, 3.2 * s);
			c.lineTo(4.5 * s, -3.2 * s);
			c.stroke();
		}
		// Strength pips under the badge.
		const pipW = 3 * s;
		for (let i = 0; i < 5; i++) {
			c.fillStyle = i < u.pips ? (isOurs ? "#67e8f9" : "#fca5a5") : "rgba(15,23,42,0.55)";
			c.fillRect(-12.5 * s + i * 5 * s, 12 * s, pipW, 2.6 * s);
		}
		if (selectedU) {
			c.font = `700 ${10.5 * s}px "IBM Plex Sans", system-ui, sans-serif`;
			c.textAlign = "center";
			c.textBaseline = "middle";
			const label = u.name.length > 22 ? `${u.name.slice(0, 21)}…` : u.name;
			const tw = c.measureText(label).width + 10 * s;
			c.fillStyle = "rgba(8,15,28,0.84)";
			c.beginPath();
			c.roundRect(-tw / 2, -28 * s, tw, 15 * s, 3 * s);
			c.fill();
			c.fillStyle = "#e0f2fe";
			c.fillText(label, 0, -20.2 * s);
		}
		c.restore();

		unitHits.push({ x, y: y - 10 * s, r: 30 * s, key: u.key });
	}

	function drawFrame(t: number) {
		const c = ctx;
		if (!c || !W || !H) return;
		c.setTransform(dpr, 0, 0, dpr, 0, 0);
		if (bgCanvas) c.drawImage(bgCanvas, 0, 0, W, H);
		else {
			c.fillStyle = "#5f924c";
			c.fillRect(0, 0, W, H);
		}

		// Smoke and fire at the front.
		if (burns.length && combatIntensity > 0.05) {
			for (let bi = 0; bi < burns.length; bi++) {
				const burn = burns[bi]!;
				const bx = burn.x * W;
				const by = burn.y * H;
				// Smoke column.
				for (let i = 0; i < 16; i++) {
					const ph = (((t * 0.075 + i / 16 + bi * 0.37) % 1) + 1) % 1;
					const px = bx + Math.sin(i * 2.1 + ph * 4.6 + bi) * 34 * ph + ph * 26;
					const py = by - ph * H * 0.34;
					const r = (10 + ph * 46) * (H / 600);
					c.globalAlpha = 0.3 * Math.min(1, ph * 5) * (1 - ph) * combatIntensity;
					c.fillStyle = i % 3 === 0 ? "#2f3338" : "#5b5f63";
					c.beginPath();
					c.arc(px, py, r, 0, Math.PI * 2);
					c.fill();
				}
				c.globalAlpha = 1;
				// Flames.
				for (let f = 0; f < 5; f++) {
					const fl = Math.sin(t * 11 + f * 2.4 + bi) * 0.5 + 0.5;
					c.fillStyle = f < 2 ? "#fbbf24" : "#ea580c";
					c.globalAlpha = 0.7 + fl * 0.25;
					c.beginPath();
					c.ellipse(
						bx + (f - 2) * 10 * (H / 600),
						by - fl * 14,
						(7 + fl * 5) * (H / 600),
						(12 + fl * 12) * (H / 600),
						0,
						0,
						Math.PI * 2
					);
					c.fill();
				}
				c.globalAlpha = 1;
			}
		}

		// Tracers between the two sides while playing.
		if (playing && combatIntensity > 0.15 && !reduced.current) {
			const fromUnits = placed.filter((p) => p.unit.side === "attacker" && !p.unit.destroyed);
			const toUnits = placed.filter((p) => p.unit.side === "defender" && !p.unit.destroyed);
			if (fromUnits.length && toUnits.length) {
				for (let k = 0; k < 3; k++) {
					const period = 1.45 + k * 0.41;
					const phase = ((t + k * 0.37) % period) / period;
					if (phase > 0.16) continue;
					const a = fromUnits[k % fromUnits.length]!;
					const b = toUnits[(k * 2 + 1) % toUnits.length]!;
					const ax = a.x * W;
					const ay = a.y * H - 14;
					const bx = b.x * W;
					const by = b.y * H - 12;
					const u = phase / 0.16;
					const x0 = ax + (bx - ax) * (u * 0.55);
					const y0 = ay + (by - ay) * (u * 0.55) - Math.sin(u * Math.PI) * 12;
					const x1 = ax + (bx - ax) * Math.min(1, u * 0.55 + 0.28);
					const y1 =
						ay + (by - ay) * Math.min(1, u * 0.55 + 0.28) - Math.sin(Math.min(1, u * 0.55 + 0.28) * Math.PI) * 12;
					c.save();
					c.strokeStyle = "rgba(253, 230, 138, 0.9)";
					c.shadowColor = "#fbbf24";
					c.shadowBlur = 8;
					c.lineWidth = 1.7;
					c.beginPath();
					c.moveTo(x0, y0);
					c.lineTo(x1, y1);
					c.stroke();
					c.restore();
				}
			}
		}

		unitHits = [];
		for (const p of placed) drawUnit(c, p, t);
	}

	function wantsAnimation() {
		return mounted && visible && !hiddenTab && playing && !reduced.current;
	}

	function stopLoop() {
		if (raf != null) cancelAnimationFrame(raf);
		raf = null;
		lastFrame = 0;
	}

	function frame(now: number) {
		raf = null;
		if (!wantsAnimation()) {
			drawFrame(simTime);
			return;
		}
		const dt = lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 0.016;
		lastFrame = now;
		simTime += dt * speed;
		drawFrame(simTime);
		raf = requestAnimationFrame(frame);
	}

	/** Start or stop the frame loop to match the current playback/visibility state. */
	function syncLoop() {
		if (!mounted) return;
		if (wantsAnimation()) {
			if (raf == null) {
				lastFrame = 0;
				raf = requestAnimationFrame(frame);
			}
		} else {
			stopLoop();
			drawFrame(simTime);
		}
	}

	// ── Minimap (terrain/roads base is cached; units + selection overlay each change) ──
	function buildMinimapBase() {
		if (!miniCanvas) return;
		const mw = miniCanvas.width;
		const mh = miniCanvas.height;
		if (!miniBase) {
			miniBase = document.createElement("canvas");
			miniBase.width = mw;
			miniBase.height = mh;
		}
		const c = miniBase.getContext("2d");
		if (!c) return;
		const scaleX = mw / (EXTENT.halfW * 2);
		const scaleY = mh / (EXTENT.halfH * 2);
		const mx = (x: number) => (x + EXTENT.halfW) * scaleX;
		const my = (y: number) => (y + EXTENT.halfH) * scaleY;
		c.clearRect(0, 0, mw, mh);
		c.fillStyle = "#dbe3cf";
		c.fillRect(0, 0, mw, mh);
		const grid = model.env.grid;
		const cw = grid.cellW * scaleX + 0.5;
		const ch = grid.cellH * scaleY + 0.5;
		for (const cell of grid.cells) {
			if (cell.cls === "clear") continue;
			c.fillStyle = TERRAIN_SWATCH[cell.cls];
			c.globalAlpha = 0.72;
			c.fillRect(mx(cell.x - grid.cellW / 2), my(cell.y - grid.cellH / 2), cw, ch);
		}
		c.globalAlpha = 1;
		c.strokeStyle = "#4c86bd";
		c.lineWidth = 1.2;
		for (const river of model.env.rivers) {
			c.beginPath();
			c.moveTo(mx(river.points[0]!.x), my(river.points[0]!.y));
			for (let i = 1; i < river.points.length; i++) c.lineTo(mx(river.points[i]!.x), my(river.points[i]!.y));
			c.stroke();
		}
		c.strokeStyle = "rgba(100,116,139,0.55)";
		c.lineWidth = 0.7;
		for (const edge of model.env.network.edges) {
			c.beginPath();
			c.moveTo(mx(edge.points[0]!.x), my(edge.points[0]!.y));
			for (let i = 1; i < edge.points.length; i++) c.lineTo(mx(edge.points[i]!.x), my(edge.points[i]!.y));
			c.stroke();
		}
		for (const o of model.objectives) {
			c.fillStyle = o.owner === our ? "#0ea5e9" : o.owner === enemy ? "#ef4444" : "#f59e0b";
			c.fillRect(mx(o.point.x) - 1.5, my(o.point.y) - 1.5, 3, 3);
		}
	}

	function drawMinimap() {
		const c = miniCanvas?.getContext("2d");
		if (!c || !miniCanvas) return;
		const mw = miniCanvas.width;
		const mh = miniCanvas.height;
		const scaleX = mw / (EXTENT.halfW * 2);
		const scaleY = mh / (EXTENT.halfH * 2);
		const mx = (x: number) => (x + EXTENT.halfW) * scaleX;
		const my = (y: number) => (y + EXTENT.halfH) * scaleY;
		c.clearRect(0, 0, mw, mh);
		if (miniBase) c.drawImage(miniBase, 0, 0);
		for (const u of model.units) {
			if (u.destroyed) continue;
			const sel = u.key === selected?.key;
			c.fillStyle = u.side === "attacker" ? "#ef6a6a" : "#38bdf8";
			c.strokeStyle = sel ? "#ffffff" : "rgba(15,23,42,0.7)";
			c.lineWidth = sel ? 1.6 : 0.8;
			c.beginPath();
			c.arc(mx(u.position.x), my(u.position.y), sel ? 3.4 : 2.4, 0, Math.PI * 2);
			c.fill();
			c.stroke();
		}
	}

	function onMiniClick(event: MouseEvent) {
		const c = miniCanvas;
		if (!c) return;
		const rect = c.getBoundingClientRect();
		const px = ((event.clientX - rect.left) / rect.width) * (EXTENT.halfW * 2) - EXTENT.halfW;
		const py = ((event.clientY - rect.top) / rect.height) * (EXTENT.halfH * 2) - EXTENT.halfH;
		let best: BattleUnit | null = null;
		let bestD = 14;
		for (const u of model.units) {
			if (u.destroyed) continue;
			const d = Math.hypot(u.position.x - px, u.position.y - py);
			if (d < bestD) {
				bestD = d;
				best = u;
			}
		}
		if (best) onselect(best.key);
	}

	// ── Input on the scene ──────────────────────────────────────────────────
	function onSceneClick(event: MouseEvent) {
		const rect = canvas.getBoundingClientRect();
		const x = event.clientX - rect.left;
		const y = event.clientY - rect.top;
		let best: string | null = null;
		let bestD = Infinity;
		for (const hit of unitHits) {
			const d = Math.hypot(hit.x - x, hit.y - y);
			if (d <= hit.r && d < bestD) {
				bestD = d;
				best = hit.key;
			}
		}
		if (best) onselect(best);
	}

	function onSceneMove(event: PointerEvent) {
		const rect = canvas.getBoundingClientRect();
		const x = event.clientX - rect.left;
		const y = event.clientY - rect.top;
		let best: string | null = null;
		let bestD = Infinity;
		for (const hit of unitHits) {
			const d = Math.hypot(hit.x - x, hit.y - y);
			if (d <= hit.r && d < bestD) {
				bestD = d;
				best = hit.key;
			}
		}
		if (best !== hoveredKey) {
			hoveredKey = best;
			canvas.style.cursor = best ? "pointer" : "default";
			if (!wantsAnimation()) drawFrame(simTime);
		}
	}

	onMount(() => {
		ctx = canvas.getContext("2d", { alpha: false });
		mounted = true;
		layoutUnits();
		buildMinimapBase();
		drawMinimap();
		const resize = () => {
			const rect = wrap.getBoundingClientRect();
			W = Math.max(1, rect.width);
			H = Math.max(1, rect.height);
			dpr = Math.min(1.5, window.devicePixelRatio || 1);
			canvas.width = Math.round(W * dpr);
			canvas.height = Math.round(H * dpr);
			buildBackground();
			layoutUnits();
			buildMinimapBase();
			drawMinimap();
			drawFrame(simTime);
		};
		const ro = new ResizeObserver(resize);
		ro.observe(wrap);
		resize();

		const io = new IntersectionObserver(
			(entries) => {
				visible = entries.some((e) => e.isIntersecting);
				syncLoop();
			},
			{ threshold: 0.05 }
		);
		io.observe(wrap);
		const onVis = () => {
			hiddenTab = document.hidden;
			syncLoop();
		};
		hiddenTab = document.hidden;
		document.addEventListener("visibilitychange", onVis);
		syncLoop();

		return () => {
			mounted = false;
			ro.disconnect();
			io.disconnect();
			document.removeEventListener("visibilitychange", onVis);
			stopLoop();
			if (bgCanvas) {
				bgCanvas.width = 1;
				bgCanvas.height = 1;
				bgCanvas = null;
			}
			if (miniBase) {
				miniBase.width = 1;
				miniBase.height = 1;
				miniBase = null;
			}
		};
	});

	// Model changes rebuild the scene + the cached minimap base.
	$effect(() => {
		void model;
		if (!mounted) return;
		layoutUnits();
		buildMinimapBase();
		drawMinimap();
		syncLoop();
	});

	// Selection only updates the minimap overlay and redraws the scene.
	$effect(() => {
		void selectedKey;
		if (!mounted) return;
		drawMinimap();
		syncLoop();
	});

	// Playback / speed / reduced-motion changes start or stop the frame loop.
	$effect(() => {
		void playing;
		void speed;
		void reduced.current;
		if (!mounted) return;
		syncLoop();
	});
</script>

<div bind:this={wrap} class="relative h-full w-full overflow-hidden bg-[#3c6b34]">
	<canvas
		bind:this={canvas}
		class="absolute inset-0 h-full w-full touch-none select-none"
		aria-label="Tactical squad view of the battle. Click a squad to select it and give orders."
		onclick={onSceneClick}
		onpointermove={onSceneMove}
		onpointerleave={() => (hoveredKey = null)}
	></canvas>

	<!-- Top-left plate and tabs -->
	<div class="absolute top-2 left-2 z-10 w-[min(250px,46%)] space-y-1.5">
		<div class="rounded-sm border border-sky-200/20 bg-slate-950/80 p-2 backdrop-blur">
			<div class="flex items-center gap-2">
				<span
					class="grid size-6 shrink-0 place-items-center rounded-sm bg-sky-500/90 text-[10px] font-black text-slate-950"
				>
					{our === "attacker" ? "ATK" : "DEF"}
				</span>
				<div class="min-w-0">
					<p class="truncate text-[11px] font-bold uppercase tracking-wide text-slate-100">
						{our === "attacker" ? "Attackers" : "Defenders"} · {model.env.geo.regionName}
					</p>
					<p class="font-mono text-[9px] uppercase tracking-[0.14em] text-sky-200/70">{turnLabel} · {clock}</p>
					<p class="font-mono text-[8px] uppercase tracking-[0.1em] text-slate-400">
						Next orders in {commandCycle}m · SOP {sopStance.replace("_", " ")}
					</p>
				</div>
			</div>
			<div class="mt-2 grid grid-cols-3 gap-1 text-[10px] font-semibold uppercase tracking-wide">
				<button
					type="button"
					class="rounded-sm border border-sky-200/15 px-1.5 py-1 text-slate-300 transition hover:bg-slate-800 {showRoster
						? 'bg-sky-500/20 text-sky-100'
						: ''}"
					onclick={() => (showRoster = !showRoster)}
				>
					Roster
				</button>
				<button
					type="button"
					class="rounded-sm border border-sky-200/15 px-1.5 py-1 text-slate-300 transition hover:bg-slate-800"
					onclick={() => onmode("map")}
				>
					Map
				</button>
				<button
					type="button"
					class="rounded-sm border border-sky-200/15 px-1.5 py-1 text-slate-300 transition hover:bg-slate-800"
					onclick={() => onmode("globe")}
				>
					Command
				</button>
			</div>
		</div>

		<!-- Objectives -->
		<div class="rounded-sm border border-sky-200/20 bg-slate-950/80 backdrop-blur">
			<button
				type="button"
				class="flex w-full items-center justify-between px-2 py-1.5 text-left"
				onclick={() => (showFlags = !showFlags)}
			>
				<span class="font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-sky-100"> Take every flag </span>
				<span class="flex items-center gap-1.5 font-mono text-[10px] text-slate-300">
					{ownedFlags}/{flags.length}
					<span class="rounded-sm border border-sky-200/20 px-1 text-[8px]">{showFlags ? "HIDE" : "SHOW"}</span>
				</span>
			</button>
			{#if showFlags}
				<ul class="space-y-0.5 border-t border-sky-200/10 px-2 py-1.5">
					{#each flags as f (f.id)}
						<li class="flex items-center gap-1.5 text-[10px]">
							<FluentFlag20Filled
								class="size-3 shrink-0 {f.owner === our
									? 'text-sky-300'
									: f.owner === enemy
										? 'text-red-400'
										: f.owner === 'contested'
											? 'text-amber-300'
											: 'text-slate-500'}"
							/>
							<span class="min-w-0 flex-1 truncate text-slate-200">{f.name}</span>
							<span
								class="font-mono text-[9px] uppercase {f.owner === our
									? 'text-sky-300'
									: f.owner === enemy
										? 'text-red-400'
										: f.owner === 'contested'
											? 'text-amber-300'
											: 'text-slate-400'}"
							>
								{f.owner === our
									? "OURS"
									: f.owner === enemy
										? "ENEMY"
										: f.owner === "contested"
											? "CONTESTED"
											: "NEUTRAL"}
							</span>
							<span class="w-7 text-right font-mono text-[9px] text-slate-400">+{f.points}</span>
						</li>
					{/each}
				</ul>
			{/if}
		</div>

		{#if quote}
			<p
				class="rounded-sm border border-sky-200/15 bg-slate-950/75 px-2 py-1 text-[10px] italic text-slate-300 backdrop-blur"
			>
				{quote}
			</p>
		{/if}
	</div>

	<!-- Top-centre ground / time / enemy bar -->
	<div
		class="absolute top-2 right-2 z-10 w-[min(360px,45%)] lg:left-1/2 lg:right-auto lg:w-[min(380px,42%)] lg:-translate-x-1/2"
	>
		<div class="rounded-sm border border-sky-200/20 bg-slate-950/82 px-3 py-1.5 backdrop-blur">
			<div class="grid grid-cols-3 items-center text-center">
				<div>
					<p class="font-mono text-[8px] uppercase tracking-[0.14em] text-sky-300/80">Our ground</p>
					<p class="font-mono text-sm font-bold text-sky-200">{ourGround}%</p>
				</div>
				<div class="border-x border-sky-200/10 px-2">
					<p class="font-mono text-[8px] uppercase tracking-[0.14em] text-slate-400">Remaining</p>
					<p class="font-mono text-sm font-bold text-slate-100">{clock}</p>
				</div>
				<div>
					<p class="font-mono text-[8px] uppercase tracking-[0.14em] text-red-300/80">Enemy</p>
					<p class="font-mono text-sm font-bold text-red-300">{enemyGround}%</p>
				</div>
			</div>
			<div class="mt-1 flex h-1.5 overflow-hidden rounded-full bg-slate-800">
				<div class="h-full bg-sky-400 transition-[width] duration-500" style:width="{ourGround}%"></div>
				<div class="h-full flex-1 bg-red-400/90 transition-all duration-500"></div>
			</div>
			<div class="mt-1 flex items-center justify-center gap-2 font-mono text-[9px] text-slate-300">
				{#each flags as f (f.id)}
					<span
						class="flex items-center gap-0.5 {f.owner === our
							? 'text-sky-300'
							: f.owner === enemy
								? 'text-red-300'
								: 'text-amber-300'}"
					>
						<FluentFlag20Filled class="size-2.5" />+{f.points}
					</span>
				{/each}
				<span class="text-slate-500">· cycle {commandCycle}m</span>
			</div>
		</div>
	</div>

	<!-- Minimap -->
	<div
		class="absolute top-2 right-2 z-10 hidden w-[190px] rounded-sm border border-sky-200/20 bg-slate-950/85 p-1.5 backdrop-blur lg:block"
	>
		<canvas
			bind:this={miniCanvas}
			width="360"
			height="250"
			class="block h-auto w-full cursor-crosshair rounded-[2px]"
			aria-label="Tactical minimap. Click a marker to select it."
			onclick={onMiniClick}
		></canvas>
		<div
			class="mt-1 flex items-center justify-between px-0.5 font-mono text-[8px] uppercase tracking-[0.12em] text-slate-400"
		>
			<span>Battle sector</span>
			<span class="text-sky-300/80">55 × 38 km</span>
		</div>
	</div>

	<!-- Roster popover -->
	{#if showRoster}
		<div
			class="absolute top-[132px] left-2 z-20 max-h-[46%] w-[260px] overflow-y-auto rounded-sm border border-sky-200/20 bg-slate-950/92 p-2 backdrop-blur"
		>
			<div class="mb-1 flex items-center justify-between">
				<span class="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-sky-100">Roster</span>
				<button
					type="button"
					class="text-slate-400 hover:text-slate-100"
					aria-label="Close roster"
					onclick={() => (showRoster = false)}
				>
					<FluentDismiss20Regular class="size-4" />
				</button>
			</div>
			{#each model.units as u (u.key)}
				<button
					type="button"
					class="flex w-full items-center gap-2 rounded-sm px-1.5 py-1 text-left text-[11px] transition hover:bg-slate-800/80 {u.key ===
					selected?.key
						? 'bg-sky-500/15 text-sky-100'
						: 'text-slate-300'} {u.destroyed ? 'opacity-40 line-through' : ''}"
					onclick={() => {
						onselect(u.key);
						showRoster = false;
					}}
				>
					<span class="inline-block size-2 shrink-0 rounded-full {u.side === 'attacker' ? 'bg-red-400' : 'bg-sky-400'}"
					></span>
					<span class="min-w-0 flex-1 truncate">{u.name}</span>
					<span class="font-mono text-[9px] text-slate-400">{u.meta.short} · {Math.round(u.strengthPct)}%</span>
				</button>
			{/each}
		</div>
	{/if}

	<!-- Request units / air panel (right, above orders) -->
	{#if showRequest}
		<div
			class="absolute top-[230px] right-2 z-10 hidden w-[190px] space-y-1.5 rounded-sm border border-sky-200/20 bg-slate-950/84 p-2 backdrop-blur md:block"
		>
			<div class="flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.14em]">
				<span class="text-slate-300">Request units</span>
				<button type="button" class="text-slate-400 hover:text-slate-100" onclick={() => (showRequest = false)}
					>×</button
				>
			</div>
			<div class="flex items-baseline justify-between">
				<span class="font-mono text-lg font-bold text-sky-200">{rp}</span>
				<span class="font-mono text-[9px] text-slate-400">RP · +{Math.max(1, Math.round(ourUnits.length * 12))}/hr</span
				>
			</div>
			<div class="flex gap-1">
				<button
					type="button"
					class="flex flex-1 items-center justify-center gap-1 rounded-sm border px-2 py-1 font-mono text-[9px] font-bold uppercase tracking-wide transition {airMission
						? 'border-sky-300/60 bg-sky-500/25 text-sky-100'
						: 'border-sky-200/15 text-slate-300 hover:bg-slate-800'}"
					aria-pressed={airMission}
					onclick={() => (airMission = !airMission)}
				>
					<FluentAirplane20Filled class="size-3.5" /> Air
				</button>
				<button
					type="button"
					class="flex flex-1 items-center justify-center gap-1 rounded-sm border border-sky-200/15 px-2 py-1 font-mono text-[9px] font-bold uppercase tracking-wide text-slate-300 transition hover:bg-slate-800"
					onclick={() => (showRequest = false)}
				>
					Hide
				</button>
			</div>
			<div class="rounded-sm border border-sky-200/15 bg-slate-900/70 p-1.5">
				<div class="flex items-center gap-1.5">
					<FluentAirplane20Filled class="size-4 shrink-0 text-sky-300" />
					<div class="min-w-0 flex-1">
						<p class="truncate text-[10px] font-semibold text-slate-100">{airLabel}</p>
						<p class="font-mono text-[8px] uppercase tracking-wide {airMission ? 'text-amber-300' : 'text-slate-400'}">
							{airMission ? "IN MISSION" : "READY"}
						</p>
					</div>
				</div>
				<div class="mt-1 h-1 overflow-hidden rounded-full bg-slate-800">
					<div class="h-full {airMission ? 'w-full bg-amber-400' : 'w-0'} transition-[width] duration-700"></div>
				</div>
			</div>
		</div>
	{/if}

	<!-- Air operations strip -->
	<div
		class="absolute bottom-2 left-2 z-10 hidden w-[220px] rounded-sm border border-sky-200/20 bg-slate-950/82 p-2 backdrop-blur xl:block"
	>
		<div class="flex items-center justify-between font-mono text-[8px] uppercase tracking-[0.14em] text-slate-400">
			<span>Air operations</span>
			<span class={airMission ? "text-amber-300" : ""}>{airMission ? "IN MISSION" : "OFF MAP"}</span>
		</div>
		<div class="mt-1 flex items-center gap-2">
			<FluentAirplane20Filled class="size-4 shrink-0 {airMission ? 'text-amber-300' : 'text-sky-300'}" />
			<div class="min-w-0 flex-1">
				<p class="truncate text-[11px] font-semibold text-slate-100">
					{airUnits.length ? airUnits[0]!.name : "Air support"}
				</p>
				<p class="font-mono text-[8px] text-slate-400">
					{airUnits.length
						? `${airUnits.length} wing${airUnits.length === 1 ? "" : "s"} available`
						: airfield
							? "Airbase in range"
							: "No airfield in range"}
				</p>
			</div>
			<span class="font-mono text-[9px] text-slate-300">{airMission ? "2×" : "—"}</span>
		</div>
		<div class="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-800">
			<div
				class="h-full rounded-full transition-all duration-500 {airMission
					? 'w-full bg-sky-400'
					: 'w-1/4 bg-slate-600'}"
			></div>
		</div>
	</div>

	<!-- Squad card -->
	{#if selected}
		<div
			class="absolute bottom-2 left-2 right-[148px] z-10 rounded-sm border border-sky-200/25 bg-slate-950/86 p-2 backdrop-blur sm:right-[212px] sm:p-2.5 lg:left-1/2 lg:right-auto lg:w-[min(480px,calc(100%-460px))] lg:-translate-x-1/2"
		>
			<div class="flex items-stretch gap-3">
				<div class="hidden w-24 shrink-0 flex-col justify-between border-r border-sky-200/10 pr-2 sm:flex">
					<div>
						<p class="font-mono text-[8px] uppercase tracking-[0.16em] text-sky-300/75">
							{unitTypeMeta(selected.unitType).label}
						</p>
						<p class="truncate text-xs font-bold uppercase tracking-wide text-slate-100">{selected.name}</p>
					</div>
					<!-- Weapon silhouette -->
					<svg viewBox="0 0 96 30" class="h-8 w-full text-sky-200/80" aria-hidden="true">
						{#if selected.meta.symbol === "armor" || selected.meta.symbol === "mechanized"}
							<path fill="currentColor" d="M6 20h66l8-6h7v5l-9 3H6zM22 10h30l8 8H16zM50 6h6v8h-6z" />
							<circle cx="20" cy="24" r="3" fill="currentColor" />
							<circle cx="58" cy="24" r="3" fill="currentColor" />
						{:else if selected.meta.symbol === "artillery"}
							<path fill="currentColor" d="M8 21h46l8-5h6v4l-8 3H8zM36 9h8v10h-8zM48 7l36 4v4l-36-3z" />
							<circle cx="18" cy="24" r="3.4" fill="currentColor" />
							<circle cx="44" cy="24" r="3.4" fill="currentColor" />
						{:else}
							<path fill="currentColor" d="M8 15l52-4 4 3-28 4 22 6-3 3-32-7-14 2zM60 13l24-6 6 2-26 8z" />
						{/if}
					</svg>
				</div>
				<div class="min-w-0 flex-1 space-y-1">
					<div class="flex items-center justify-between gap-2">
						<span class="font-mono text-[9px] font-bold uppercase tracking-[0.14em] {statusTone}">{statusText}</span>
						<button
							type="button"
							class="rounded-sm border border-sky-200/20 px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-wide text-slate-300 transition hover:bg-slate-800"
							onclick={() => (detailsOpen = !detailsOpen)}
						>
							{detailsOpen ? "Hide" : "Details"}
						</button>
					</div>
					<div class="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-x-2 gap-y-1">
						<span class="font-mono text-[8px] uppercase tracking-[0.12em] text-slate-400">Strength</span>
						<div class="flex gap-0.5">
							{#each Array.from({ length: 10 }, (_, i) => i) as i (i)}
								<span
									class="h-2 flex-1 rounded-[1px] transition-colors duration-500 {i <
									Math.round(selected.strengthPct / 10)
										? 'bg-sky-400'
										: 'bg-slate-700'}"
								></span>
							{/each}
						</div>
						<span class="font-mono text-[8px] uppercase tracking-[0.12em] text-slate-400">Cohesion</span>
						<div class="flex gap-0.5">
							{#each Array.from({ length: 10 }, (_, i) => i) as i (i)}
								<span
									class="h-2 flex-1 rounded-[1px] transition-colors duration-500 {i <
									Math.round(selected.organization / 10)
										? 'bg-amber-300'
										: 'bg-slate-700'}"
								></span>
							{/each}
						</div>
					</div>
					<div class="grid gap-x-3 gap-y-0.5 border-t border-sky-200/10 pt-1 sm:grid-cols-2">
						{#each weapons as w (w.name)}
							<div class="flex items-center justify-between gap-2 font-mono text-[9px]">
								<span class="truncate text-slate-300">{w.name}</span>
								<span
									class="shrink-0 uppercase {w.status === 'FIRING'
										? 'text-amber-300'
										: w.status === 'RELOADING'
											? 'text-sky-300'
											: 'text-slate-400'}"
								>
									{w.status}
								</span>
							</div>
						{/each}
					</div>
					{#if detailsOpen}
						<div class="grid grid-cols-3 gap-1 border-t border-sky-200/10 pt-1 font-mono text-[9px] text-slate-300">
							<span>Off <b class="text-slate-100">{selected.attack}</b></span>
							<span>Def <b class="text-slate-100">{selected.defense}</b></span>
							<span>Org <b class="text-slate-100">{selected.organization}</b></span>
							<span>Supply <b class="text-slate-100">{selected.supply}</b></span>
							<span>Posture <b class="text-slate-100 capitalize">{selected.posture}</b></span>
							<span>Stack <b class="text-slate-100">{selected.stackCount}</b></span>
							{#if selectedEffects}
								<span>Speed <b class="text-slate-100">×{selectedEffects.speedFactor.toFixed(2)}</b></span>
								<span>Fire <b class="text-slate-100">×{selectedEffects.fireFactor.toFixed(2)}</b></span>
								<span>Def <b class="text-slate-100">×{selectedEffects.defenseFactor.toFixed(2)}</b></span>
							{/if}
						</div>
					{/if}
				</div>
			</div>
		</div>
	{/if}

	<!-- Orders panel -->
	<div
		class="absolute right-2 bottom-2 z-10 w-[136px] rounded-sm border border-sky-200/25 bg-slate-950/86 p-1.5 backdrop-blur sm:w-[200px] sm:p-2 lg:w-[216px]"
	>
		<div class="mb-1.5 flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.14em]">
			<span class="text-sky-100">Orders</span>
			<div class="flex gap-1">
				<span class="rounded-sm border border-sky-200/15 px-1 text-[8px] text-slate-400">AI</span>
				<button
					type="button"
					class="rounded-sm border border-sky-200/15 px-1 text-[8px] text-slate-400 hover:text-slate-100"
					onclick={() => (showRequest = !showRequest)}
				>
					More
				</button>
			</div>
		</div>
		<div class="grid grid-cols-2 gap-1">
			{#each ORDERS as o (o.id)}
				<button
					type="button"
					class="press-spring flex items-center gap-1 rounded-sm border px-1 py-1.5 text-left text-[8px] font-semibold uppercase tracking-wide transition sm:gap-1.5 sm:px-1.5 sm:text-[10px] {orderActive(
						o.id
					)
						? 'border-sky-300/70 bg-sky-500/25 text-sky-50'
						: 'border-sky-200/15 text-slate-300 hover:border-sky-200/35 hover:bg-slate-800/80'}"
					aria-pressed={orderActive(o.id)}
					disabled={!selected || selected.destroyed}
					onclick={() => selected && onorder(selected.key, o.id)}
				>
					<o.icon class="size-3.5 shrink-0" />
					<span class="min-w-0 flex-1 truncate">{o.label}</span>
				</button>
			{/each}
		</div>
		<div class="mt-1.5 border-t border-sky-200/10 pt-1.5">
			<label class="block font-mono text-[8px] uppercase tracking-wide text-slate-400">
				SOP stance
				<select
					bind:value={sopStance}
					class="mt-0.5 w-full rounded-sm border border-sky-200/15 bg-slate-900 px-1 py-0.5 text-[9px] text-slate-100 outline-none"
				>
					<option value="do_or_die">Do or Die</option>
					<option value="substantial">Substantial</option>
					<option value="moderate">Moderate</option>
					<option value="minimal">Minimal</option>
				</select>
			</label>
			<p class="mt-0.5 font-mono text-[8px] text-slate-400">
				fire discipline {sop.fireDisciplineKm} km · losses {sop.acceptLosses}
			</p>
		</div>
		<div
			class="mt-1.5 flex items-center gap-1 border-t border-sky-200/10 pt-1.5 font-mono text-[8px] uppercase tracking-wide text-slate-400"
		>
			<FluentCheckmark20Filled class="size-3 text-sky-300" />
			{selected ? selected.name : "No unit selected"}
		</div>
	</div>
</div>
