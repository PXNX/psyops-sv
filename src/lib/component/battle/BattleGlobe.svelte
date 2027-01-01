<!-- src/lib/component/battle/BattleGlobe.svelte -->
<!-- Operational globe: an orthographic sphere centred on the battle sector.
     Land is simplified and pre-converted to sin/cos tables, so each frame
     needs no trig per vertex; the globe idles when not visible. -->
<script lang="ts">
	import { onMount, untrack } from "svelte";
	import { prefersReducedMotion } from "svelte/motion";
	import FluentAdd20Filled from "~icons/fluent/add-20-filled";
	import FluentSubtract20Filled from "~icons/fluent/subtract-20-filled";
	import FluentArrowRight20Filled from "~icons/fluent/arrow-right-20-filled";
	import {
		geoJsonPolygonRings,
		globeRangeRing,
		graticule,
		orthographic,
		rad,
		rotateGlobe,
		type GlobeMarker,
		type LatLon
	} from "#lib/tactical/index.js";
	import { loadWorldRegionFeatures } from "./world-regions";

	interface Props {
		center: LatLon;
		centerName: string;
		regionId: number;
		subtitle: string;
		markers: GlobeMarker[];
		onenter: () => void;
	}

	let { center, centerName, regionId, subtitle, markers, onenter }: Props = $props();

	interface Ring {
		sLat: Float32Array;
		cLat: Float32Array;
		sLon: Float32Array;
		cLon: Float32Array;
		/** Precomputed sin/cos of the ring centre, for a cheap back-face cull. */
		centreSLat: number;
		centreCLat: number;
		centreSLon: number;
		centreCLon: number;
		battle: boolean;
	}

	let wrap: HTMLDivElement;
	let canvas: HTMLCanvasElement;
	let ctx: CanvasRenderingContext2D | null = null;
	let W = 0;
	let H = 0;
	let dpr = 1;
	let ready = $state(false);
	let failed = $state(false);

	let rings: Ring[] = [];
	let battleRing: Ring | null = null;

	const initialView = untrack(() => ({
		lat: Math.max(-80, Math.min(80, center.lat - 8)),
		lon: ((center.lon - 18 + 540) % 360) - 180
	}));
	let view = $state<LatLon>({ ...initialView });
	const viewState: LatLon = { ...initialView };
	const viewTarget: LatLon = { ...initialView };
	let zoom = 1;
	let zoomTarget = 1;

	let dragging = false;
	let dragStart = { x: 0, y: 0, lat: 0, lon: 0 };
	let moved = 0;
	let hoverEnter = false;

	let mounted = false;
	let visible = true;
	let raf: number | null = null;
	let lastFrame = 0;
	let lastDraw = 0;

	const reduced = prefersReducedMotion;
	const GRATICULE = graticule(20);
	let centerHit = { x: 0, y: 0, r: 30 };

	function prepareRing(ring: number[][], battle: boolean): Ring | null {
		if (ring.length < 3) return null;
		const stride = Math.max(1, Math.ceil(ring.length / 90));
		const pts: { lat: number; lon: number }[] = [];
		for (let i = 0; i < ring.length; i += stride) {
			const [lon, lat] = ring[i]!;
			if (typeof lat !== "number" || typeof lon !== "number") continue;
			pts.push({ lat, lon });
		}
		if (pts.length < 3) return null;
		const n = pts.length;
		const sLat = new Float32Array(n);
		const cLat = new Float32Array(n);
		const sLon = new Float32Array(n);
		const cLon = new Float32Array(n);
		let lonSum = 0;
		let latSum = 0;
		for (let i = 0; i < n; i++) {
			const p = pts[i]!;
			const phi = rad(p.lat);
			const lam = rad(p.lon);
			sLat[i] = Math.sin(phi);
			cLat[i] = Math.cos(phi);
			sLon[i] = Math.sin(lam);
			cLon[i] = Math.cos(lam);
			latSum += p.lat;
			lonSum += p.lon;
		}
		const centreLat = rad(latSum / n);
		const centreLon = rad(lonSum / n);
		return {
			sLat,
			cLat,
			sLon,
			cLon,
			centreSLat: Math.sin(centreLat),
			centreCLat: Math.cos(centreLat),
			centreSLon: Math.sin(centreLon),
			centreCLon: Math.cos(centreLon),
			battle
		};
	}

	function globeRadius() {
		return Math.min(W, H) * 0.39 * zoom;
	}

	function draw(now: number) {
		const c = ctx;
		if (!c || !W || !H) return;
		lastDraw = now;
		c.setTransform(dpr, 0, 0, dpr, 0, 0);
		c.clearRect(0, 0, W, H);

		// Deep space backdrop.
		const bg = c.createLinearGradient(0, 0, W, H);
		bg.addColorStop(0, "#060b14");
		bg.addColorStop(0.55, "#0a1422");
		bg.addColorStop(1, "#070d17");
		c.fillStyle = bg;
		c.fillRect(0, 0, W, H);
		// Faint stars, drawn once per frame with a fixed lattice.
		c.fillStyle = "rgba(190,215,255,0.4)";
		for (let i = 0; i < 50; i++) {
			const sx = (((i * 7919 + 13) % 997) / 997) * W;
			const sy = (((i * 3571 + 71) % 991) / 991) * H;
			const tw = 0.25 + 0.35 * Math.abs(Math.sin(now / 2400 + i * 1.7));
			c.globalAlpha = tw;
			c.fillRect(sx, sy, 1.2, 1.2);
		}
		c.globalAlpha = 1;

		const cx = W / 2;
		const cy = H / 2;
		const R = globeRadius();
		const lat0 = rad(viewState.lat);
		const lon0 = rad(viewState.lon);
		const sinLat0 = Math.sin(lat0);
		const cosLat0 = Math.cos(lat0);
		const sinLon0 = Math.sin(lon0);
		const cosLon0 = Math.cos(lon0);
		const maxR = R * 1.18;

		// Atmosphere glow.
		const glow = c.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.2);
		glow.addColorStop(0, "rgba(96,165,250,0.22)");
		glow.addColorStop(1, "rgba(96,165,250,0)");
		c.fillStyle = glow;
		c.beginPath();
		c.arc(cx, cy, R * 1.2, 0, Math.PI * 2);
		c.fill();

		// Sphere ocean.
		c.save();
		c.beginPath();
		c.arc(cx, cy, R, 0, Math.PI * 2);
		c.clip();
		const ocean = c.createRadialGradient(cx - R * 0.32, cy - R * 0.36, R * 0.1, cx, cy, R);
		ocean.addColorStop(0, "#a9cfee");
		ocean.addColorStop(0.55, "#6ea3d2");
		ocean.addColorStop(1, "#3a6b9c");
		c.fillStyle = ocean;
		c.fillRect(cx - R, cy - R, R * 2, R * 2);

		// Sphere shading.
		const shade = c.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.2, cx, cy, R * 1.02);
		shade.addColorStop(0, "rgba(255,255,255,0.18)");
		shade.addColorStop(0.55, "rgba(255,255,255,0)");
		shade.addColorStop(1, "rgba(4,16,34,0.48)");
		c.fillStyle = shade;
		c.fillRect(cx - R, cy - R, R * 2, R * 2);

		// Graticule.
		c.strokeStyle = "rgba(255,255,255,0.14)";
		c.lineWidth = 0.8;
		for (const lon of GRATICULE.lon) {
			const lam = rad(lon);
			const sLam = Math.sin(lam);
			const cLam = Math.cos(lam);
			const dLonSin = sLam * cosLon0 - cLam * sinLon0; // sin(lam - lon0)
			const dLonCos = cLam * cosLon0 + sLam * sinLon0;
			c.beginPath();
			let pen = false;
			for (let lat = -80; lat <= 80; lat += 5) {
				const phi = rad(lat);
				const sp = Math.sin(phi);
				const cp = Math.cos(phi);
				const cosc = sinLat0 * sp + cosLat0 * cp * dLonCos;
				if (cosc < 0) {
					pen = false;
					continue;
				}
				const x = cx + R * cp * dLonSin;
				const y = cy - R * (cosLat0 * sp - sinLat0 * cp * dLonCos);
				if (pen) c.lineTo(x, y);
				else c.moveTo(x, y);
				pen = true;
			}
			c.stroke();
		}
		for (const lat of GRATICULE.lat) {
			const phi = rad(lat);
			const sp = Math.sin(phi);
			const cp = Math.cos(phi);
			c.beginPath();
			let pen = false;
			for (let lon = -180; lon <= 180; lon += 5) {
				const lam = rad(lon);
				const sLam = Math.sin(lam);
				const cLam = Math.cos(lam);
				const dLonSin = sLam * cosLon0 - cLam * sinLon0;
				const dLonCos = cLam * cosLon0 + sLam * sinLon0;
				const cosc = sinLat0 * sp + cosLat0 * cp * dLonCos;
				if (cosc < 0) {
					pen = false;
					continue;
				}
				const x = cx + R * cp * dLonSin;
				const y = cy - R * (cosLat0 * sp - sinLat0 * cp * dLonCos);
				if (pen) c.lineTo(x, y);
				else c.moveTo(x, y);
				pen = true;
			}
			c.stroke();
		}

		// Land polygons (precomputed sin/cos).
		if (rings.length) {
			c.fillStyle = "#dbe4d1";
			c.strokeStyle = "rgba(120,140,116,0.55)";
			c.lineWidth = 0.7;
			for (const ring of rings) {
				// Skip rings whose centre is well behind the visible hemisphere.
				const centreCos =
					sinLat0 * ring.centreSLat +
					cosLat0 * ring.centreCLat * (ring.centreCLon * cosLon0 + ring.centreSLon * sinLon0);
				if (centreCos < -0.12) continue;
				const n = ring.sLat.length;
				c.beginPath();
				let pen = false;
				let visibleCount = 0;
				for (let i = 0; i <= n; i++) {
					const j = i % n;
					const sp = ring.sLat[j]!;
					const cp = ring.cLat[j]!;
					const sL = ring.sLon[j]!;
					const cL = ring.cLon[j]!;
					const dLonSin = sL * cosLon0 - cL * sinLon0;
					const dLonCos = cL * cosLon0 + sL * sinLon0;
					const cosc = sinLat0 * sp + cosLat0 * cp * dLonCos;
					if (cosc < 0) {
						pen = false;
						continue;
					}
					const x = cx + R * cp * dLonSin;
					const y = cy - R * (cosLat0 * sp - sinLat0 * cp * dLonCos);
					if (Math.abs(x - cx) + Math.abs(y - cy) > maxR) {
						pen = false;
						continue;
					}
					if (pen) c.lineTo(x, y);
					else c.moveTo(x, y);
					pen = true;
					visibleCount++;
				}
				if (visibleCount > 2) {
					c.fill();
					c.stroke();
				}
			}
		}

		// Highlight the battle region polygon.
		if (battleRing) {
			const n = battleRing.sLat.length;
			c.beginPath();
			let pen = false;
			for (let i = 0; i <= n; i++) {
				const j = i % n;
				const sp = battleRing.sLat[j]!;
				const cp = battleRing.cLat[j]!;
				const sL = battleRing.sLon[j]!;
				const cL = battleRing.cLon[j]!;
				const dLonSin = sL * cosLon0 - cL * sinLon0;
				const dLonCos = cL * cosLon0 + sL * sinLon0;
				const cosc = sinLat0 * sp + cosLat0 * cp * dLonCos;
				if (cosc < 0) {
					pen = false;
					continue;
				}
				const x = cx + R * cp * dLonSin;
				const y = cy - R * (cosLat0 * sp - sinLat0 * cp * dLonCos);
				if (pen) c.lineTo(x, y);
				else c.moveTo(x, y);
				pen = true;
			}
			c.fillStyle = "rgba(56,189,248,0.3)";
			c.strokeStyle = "#7dd3fc";
			c.lineWidth = 1.6;
			c.fill();
			c.stroke();
		}

		// Range rings around operational sites.
		for (const m of markers) {
			if (m.rangeKm <= 0 && !m.selected) continue;
			const meter = orthographic(m.lat, m.lon, viewState, R);
			if (!meter.visible) continue;
			const ringKm = m.selected ? 1400 : m.kind === "airfield" ? 1500 : m.rangeKm >= 40 ? 1050 : 720;
			const ring = globeRangeRing({ lat: m.lat, lon: m.lon }, ringKm, viewState, R, true);
			if (ring.length < 4) continue;
			c.beginPath();
			c.moveTo(cx + ring[0]!.x, cy + ring[0]!.y);
			for (let i = 1; i < ring.length; i++) c.lineTo(cx + ring[i]!.x, cy + ring[i]!.y);
			c.closePath();
			const isAtt = m.side === "attacker";
			const isDef = m.side === "defender";
			c.strokeStyle = m.selected
				? "rgba(255,255,255,0.8)"
				: isAtt
					? "rgba(239,106,106,0.45)"
					: isDef
						? "rgba(120,194,239,0.45)"
						: "rgba(226,232,240,0.28)";
			c.lineWidth = m.selected ? 1.5 : 1;
			c.setLineDash(m.selected ? [] : [4, 4]);
			c.stroke();
			c.setLineDash([]);
		}

		// Markers.
		for (const m of markers) {
			const p = orthographic(m.lat, m.lon, viewState, R);
			if (!p.visible) continue;
			const x = cx + p.x;
			const y = cy + p.y;
			c.save();
			c.translate(x, y);
			if (m.kind === "unit") {
				const fill = m.side === "attacker" ? "#ef4444" : "#38bdf8";
				const stroke = m.side === "attacker" ? "#7f1d1d" : "#0c4a6e";
				c.fillStyle = fill;
				c.strokeStyle = stroke;
				c.lineWidth = 1.2;
				c.beginPath();
				if (m.side === "attacker") {
					c.moveTo(0, -5.5);
					c.lineTo(6, 0);
					c.lineTo(0, 5.5);
					c.lineTo(-6, 0);
					c.closePath();
				} else {
					c.roundRect(-5.5, -3.8, 11, 7.6, 1.2);
				}
				c.fill();
				c.stroke();
				if (m.selected) {
					const pulse = reduced.current ? 0 : (now % 1400) / 1400;
					c.strokeStyle = `rgba(255,255,255,${0.85 - pulse * 0.7})`;
					c.lineWidth = 1.6;
					c.beginPath();
					c.arc(0, 0, 8 + pulse * 10, 0, Math.PI * 2);
					c.stroke();
					c.strokeStyle = "rgba(255,255,255,0.95)";
					c.lineWidth = 1.4;
					c.beginPath();
					c.arc(0, 0, 9, 0, Math.PI * 2);
					c.stroke();
				}
			} else if (m.kind === "airfield") {
				c.fillStyle = "#1d4ed8";
				c.strokeStyle = "#ffffff";
				c.lineWidth = 1.3;
				c.beginPath();
				c.arc(0, 0, 7, 0, Math.PI * 2);
				c.fill();
				c.stroke();
				c.fillStyle = "#ffffff";
				c.beginPath();
				c.moveTo(0, -4.2);
				c.lineTo(4.2, 3.2);
				c.lineTo(0, 1.6);
				c.lineTo(-4.2, 3.2);
				c.closePath();
				c.fill();
			} else if (m.kind === "radar") {
				c.fillStyle = "#0f766e";
				c.beginPath();
				c.arc(0, 0, 3.2, 0, Math.PI * 2);
				c.fill();
				c.strokeStyle = "#5eead4";
				c.lineWidth = 1.5;
				for (const r of [6, 10]) {
					c.beginPath();
					c.arc(0, 0, r, -Math.PI * 0.8, -Math.PI * 0.2);
					c.stroke();
				}
			} else if (m.kind === "port") {
				c.fillStyle = "#0e7490";
				c.beginPath();
				c.arc(0, 0, 5, 0, Math.PI * 2);
				c.fill();
			} else {
				c.strokeStyle = m.name === centerName ? "#7dd3fc" : "rgba(226,232,240,0.8)";
				c.fillStyle = "rgba(15,23,42,0.65)";
				c.lineWidth = 1.3;
				c.beginPath();
				c.arc(0, 0, 4.2, 0, Math.PI * 2);
				c.fill();
				c.stroke();
			}
			c.restore();
		}

		c.restore();

		// Rim.
		c.strokeStyle = "rgba(191,219,254,0.55)";
		c.lineWidth = 1.5;
		c.beginPath();
		c.arc(cx, cy, R, 0, Math.PI * 2);
		c.stroke();

		// Battle centre marker and label.
		const bp = orthographic(center.lat, center.lon, viewState, R);
		if (bp.visible) {
			const bx = cx + bp.x;
			const by = cy + bp.y;
			centerHit = { x: bx, y: by, r: 26 };
			const phase = reduced.current ? 0 : (now % 2200) / 2200;
			c.strokeStyle = `rgba(125,211,252,${0.9 - phase * 0.75})`;
			c.lineWidth = 1.8;
			c.beginPath();
			c.arc(bx, by, 10 + phase * 22, 0, Math.PI * 2);
			c.stroke();
			c.strokeStyle = "#e0f2fe";
			c.lineWidth = 1.6;
			c.beginPath();
			c.arc(bx, by, 10, 0, Math.PI * 2);
			c.stroke();
			c.fillStyle = "#7dd3fc";
			c.beginPath();
			c.arc(bx, by, 2.6, 0, Math.PI * 2);
			c.fill();
			c.font = '700 12px "IBM Plex Sans", system-ui, sans-serif';
			const label = centerName;
			const tw = c.measureText(label).width + 12;
			c.fillStyle = "rgba(8,15,28,0.82)";
			c.beginPath();
			c.roundRect(bx + 14, by - 22, tw, 19, 4);
			c.fill();
			c.strokeStyle = "rgba(125,211,252,0.55)";
			c.lineWidth = 1;
			c.stroke();
			c.fillStyle = "#e0f2fe";
			c.textAlign = "left";
			c.textBaseline = "middle";
			c.fillText(label, bx + 20, by - 12);
		}
		// If the sector is on the far side, show an off-globe locator arrow.
		if (!bp.visible) {
			c.fillStyle = "rgba(224,242,254,0.85)";
			c.font = '600 12px "IBM Plex Sans", system-ui, sans-serif';
			c.textAlign = "center";
			c.fillText("Battle sector is on the far side — drag to rotate the globe", cx, cy + R + 26);
		}
		void lastDraw;
	}

	function tick(now: number) {
		raf = null;
		if (!mounted || !visible) return;
		const dt = lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 0.016;
		lastFrame = now;
		const k = reduced.current ? 1 : 1 - Math.exp(-dt * 10);
		let busy = false;
		const dLat = viewTarget.lat - viewState.lat;
		const dLon = viewTarget.lon - viewState.lon;
		const dZoom = zoomTarget - zoom;
		if (Math.abs(dLat) > 0.02 || Math.abs(dLon) > 0.02 || Math.abs(dZoom) > 0.002) {
			viewState.lat += dLat * k;
			viewState.lon += dLon * k;
			zoom += dZoom * k;
			if (Math.abs(viewTarget.lat - viewState.lat) < 0.01) viewState.lat = viewTarget.lat;
			if (Math.abs(viewTarget.lon - viewState.lon) < 0.01) viewState.lon = viewTarget.lon;
			if (Math.abs(zoomTarget - zoom) < 0.001) zoom = zoomTarget;
			view.lat = viewState.lat;
			view.lon = viewState.lon;
			busy = true;
		}
		const animating = !reduced.current && visible;
		if (busy || (animating && now - lastDraw >= 32)) draw(now);
		if (busy || animating) raf = requestAnimationFrame(tick);
	}

	function kick() {
		if (!mounted || raf != null) return;
		raf = requestAnimationFrame(tick);
	}

	function onPointerDown(event: PointerEvent) {
		if (event.button !== 0) return;
		dragging = true;
		moved = 0;
		dragStart = { x: event.clientX, y: event.clientY, lat: viewTarget.lat, lon: viewTarget.lon };
		canvas.setPointerCapture(event.pointerId);
		canvas.style.cursor = "grabbing";
	}

	function onPointerMove(event: PointerEvent) {
		if (!dragging) {
			const rect = canvas.getBoundingClientRect();
			const mx = event.clientX - rect.left;
			const my = event.clientY - rect.top;
			const nearBattle = Math.hypot(mx - centerHit.x, my - centerHit.y) < centerHit.r;
			hoverEnter = nearBattle;
			canvas.style.cursor = nearBattle ? "pointer" : "grab";
			return;
		}
		const dx = event.clientX - dragStart.x;
		const dy = event.clientY - dragStart.y;
		moved = Math.max(moved, Math.hypot(dx, dy));
		const R = globeRadius();
		const next = rotateGlobe({ lat: dragStart.lat, lon: dragStart.lon }, dx, dy, R);
		viewTarget.lat = next.lat;
		viewTarget.lon = next.lon;
		kick();
	}

	function onPointerUp(event: PointerEvent) {
		if (!dragging) return;
		dragging = false;
		if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
		canvas.style.cursor = hoverEnter ? "pointer" : "grab";
		if (moved <= 5 && hoverEnter) onenter();
	}

	function onWheel(event: WheelEvent) {
		event.preventDefault();
		zoomTarget = Math.min(3.4, Math.max(0.72, zoomTarget * Math.exp(-event.deltaY * 0.0013)));
		kick();
	}

	function zoomBy(factor: number) {
		zoomTarget = Math.min(3.4, Math.max(0.72, zoomTarget * factor));
		kick();
	}

	function resetGlobe() {
		viewTarget.lat = Math.max(-80, Math.min(80, center.lat - 8));
		viewTarget.lon = ((center.lon - 18 + 540) % 360) - 180;
		zoomTarget = 1;
		kick();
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
			draw(performance.now());
		};
		const ro = new ResizeObserver(resize);
		ro.observe(wrap);
		resize();

		const io = new IntersectionObserver(
			(entries) => {
				visible = entries.some((e) => e.isIntersecting);
				if (visible) kick();
			},
			{ threshold: 0.05 }
		);
		io.observe(wrap);
		const onVis = () => {
			if (!document.hidden) kick();
		};
		document.addEventListener("visibilitychange", onVis);
		canvas.addEventListener("wheel", onWheel, { passive: false });
		kick();

		let cancelled = false;
		void (async () => {
			try {
				const features = await loadWorldRegionFeatures();
				const prepared: Ring[] = [];
				const take = (feature: (typeof features)[number], battle: boolean) => {
					for (const raw of geoJsonPolygonRings(feature.geometry)) {
						const ring = prepareRing(raw, battle);
						if (!ring) continue;
						if (battle) battleRing = ring;
						else prepared.push(ring);
					}
				};
				for (const feature of features) {
					// The world map has 1000+ regions; simplify each ring to a cheap globe outline.
					take(feature, feature.properties?.regionId === regionId);
				}
				if (cancelled) return;
				rings = prepared;
				ready = true;
				kick();
			} catch {
				if (!cancelled) failed = true;
				kick();
			}
		})();

		return () => {
			cancelled = true;
			mounted = false;
			ro.disconnect();
			io.disconnect();
			document.removeEventListener("visibilitychange", onVis);
			canvas.removeEventListener("wheel", onWheel);
			if (raf != null) cancelAnimationFrame(raf);
			raf = null;
		};
	});

	$effect(() => {
		// Redraw when markers change (selection, model updates).
		void markers;
		if (!mounted) return;
		kick();
	});
