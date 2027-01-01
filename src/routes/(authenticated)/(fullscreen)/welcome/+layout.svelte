<!-- src/routes/(authenticated)/(fullscreen)/welcome/+layout.svelte -->
<script lang="ts">
	const { children } = $props();
</script>

<div class="relative flex min-h-dvh flex-col items-center overflow-hidden px-4 py-6 sm:py-10">
	<!-- Quiet moving backdrop: a paper-like field with drifting ink marks. -->
	<div class="welcome-field pointer-events-none absolute inset-0" aria-hidden="true">
		<span class="ink ink-a"></span>
		<span class="ink ink-b"></span>
		<span class="ink ink-c"></span>
		<span class="ink ink-d"></span>
	</div>

	<main id="main-content" class="relative z-10 flex w-full max-w-5xl flex-1 flex-col items-center">
		<header class="w-full max-w-2xl">
			<div class="flex min-w-0 items-center gap-2 font-mono text-[10px] tracking-[0.24em] text-fg-muted uppercase">
				<span
					class="grid size-6 shrink-0 place-items-center rounded-sm border border-primary/30 bg-primary/12 font-serif text-xs font-bold text-primary-fg"
				>
					P
				</span>
				<span class="break-words">Founding ledger</span>
			</div>
		</header>

		<div class="flex w-full flex-1 flex-col items-center justify-center py-6 sm:py-8">
			{@render children()}
		</div>
	</main>
</div>

<style>
	.welcome-field {
		background:
			radial-gradient(circle at 20% 15%, color-mix(in oklab, var(--color-primary) 10%, transparent), transparent 45%),
			radial-gradient(circle at 85% 80%, color-mix(in oklab, var(--color-positive) 8%, transparent), transparent 40%);
	}
	.ink {
		position: absolute;
		border-radius: 9999px;
		filter: blur(38px);
		opacity: 0.28;
		animation: ink-drift 18s ease-in-out infinite;
	}
	.ink-a {
		inset: -8% auto auto 8%;
		width: 22rem;
		height: 22rem;
		background: var(--color-primary);
	}
	.ink-b {
		inset: 10% 4% auto auto;
		width: 18rem;
		height: 18rem;
		background: var(--color-politics);
		animation-delay: -5s;
	}
	.ink-c {
		inset: auto auto 2% 18%;
		width: 24rem;
		height: 24rem;
		background: var(--color-positive);
		animation-delay: -9s;
	}
	.ink-d {
		inset: auto 8% 12% auto;
		width: 14rem;
		height: 14rem;
		background: var(--color-warning);
		animation-delay: -13s;
	}
	@keyframes ink-drift {
		0%,
		100% {
			transform: translate3d(0, 0, 0) scale(1);
		}
		50% {
			transform: translate3d(2rem, -1.5rem, 0) scale(1.12);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.ink {
			animation: none;
		}
	}
</style>
