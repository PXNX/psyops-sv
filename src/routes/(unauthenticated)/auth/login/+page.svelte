<script lang="ts">
	import * as m from "#lib/paraglide/messages.js";
	import { goto } from "$app/navigation";
	import { onMount } from "svelte";
	import LogosGoogleIcon from "~icons/logos/google-icon";
	import FluentEmojiEnvelopeWithArrow from "~icons/fluent-emoji/envelope-with-arrow";
	import { PUBLIC_TELEGRAM_BOT_USERNAME } from "$app/env/public";
	import { page } from "$app/state";
	import Button from "#lib/component/ui/Button.svelte";
	import Seo from "#lib/component/Seo.svelte";
	import AuthShowcase from "#lib/component/AuthShowcase.svelte";

	const botUsername = (PUBLIC_TELEGRAM_BOT_USERNAME || "RW_SupportBot").replace(/^@/, "");
	const botLink = `https://t.me/${botUsername}?start=login`;
	const next = $derived(page.url.searchParams.get("next") || "/");

	const errorMessages: Record<string, string> = {
		missing_params: "The bot login link expired. Please try again.",
		invalid_signature: "Telegram couldn't verify that login. Please start again from the bot.",
		auth_expired: "That login took too long. Open the bot again and use a fresh button.",
		server_error: "Something went wrong while signing you in. Please try again."
	};
	const authError = $derived.by(() => {
		const code = page.url.searchParams.get("error");
		return code ? (errorMessages[code] ?? "Sign-in failed. Please try again.") : null;
	});

	let awaitingBot = $state(false);
	let pollTimer: ReturnType<typeof setInterval> | undefined;
	let polls = 0;

	function startWaiting() {
		awaitingBot = true;
		polls = 0;
		clearInterval(pollTimer);
		pollTimer = setInterval(async () => {
			try {
				const res = await fetch("/api/auth/status");
				const data = (await res.json()) as { authenticated?: boolean };
				if (data.authenticated) {
					clearInterval(pollTimer);
					await goto(next);
					return;
				}
			} catch {
				// Keep waiting; a dropped poll is not a failed login.
			}
			if (++polls >= 40) {
				clearInterval(pollTimer);
				awaitingBot = false;
			}
		}, 3000);
	}

	onMount(() => () => clearInterval(pollTimer));
</script>

<Seo title="Sign in · PsyOps" description="Sign in to PsyOps with the Telegram bot." robots="noindex, follow" />

<div class="relative isolate flex min-h-dvh w-full flex-col overflow-hidden">
	<AuthShowcase />

	<div class="relative z-10 flex flex-1 flex-col items-center justify-center px-4 py-8 sm:py-12">
		<div class="w-full max-w-md space-y-5">
			<div
				class="flex items-center justify-center gap-2 font-mono text-[10px] tracking-[0.24em] text-fg-muted uppercase"
			>
				<span class="h-px w-5 bg-primary/70" aria-hidden="true"></span>
				Field ledger · secure entry
				<span class="h-px w-5 bg-primary/70" aria-hidden="true"></span>
			</div>

			<div class="panel space-y-6 rounded-sm p-6 shadow-2xl sm:p-8">
				<div class="flex flex-col items-center text-center">
					<div class="panel grid size-20 place-items-center rounded-sm">
						<img loading="lazy" decoding="async" alt="PsyOps logo" class="size-16" src="/logo.svg" />
					</div>
					<h1 class="mt-4 font-serif text-3xl leading-tight font-bold text-heading">Welcome</h1>
					<p class="mt-1.5 text-sm text-fg-muted">Sign in to continue to the console.</p>
				</div>

				{#if authError}
					<p
						class="rounded-sm border border-error/30 bg-error/10 px-3 py-2 text-center text-sm text-error break-words"
						role="alert"
					>
						{authError}
					</p>
				{/if}

				<div class="space-y-3">
					<a
						href={botLink}
						target="_blank"
						rel="noopener noreferrer"
						onclick={startWaiting}
						class="tap-target inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-sm border border-[#24A1DE]/60 bg-[#24A1DE] px-4 py-3 font-semibold text-primary-content shadow-lg transition-colors hover:bg-[#2094cc] focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-surface-1 focus-visible:outline-none"
					>
						<svg class="size-6 shrink-0" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
							<path
								d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.894 8.221l-1.97 9.28c-.145.658-.537.818-1.084.508l-3-2.21-1.446 1.394c-.16.16-.295.295-.605.295-.042 0-.084 0-.126-.01l.21-3.051 5.56-5.023c.242-.213-.054-.328-.373-.115L6.765 13.08l-2.994-.924c-.651-.204-.666-.651.136-.968l11.708-4.514c.54-.203 1.01.122.84.953z"
							></path>
						</svg>
						<span>Sign up with Telegram</span>
					</a>

					{#if awaitingBot}
						<p
							class="flex items-center justify-center gap-2 text-center text-xs text-fg-muted"
							role="status"
							aria-live="polite"
						>
							<span class="loading loading-spinner loading-xs"></span>
							Waiting for Telegram…
						</p>
					{/if}

					<Button href="/auth/login/google" variant="secondary" size="lg" block icon={LogosGoogleIcon} class="gap-3">
						<span class="font-semibold">{m.signUp({ provider: "Google" })}</span>
					</Button>
				</div>

				<p class="text-center text-xs leading-relaxed text-fg-muted">
					By signing up you agree to our
					<a class="tap-target font-semibold text-primary-fg hover:text-primary-hover hover:underline" href="/terms">
						{m.termsOfService()}
					</a>
					and
					<a class="tap-target font-semibold text-primary-fg hover:text-primary-hover hover:underline" href="/privacy">
						{m.privacyPolicy()}
					</a>.
				</p>
			</div>
		</div>
	</div>

	<footer class="relative z-10 flex justify-center px-4 pt-2 pb-6 sm:pb-8">
		<Button
			href={`https://t.me/${botUsername}`}
			target="_blank"
			rel="noopener noreferrer"
			variant="ghost"
			size="lg"
			block
			icon={FluentEmojiEnvelopeWithArrow}
			class="max-w-md gap-3"
		>
			<span>{m.needHelp()}</span>
		</Button>
	</footer>
</div>
