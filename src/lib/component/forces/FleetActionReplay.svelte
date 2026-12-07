<!-- Fleet action replay: the sea log's hits, re-fought as shells arcing
     between ship tokens on a small tactical screen. The deterministic model
     lives in fleet-replay.ts; this component only draws and plays it. -->
<script lang="ts">
	import { onMount } from "svelte";
	import Button from "#lib/component/ui/Button.svelte";
	import FluentPlay20Filled from "~icons/fluent/play-20-filled";
	import FluentPause20Filled from "~icons/fluent/pause-20-filled";
	import FluentArrowClockwise20Filled from "~icons/fluent/arrow-clockwise-20-filled";
	import {
		FLEET_REPLAY,
		buildFleetReplay,
		type FleetReplayEvent,
		type FleetReplayShip
	} from "#lib/utils/fleet-replay.js";
	import { ballisticAt, ballisticLaunch, hash32, mulberry32 } from "#lib/utils/battle-replay.js";

	interface Props {
		events: FleetReplayEvent[];
		ships: FleetReplayShip[];
		viewerStateId: number;
	}

	let { events, ships, viewerStateId }: Props = $props();

	const scene = $derived(buildFleetReplay(events, ships, viewerStateId));
	const OWN = "#6aa8ff";
	const CONTACT = "#f87171";

	let wrap: HTMLDivElement;
	let canvas: HTMLCanvasElement;
	let ctx: CanvasRenderingContext2D | null = null;
	let W = 0;
	let H = 0;
	let time = 0;
	let playing = $state(false);
	let raf: number | null = null;
	let last = 0;
	let hasPlayed = false;

	onMount(() => {
		ctx = canvas.getContext("2d");
		const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		const resize = () => {
			const rect = wrap.getBoundingClientRect();
			W = Math.max(1, rect.width);
			H = Math.max(1, rect.height);
			const dpr = Math.min(2, window.devicePixelRatio || 1);
			canvas.width = Math.round(W * dpr);
			canvas.height = Math.round(H * dpr);
			ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
			draw(time);
		};
		const observer = new ResizeObserver(resize);
		observer.observe(wrap);
		resize();

		const intersection = new IntersectionObserver(
			(entries) => {
				if (!entries.some((entry) => entry.isIntersecting) || hasPlayed) return;
				hasPlayed = true;
				if (!reduced) play();
			},
			{ threshold: 0.35 }
		);
		intersection.observe(wrap);

		const onVisibility = () => {
			if (document.hidden && playing) pause();
		};
		document.addEventListener("visibilitychange", onVisibility);
		return () => {
			observer.disconnect();
			intersection.disconnect();
			document.removeEventListener("visibilitychange", onVisibility);
			if (raf != null) cancelAnimationFrame(raf);
			raf = null;
		};
	});

	function tick(ts: number) {
		if (!playing) {
			raf = null;
			last = 0;
			return;
		}
		if (last) time = Math.min(scene.duration, time + Math.min(0.05, (ts - last) / 1000));
		last = ts;
		draw(time);
		if (time >= scene.duration) {
			playing = false;
			raf = null;
			last = 0;
			return;
		}
		raf = requestAnimationFrame(tick);
	}

	function play() {
		if (!scene.duration) return;
		if (time >= scene.duration) time = 0;
		playing = true;
		last = 0;
		if (raf == null) raf = requestAnimationFrame(tick);
	}

	function pause() {
		playing = false;
		if (raf != null) cancelAnimationFrame(raf);
		raf = null;
		last = 0;
		draw(time);
	}

	function draw(t: number) {
		const c = ctx;
		if (!c || !W || !H) return;
		c.clearRect(0, 0, W, H);

		const sea = c.createLinearGradient(0, 0, 0, H);
		sea.addColorStop(0, "#0a1420");
		sea.addColorStop(0.6, "#0c1a2b");
		sea.addColorStop(1, "#070e17");
		c.fillStyle = sea;
		c.fillRect(0, 0, W, H);

		const glow = c.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W * 0.6);
		glow.addColorStop(0, "rgba(56,110,190,0.14)");
		glow.addColorStop(1, "rgba(56,110,190,0)");
		c.fillStyle = glow;
		c.fillRect(0, 0, W, H);

		drawHexes(c);
		drawShots(c, t);
		drawTokens(c, t);
		drawHud(c, t);
	}

	function drawHexes(c: CanvasRenderingContext2D) {
		c.save();
		c.strokeStyle = "rgba(110,150,210,0.13)";
		c.lineWidth = 1;
		for (const hex of scene.hexes) {
			const cx = hex.x * W;
			const cy = hex.y * H;
			const radius = Math.max(16, Math.min(28, W * 0.025));
			c.beginPath();
			for (let i = 0; i < 6; i++) {
				const angle = (Math.PI / 3) * i + Math.PI / 6;
				const x = cx + Math.cos(angle) * radius;
				const y = cy + Math.sin(angle) * radius * 0.7;
				if (i === 0) c.moveTo(x, y);
				else c.lineTo(x, y);
			}
			c.closePath();
			c.stroke();
		}
		c.restore();
	}

	function drawTokens(c: CanvasRenderingContext2D, t: number) {
		for (const token of scene.tokens) {
			const x = token.x * W;
			const y = token.y * H;
			const color = token.side === "own" ? OWN : CONTACT;
			// A hit on this ship makes its marker flash for a moment.
			const flash = scene.shots.reduce((sum, shot) => {
				const tau = t - shot.start - shot.flight;
				return shot.targetId === token.id && tau >= 0 && tau < 0.3 ? sum + (1 - tau / 0.3) : sum;
			}, 0);

			c.save();
			c.globalAlpha = token.sunk ? 0.4 : 0.95;
			c.shadowColor = color;
			c.shadowBlur = 6 + flash * 14;
			c.fillStyle = color;
			c.beginPath();
			c.moveTo(x, y - 6);
			c.lineTo(x + 4, y - 1);
			c.lineTo(x + 4, y + 4);
			c.lineTo(x, y + 7);
			c.lineTo(x - 4, y + 4);
			c.lineTo(x - 4, y - 1);
			c.closePath();
			c.fill();
			c.restore();

			if (token.sunk) {
				c.save();
				c.strokeStyle = "rgba(230,237,243,0.5)";
				c.lineWidth = 1;
				c.beginPath();
				c.moveTo(x - 5, y - 5);
				c.lineTo(x + 5, y + 5);
				c.stroke();
				c.restore();
			}

			c.save();
			c.font = "500 9px ui-monospace, SFMono-Regular, Menlo, monospace";
			c.textAlign = "center";
			c.textBaseline = "top";
			c.fillStyle = token.side === "own" ? "rgba(195,219,255,0.85)" : "rgba(255,205,205,0.85)";
			c.globalAlpha = token.sunk ? 0.45 : 0.9;
			c.fillText(token.name.length > 18 ? `${token.name.slice(0, 17)}…` : token.name, x, y + 10);
			c.restore();
		}
	}

	function drawShots(c: CanvasRenderingContext2D, t: number) {
		scene.shots.forEach((shot, index) => {
			const local = t - shot.start;
			if (local < 0) return;
			const velocity = ballisticLaunch(shot.from, shot.to, shot.flight, FLEET_REPLAY.gravity);
			const color = scene.tokens.find((token) => token.id === shot.attackerId)?.side === "own" ? OWN : CONTACT;

			if (local <= shot.flight) {
				const head = ballisticAt(shot.from, velocity, local, FLEET_REPLAY.gravity);
				for (let k = 4; k >= 0; k--) {
					const back = Math.max(0, local - k * 0.03);
					const p = ballisticAt(shot.from, velocity, back, FLEET_REPLAY.gravity);
					c.strokeStyle = color;
					c.globalAlpha = ((5 - k) / 5) * 0.5;
					c.lineWidth = 0.8 + shot.power * 1.2;
					c.beginPath();
					c.moveTo(p.x * W, p.y * H);
					c.lineTo(head.x * W, head.y * H);
					c.stroke();
				}
				c.globalAlpha = 0.95;
				c.fillStyle = color;
				c.beginPath();
				c.arc(head.x * W, head.y * H, 1.2 + shot.power, 0, Math.PI * 2);
				c.fill();
				if (local < 0.08) {
					c.globalAlpha = (1 - local / 0.08) * 0.7;
					c.fillStyle = "#f4f8ff";
					c.beginPath();
					c.arc(shot.from.x * W, shot.from.y * H, 2 + (1 - local / 0.08) * 3, 0, Math.PI * 2);
					c.fill();
				}
				c.globalAlpha = 1;
				return;
			}

			const tau = local - shot.flight;
			if (tau > 0.55) return;
			const fade = 1 - tau / 0.55;
			const x = shot.to.x * W;
			const y = shot.to.y * H;
			c.globalAlpha = fade * 0.9;
			c.fillStyle = "#fff4d6";
			c.beginPath();
			c.arc(x, y, 1.4 + shot.power * 2.4 * fade, 0, Math.PI * 2);
			c.fill();
			c.strokeStyle = color;
			c.globalAlpha = fade * 0.45;
			c.beginPath();
			c.arc(x, y, 3 + (1 - fade) * (8 + shot.power * 12), 0, Math.PI * 2);
			c.stroke();

			const rng = mulberry32(hash32(shot.attackerId, shot.targetId, index, shot.damage));
			for (let s = 0; s < 6; s++) {
				const angle = rng() * Math.PI * 2;
				const speed = 24 + rng() * 60;
				const px = x + Math.cos(angle) * speed * tau;
				const py = y + Math.sin(angle) * speed * tau + 0.5 * 180 * tau * tau;
				c.globalAlpha = fade * 0.75;
				c.fillStyle = s % 3 === 0 ? "#fff4d6" : color;
				c.beginPath();
				c.arc(px, py, 0.7 + rng() * 0.9, 0, Math.PI * 2);
				c.fill();
			}

			c.globalAlpha = fade;
			c.fillStyle = color;
			c.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";
			c.textAlign = "center";
			c.textBaseline = "middle";
			c.fillText(`-${shot.damage}`, x, y - 9 - tau * 26);
			c.globalAlpha = 1;
		});
	}

	function drawHud(c: CanvasRenderingContext2D, t: number) {
		c.font = "600 9px ui-monospace, SFMono-Regular, Menlo, monospace";
		c.textBaseline = "middle";
		c.textAlign = "left";
		c.fillStyle = "rgba(230,237,243,0.55)";
		c.fillText("FLEET ACTION", 12, 14);
		c.textAlign = "right";
		c.fillText(`${scene.shots.length} HITS · ${scene.tokens.length} SHIPS`, W - 12, 14);

		// Progress line along the bottom edge.
		if (scene.duration) {
			const progress = Math.min(1, t / scene.duration);
			c.fillStyle = "rgba(230,237,243,0.12)";
			c.fillRect(0, H - 2, W, 2);
			c.fillStyle = OWN;
			c.fillRect(0, H - 2, W * progress, 2);
		}

		if (scene.duration && t >= scene.duration - 0.01) {
			c.fillStyle = "rgba(7,14,23,0.45)";
			c.fillRect(0, 0, W, H);
			c.fillStyle = "#e6edf3";
			c.textAlign = "center";
			c.font = "600 11px ui-monospace, SFMono-Regular, Menlo, monospace";
			c.fillText("ACTION COMPLETE", W / 2, H / 2 - 5);
			c.fillStyle = "rgba(230,237,243,0.55)";
			c.font = "400 9px ui-monospace, SFMono-Regular, Menlo, monospace";
			c.fillText("Press replay to run it again", W / 2, H / 2 + 11);
		}
	}