</script>

<div bind:this={wrap} class="relative h-full w-full overflow-hidden bg-[#070d17]">
	<canvas
		bind:this={canvas}
		class="absolute inset-0 h-full w-full cursor-grab touch-none select-none"
		aria-label="Operational globe centred on the battle sector. Drag to rotate, scroll to zoom, click the sector or Enter theatre."
		onpointerdown={onPointerDown}
		onpointermove={onPointerMove}
		onpointerup={onPointerUp}
		onpointercancel={onPointerUp}
		onpointerleave={() => {
			if (!dragging) canvas.style.cursor = "grab";
		}}
	></canvas>

	<!-- Title block -->
	<div
		class="pointer-events-none absolute top-3 left-3 max-w-[min(340px,70%)] rounded-sm border border-sky-200/15 bg-slate-950/70 px-3 py-2 backdrop-blur"
	>
		<p class="font-mono text-[9px] uppercase tracking-[0.22em] text-sky-300/80">Operational globe</p>
		<p class="mt-0.5 text-sm font-bold text-slate-100">{centerName}</p>
		<p class="text-[11px] text-slate-400">{subtitle}</p>
	</div>

	<!-- Coordinates -->
	<div
		class="pointer-events-none absolute top-3 right-3 hidden rounded-sm border border-sky-200/15 bg-slate-950/70 px-2.5 py-1.5 font-mono text-[10px] text-sky-100/85 backdrop-blur sm:block"
	>
		<div>
			{Math.abs(view.lat).toFixed(1)}°{view.lat >= 0 ? "N" : "S"} · {Math.abs(view.lon).toFixed(1)}°{view.lon >= 0
				? "E"
				: "W"}
		</div>
		<div class="text-[9px] text-slate-400">Orthographic · drag to rotate · scroll to zoom</div>
	</div>

	<!-- Zoom -->
	<div class="absolute bottom-4 left-3 flex flex-col gap-1">
		<button
			type="button"
			class="tap-target grid size-8 place-items-center rounded-sm border border-sky-200/20 bg-slate-900/80 text-sky-100 backdrop-blur transition hover:bg-slate-800 active:scale-95"
			aria-label="Zoom in on globe"
			onclick={() => zoomBy(1.25)}
		>
			<FluentAdd20Filled class="size-4" />
		</button>
		<button
			type="button"
			class="tap-target grid size-8 place-items-center rounded-sm border border-sky-200/20 bg-slate-900/80 text-sky-100 backdrop-blur transition hover:bg-slate-800 active:scale-95"
			aria-label="Zoom out on globe"
			onclick={() => zoomBy(0.8)}
		>
			<FluentSubtract20Filled class="size-4" />
		</button>
		<button
			type="button"
			class="tap-target grid h-8 place-items-center rounded-sm border border-sky-200/20 bg-slate-900/80 px-2 font-mono text-[10px] text-sky-100 backdrop-blur transition hover:bg-slate-800 active:scale-95"
			onclick={resetGlobe}
		>
			RESET
		</button>
	</div>

	<!-- Enter theatre -->
	<div class="absolute bottom-4 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2">
		<span
			class="rounded-full border border-sky-200/15 bg-slate-950/70 px-2.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.18em] text-sky-200/70 backdrop-blur"
		>
			{markers.filter((m) => m.kind === "unit").length} units in theatre · 20° graticule
		</span>
		<button
			type="button"
			class="tap-target press-spring flex items-center gap-2 rounded-sm border border-sky-300/40 bg-sky-500/90 px-4 py-2 text-sm font-bold text-slate-950 shadow-lg shadow-sky-950/40 transition hover:bg-sky-400 active:scale-95"
			onclick={onenter}
		>
			Enter theatre
			<FluentArrowRight20Filled class="size-4" />
		</button>
	</div>

	{#if !ready}
		<div class="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-center">
			<span
				class="rounded-full border border-sky-200/15 bg-slate-950/75 px-3 py-1 text-[11px] text-sky-100/80 backdrop-blur"
			>
				{failed ? "Basemap unavailable — globe markers still live" : "Loading globe basemap…"}
			</span>
		</div>
	{/if}
</div>
