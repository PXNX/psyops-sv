<!-- Battle replay: a small tactical screen that re-fights the stored rounds
     shell by shell. All timing and randomness come from battle-replay.ts, so
     the picture is deterministic and the scrubber can seek exactly. -->
<script lang="ts">
	import { onMount } from "svelte";
	import { prefersReducedMotion } from "svelte/motion";
	import Button from "#lib/component/ui/Button.svelte";
	import FluentPlay20Filled from "~icons/fluent/play-20-filled";
	import FluentPause20Filled from "~icons/fluent/pause-20-filled";
	import FluentArrowClockwise20Filled from "~icons/fluent/arrow-clockwise-20-filled";
	import {
		GROUND_Y,
		REPLAY_TIMING,
		ballisticAt,
		ballisticLaunch,
		buildReplayScene,
		hash32,
		mulberry32,
		roundIndexAt,
		roundProgress,
		sideStrengthAt,
		type ReplayRound,
		type ReplaySide,
		type ReplayShot
	} from "#lib/utils/battle-replay.js";

	interface Props {
		rounds: ReplayRound[];
		battleId: number;
		attacker: string;
		defender: string;
		terrain: string;
	}

	let { rounds, battleId, attacker, defender, terrain }: Props = $props();

	const scene = $derived(buildReplayScene(rounds, battleId));
	const SPEEDS = [1, 2, 4] as const;
	const SIDE_COLOR: Record<ReplaySide, string> = { attacker: "#f87171", defender: "#6aa8ff" };

	let wrap: HTMLDivElement;
	let canvas: HTMLCanvasElement;
	let ctx: CanvasRenderingContext2D | null = null;
	let W = 0;
	let H = 0;
	let dpr = 1;

	// The animation clock stays plain; only a throttled mirror feeds the DOM
	// scrubber, so a 60 fps replay doesn't re-render Svelte 60 times a second.
	let time = 0;
	let uiTime = $state(0);
	let playing = $state(false);
	let speed = $state(1);
	let speedIndex = $state(0);
	let raf: number | null = null;
	let last = 0;
	let lastUi = 0;
	let hasPlayed = false;

	const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
	const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

	onMount(() => {
		ctx = canvas.getContext("2d");
		const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

		const resize = () => {
			const rect = wrap.getBoundingClientRect();
			W = Math.max(1, rect.width);
			H = Math.max(1, rect.height);
			dpr = Math.min(2, window.devicePixelRatio || 1);
			canvas.width = Math.round(W * dpr);
			canvas.height = Math.round(H * dpr);
			ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
			draw(time);
		};
		const observer = new ResizeObserver(resize);
		observer.observe(wrap);
		resize();

		// Play once when the replay first scrolls into view; never under
		// reduced motion, where the still frame plus controls is enough.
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
		if (last) time = Math.min(scene.duration, time + Math.min(0.05, (ts - last) / 1000) * speed);
		last = ts;
		draw(time);
		if (ts - lastUi > 100) {
			uiTime = time;
			lastUi = ts;
		}
		if (time >= scene.duration) {
			playing = false;
			uiTime = time;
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
		uiTime = time;
		draw(time);
	}

	function seek(value: number) {
		time = Math.min(scene.duration, Math.max(0, value));
		uiTime = time;
		draw(time);
	}

	function cycleSpeed() {
		speedIndex = (speedIndex + 1) % SPEEDS.length;
		speed = SPEEDS[speedIndex]!;
	}

	// ── Drawing ─────────────────────────────────────────────────────────────

	function draw(t: number) {
		const c = ctx;
		if (!c || !W || !H) return;
		c.clearRect(0, 0, W, H);
		const horizon = GROUND_Y * H;

		const sky = c.createLinearGradient(0, 0, 0, H);
		sky.addColorStop(0, "#0a101d");
		sky.addColorStop(0.7, "#0d1727");
		sky.addColorStop(1, "#070b13");
		c.fillStyle = sky;
		c.fillRect(0, 0, W, H);

		const glow = c.createRadialGradient(W / 2, horizon, 0, W / 2, horizon, W * 0.55);
		glow.addColorStop(0, "rgba(56,110,190,0.16)");
		glow.addColorStop(1, "rgba(56,110,190,0)");
		c.fillStyle = glow;
		c.fillRect(0, 0, W, H);

		drawStars(c, t);
		drawGroundGrid(c, horizon);
		drawTerrain(c, horizon);

		const shake = impactShake(t);
		c.save();
		c.translate(shake.x, shake.y);
		drawUnits(c, t, horizon);
		drawShots(c, t);
		c.restore();

		drawHud(c, t);
	}

	function drawStars(c: CanvasRenderingContext2D, t: number) {
		const rng = mulberry32(hash32(battleId, 0x57a2));
		c.fillStyle = "#cfe2ff";
		for (let i = 0; i < 34; i++) {
			const x = rng() * W;
			const y = rng() * H * 0.5;
			const size = 0.5 + rng() * 1.1;
			const twinkle = 0.18 + 0.16 * Math.sin(t * 1.8 + i * 2.1);
			c.globalAlpha = Math.max(0.06, twinkle);
			c.beginPath();
			c.arc(x, y, size, 0, Math.PI * 2);
			c.fill();
		}
		c.globalAlpha = 1;
	}

	function drawGroundGrid(c: CanvasRenderingContext2D, horizon: number) {
		c.save();
		c.strokeStyle = "rgba(110,150,210,0.10)";
		c.lineWidth = 1;
		for (let i = -6; i <= 6; i++) {
			c.beginPath();
			c.moveTo(W / 2 + i * W * 0.02, horizon);
			c.lineTo(W / 2 + i * W * 0.34, H);
			c.stroke();
		}
		for (let k = 1; k <= 6; k++) {
			const y = horizon + (H - horizon) * (k / 6) ** 2;
			c.beginPath();
			c.moveTo(0, y);
			c.lineTo(W, y);
			c.stroke();
		}
		c.restore();
	}

	function ridge(u: number, kind: string): number {
		const k = kind.toLowerCase();
		if (k.includes("mountain")) return 0.055 + 0.075 * Math.abs(Math.sin(u * 13 + 1.2));
		if (k.includes("hill")) return 0.025 + 0.045 * (0.5 + 0.5 * Math.sin(u * 8 + 0.6));
		if (k.includes("urban") || k.includes("city")) return 0.02 + ((u * 37) % 1) * 0.045;
		if (k.includes("forest")) return 0.018 + (Math.sin(u * 43) > 0.25 ? 0.03 : 0);
		if (k.includes("desert")) return 0.012 + 0.018 * (0.5 + 0.5 * Math.sin(u * 5));
		if (k.includes("plain")) return 0.012 + 0.008 * Math.sin(u * 11);
		return 0.018 + 0.012 * Math.sin(u * 7);
	}

	function drawTerrain(c: CanvasRenderingContext2D, horizon: number) {
		for (const layer of [
			{ scale: 1.7, fill: "#0a1220", rim: "rgba(110,150,210,0.10)" },
			{ scale: 1, fill: "#080e18", rim: "rgba(110,150,210,0.22)" }
		]) {
			c.beginPath();
			c.moveTo(0, H);
			c.lineTo(0, horizon);
			for (let i = 0; i <= 48; i++) {
				const u = i / 48;
				c.lineTo(u * W, horizon - ridge(u, terrain) * H * layer.scale);
			}
			c.lineTo(W, horizon);
			c.lineTo(W, H);
			c.closePath();
			c.fillStyle = layer.fill;
			c.fill();
			c.strokeStyle = layer.rim;
			c.lineWidth = 1;
			c.stroke();
		}
	}

	function unitCount(side: ReplaySide, t: number): number {
		const idx = roundIndexAt(scene, t);
		const span = idx >= 0 ? scene.spans[idx] : null;
		if (!span) return 1;
		return Math.min(6, Math.max(1, Math.round(side === "attacker" ? span.attackersEngaged : span.defendersEngaged)));
	}

	function drawUnits(c: CanvasRenderingContext2D, t: number, horizon: number) {
		for (const side of ["attacker", "defender"] as const) {
			const count = unitCount(side, t);
			const baseX = side === "attacker" ? W * 0.12 : W * 0.88;
			const toward = side === "attacker" ? 1 : -1;
			const color = SIDE_COLOR[side];
			for (let i = 0; i < count; i++) {
				const col = Math.floor(i / 3);
				const row = i % 3;
				const x = baseX + toward * col * 13;
				const y = horizon - 16 - row * 15;
				c.save();
				c.shadowColor = color;
				c.shadowBlur = 6;
				c.fillStyle = color;
				c.globalAlpha = 0.9;
				c.beginPath();
				c.moveTo(x, y - 6);
				c.lineTo(x + 3, y - 2);
				c.lineTo(x + 3, y + 4);
				c.lineTo(x, y + 7);
				c.lineTo(x - 3, y + 4);
				c.lineTo(x - 3, y - 2);
				c.closePath();
				c.fill();
				c.restore();
			}
		}
	}

	function drawShots(c: CanvasRenderingContext2D, t: number) {
		scene.shots.forEach((shot, index) => {
			const local = t - shot.start;
			if (local < 0) return;
			const gravity = REPLAY_TIMING.gravity;
			const velocity = ballisticLaunch(shot.from, shot.to, shot.flight, gravity);
			const color = SIDE_COLOR[shot.side];

			if (local <= shot.flight) {
				const head = ballisticAt(shot.from, velocity, local, gravity);
				// Tracer tail: a few samples behind the shell, fading out.
				for (let k = 5; k >= 0; k--) {
					const back = Math.max(0, local - k * 0.025);
					const p = ballisticAt(shot.from, velocity, back, gravity);
					c.strokeStyle = color;
					c.globalAlpha = ((6 - k) / 6) * 0.55;
					c.lineWidth = 0.8 + shot.power * 1.4;
					c.beginPath();
					c.moveTo(p.x * W, p.y * H);
					c.lineTo(head.x * W, head.y * H);
					c.stroke();
				}
				c.globalAlpha = 0.95;
				c.fillStyle = color;
				c.beginPath();
				c.arc(head.x * W, head.y * H, 1.3 + shot.power * 1.5, 0, Math.PI * 2);
				c.fill();
				// Muzzle flash in the first frames of the shot.
				if (local < 0.09) {
					const a = 1 - local / 0.09;
					c.globalAlpha = a * 0.8;
					c.fillStyle = "#f4f8ff";
					c.beginPath();
					c.arc(shot.from.x * W, shot.from.y * H, 2 + a * 4, 0, Math.PI * 2);
					c.fill();
				}
				c.globalAlpha = 1;
				return;
			}

			const tau = local - shot.flight;
			if (tau > REPLAY_TIMING.impactLife) return;
			drawImpact(c, shot, tau, index);
		});
	}

	function drawImpact(c: CanvasRenderingContext2D, shot: ReplayShot, tau: number, index: number) {
		const life = REPLAY_TIMING.impactLife;
		const fade = clamp01(1 - tau / life);
		const x = shot.to.x * W;
		const y = shot.to.y * H;
		const color = SIDE_COLOR[shot.side];

		c.globalAlpha = fade * 0.9;
		c.fillStyle = "#fff4d6";
		c.beginPath();
		c.arc(x, y, 1.5 + shot.power * 3 * fade, 0, Math.PI * 2);
		c.fill();

		c.strokeStyle = color;
		c.globalAlpha = fade * 0.5;
		c.lineWidth = 1;
		c.beginPath();
		c.arc(x, y, 3 + (1 - fade) * (8 + shot.power * 14), 0, Math.PI * 2);
		c.stroke();

		const rng = mulberry32(hash32(shot.round, index, 0x1a3f));
		for (let s = 0; s < 7; s++) {
			const angle = rng() * Math.PI * 2;
			const speed = 30 + rng() * 80;
			const vx = Math.cos(angle) * speed;
			const vy = Math.sin(angle) * speed - 25;
			const px = x + vx * tau;
			const py = y + vy * tau + 0.5 * 220 * tau * tau;
			c.globalAlpha = fade * 0.8;
			c.fillStyle = s % 3 === 0 ? "#fff4d6" : color;
			c.beginPath();
			c.arc(px, py, 0.8 + rng() * 1.1, 0, Math.PI * 2);
			c.fill();
		}

		// Smoke rising from the impact.
		c.globalAlpha = fade * 0.18;
		c.fillStyle = "#9aa7b8";
		c.beginPath();
		c.arc(x, y - tau * 22, 3 + tau * 16, 0, Math.PI * 2);
		c.fill();

		if (shot.damage > 0) {
			c.globalAlpha = fade;
			c.fillStyle = color;
			c.font = "600 11px ui-monospace, SFMono-Regular, Menlo, monospace";
			c.textAlign = "center";
			c.textBaseline = "middle";
			c.fillText(`-${shot.damage}`, x, y - 10 - tau * 30);
		}
		c.globalAlpha = 1;
	}

	/** A tiny camera kick from shells that just landed, capped and decaying. */
	function impactShake(t: number): { x: number; y: number } {
		let power = 0;
		for (const shot of scene.shots) {
			const tau = t - shot.start - shot.flight;
			if (tau >= 0 && tau < 0.18) power += shot.power * (1 - tau / 0.18);
		}
		const amplitude = Math.min(1, power) * 2.6;
		return {
			x: Math.sin(t * 153) * amplitude,
			y: Math.cos(t * 197) * amplitude * 0.6
		};
	}

	function fitText(c: CanvasRenderingContext2D, text: string, maxWidth: number): string {
		if (c.measureText(text).width <= maxWidth) return text;
		let cut = text;
		while (cut.length > 1 && c.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
		return `${cut}…`;
	}

	function drawHud(c: CanvasRenderingContext2D, t: number) {
		const strength = sideStrengthAt(scene, t);
		c.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";
		c.textBaseline = "middle";

		for (const side of ["attacker", "defender"] as const) {
			const align = side === "attacker" ? "left" : "right";
			const x = side === "attacker" ? 14 : W - 14;
			const color = SIDE_COLOR[side];
			const name = side === "attacker" ? attacker : defender;
			c.textAlign = align;
			c.fillStyle = color;
			c.globalAlpha = 0.9;
			c.fillText(fitText(c, name.toUpperCase(), Math.min(170, W * 0.32)), x, 16);
			c.globalAlpha = 1;

			const barWidth = Math.min(96, W * 0.2);
			const barX = align === "left" ? x : x - barWidth;
			c.fillStyle = "rgba(255,255,255,0.12)";
			c.fillRect(barX, 25, barWidth, 3);
			c.fillStyle = color;
			c.fillRect(barX, 25, barWidth * strength[side], 3);
		}

		// Round banner: fades in and out so it never sits on the action.
		const idx = roundIndexAt(scene, t);
		const span = idx >= 0 ? scene.spans[idx] : null;
		if (span && t < scene.duration - 0.2) {
			const progress = roundProgress(span, t);
			const alpha = clamp01(Math.min(progress / 0.1, (1 - progress) / 0.14));
			c.globalAlpha = alpha * 0.9;
			c.fillStyle = "#e6edf3";
			c.textAlign = "center";
			c.font = "600 11px ui-monospace, SFMono-Regular, Menlo, monospace";
			c.fillText(`ROUND ${span.round}`, W / 2, 16);
			c.fillStyle = "rgba(230,237,243,0.25)";
			c.fillRect(W / 2 - 24, 25, 48, 2);
			c.fillStyle = "#e6edf3";
			c.fillRect(W / 2 - 24, 25, 48 * progress, 2);
			c.globalAlpha = 1;
		}

		if (scene.duration && t >= scene.duration - 0.01) {
			c.fillStyle = "rgba(7,11,19,0.5)";
			c.fillRect(0, 0, W, H);
			c.fillStyle = "#e6edf3";
			c.textAlign = "center";
			c.font = "600 12px ui-monospace, SFMono-Regular, Menlo, monospace";
			c.fillText("REPLAY COMPLETE", W / 2, H / 2 - 6);
			c.fillStyle = "rgba(230,237,243,0.55)";
			c.font = "400 10px ui-monospace, SFMono-Regular, Menlo, monospace";
			c.fillText("Press replay to watch the battle again", W / 2, H / 2 + 12);
		}
	}
</script>

<div class="panel-muted overflow-hidden rounded-sm">
	<div class="flex flex-wrap items-center justify-between gap-3 border-b border-line/10 px-4 py-3">
		<div>
			<h3 class="section-title">Battle replay</h3>
			<p class="mt-1 text-xs text-fg-muted">Every round, shell by shell.</p>
		</div>
		<div class="flex items-center gap-2">
			<Button
				size="sm"
				variant="secondary"
				icon={playing ? FluentPause20Filled : FluentPlay20Filled}
				onclick={() => (playing ? pause() : play())}
				disabled={!scene.duration}
			>
				{playing ? "Pause" : "Play"}
			</Button>
			<Button size="sm" variant="ghost" onclick={cycleSpeed} aria-label="Playback speed">
				{SPEEDS[speedIndex]}×
			</Button>
			<Button
				size="sm"
				variant="ghost"
				icon={FluentArrowClockwise20Filled}
				onclick={() => {
					seek(0);
					play();
				}}
				disabled={!scene.duration}
				aria-label="Replay from the start"
			>
				Replay
			</Button>
		</div>
	</div>

	<div bind:this={wrap} class="relative aspect-[4/3] w-full bg-surface-0 sm:aspect-[16/7]">
		<canvas
			bind:this={canvas}
			class="absolute inset-0 h-full w-full"
			aria-label={`Animated replay of ${rounds.length} battle rounds between ${attacker} and ${defender}`}
		></canvas>
		{#if !scene.duration}
			<p class="absolute inset-0 grid place-items-center px-4 text-center text-sm text-fg-muted">
				No rounds to replay yet.
			</p>
		{/if}
	</div>

	<div class="flex items-center gap-3 border-t border-line/10 px-4 py-3">
		<input
			type="range"
			class="min-w-0 flex-1 accent-primary"
			min="0"
			max={Math.max(0.01, scene.duration)}
			step="0.01"
			value={uiTime}
			oninput={(event) => seek(Number(event.currentTarget.value))}
			aria-label="Replay position"
			disabled={!scene.duration}
		/>
		<span class="w-20 shrink-0 text-right font-mono text-[10px] text-fg-muted">
			{clock(uiTime)} / {clock(scene.duration)}
		</span>
	</div>
</div>