</script>

<section class="mt-4 rounded-lg border border-line/20 bg-surface-1 p-3">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div>
			<h2 class="text-sm font-semibold text-heading">Action replay</h2>
			<p class="text-[11px] text-fg-muted">Recent hits involving your state, shell by shell.</p>
		</div>
		<div class="flex items-center gap-1">
			<Button
				size="xs"
				variant="secondary"
				icon={playing ? FluentPause20Filled : FluentPlay20Filled}
				onclick={() => (playing ? pause() : play())}
				disabled={!scene.duration}
			>
				{playing ? "Pause" : "Play"}
			</Button>
			<Button
				size="xs"
				variant="ghost"
				icon={FluentArrowClockwise20Filled}
				onclick={() => {
					time = 0;
					draw(0);
					play();
				}}
				disabled={!scene.duration}
				aria-label="Replay from the start"
			>
				Replay
			</Button>
		</div>
	</div>

	<div
		bind:this={wrap}
		class="relative mt-2 aspect-[4/3] w-full overflow-hidden rounded-sm bg-[#08101a] sm:aspect-[16/6]"
	>
		<canvas
			bind:this={canvas}
			class="absolute inset-0 h-full w-full"
			aria-label="Animated replay of recent fleet hits involving your state"
		></canvas>
		{#if !scene.duration}
			<p class="absolute inset-0 grid place-items-center px-4 text-center text-xs text-fg-muted">
				No recent fleet actions to replay. Engagements appear here as they are logged.
			</p>
		{/if}
	</div>
</section>
