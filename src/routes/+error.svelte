<!-- src/routes/+error.svelte -->
<!-- A field report for anything that went wrong: the same visual language as
     the sign-in screen, with the status treated like a case number and the
     request ID kept prominent for support. -->
<script lang="ts">
	import { page } from "$app/state";
	import { onMount } from "svelte";
	import FluentEmojiCompass from "~icons/fluent-emoji/compass";
	import FluentEmojiKey from "~icons/fluent-emoji/key";
	import FluentEmojiLocked from "~icons/fluent-emoji/locked";
	import FluentEmojiRadioactive from "~icons/fluent-emoji/radioactive";
	import FluentEmojiWarning from "~icons/fluent-emoji/warning";
	import FluentEmojiLeftArrow from "~icons/fluent-emoji/left-arrow";
	import FluentEmojiEnvelopeWithArrow from "~icons/fluent-emoji/envelope-with-arrow";
	import FluentArrowRight20Filled from "~icons/fluent/arrow-right-20-filled";
	import FluentCopy20Filled from "~icons/fluent/copy-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import { PUBLIC_TELEGRAM_BOT_USERNAME } from "$app/env/public";
	import Button from "#lib/component/ui/Button.svelte";
	import Seo from "#lib/component/Seo.svelte";
	import AuthShowcase from "#lib/component/AuthShowcase.svelte";

	const botUsername = (PUBLIC_TELEGRAM_BOT_USERNAME || "RW_SupportBot").replace(/^@/, "");

	let canGoBack = $state(false);
	onMount(() => {
		canGoBack = history.length > 1;
	});

	const status = $derived(page.status || 500);
	const report = $derived.by(() => {
		switch (status) {
			case 404:
				return {
					icon: FluentEmojiCompass,
					label: "Nothing at this coordinate",
					title: "Page not found",
					text: "The route you followed doesn't lead anywhere. It may have moved, or the link may be out of date.",
					tone: "amber"
				};
			case 401:
				return {
					icon: FluentEmojiKey,
					label: "Identification required",
					title: "Please sign in",
					text: "This briefing is for signed-in personnel. Sign in with the Telegram bot to continue.",
					tone: "blue"
				};
			case 403:
				return {
					icon: FluentEmojiLocked,
					label: "Clearance denied",
					title: "Access denied",
					text: page.error?.message || "You don't have permission to open this file.",
					tone: "red"
				};
			case 500:
				return {
					icon: FluentEmojiRadioactive,
					label: "Systems offline",
					title: "Internal error",
					text: "Something unexpected happened while opening this page. The incident has been logged.",
					tone: "red"
				};
			default:
				return {
					icon: FluentEmojiWarning,
					label: "Unexpected result",
					title: `Error ${status}`,
					text: page.error?.message || "Something went wrong while loading this page.",
					tone: "amber"
				};
		}
	});

	const ReportIcon = $derived(report.icon);
	const trace = $derived.by(() => {
		const err = page.error;
		if (!err?.stack) return null;
		return err.cause ? `${err.stack}\n\nCause: ${err.cause}` : err.stack;
	});

	/** A stable pseudo case number per path, so a report reads like a file. */
	const caseNo = $derived.by(() => {
		let hash = 7;
		for (const char of page.url.pathname) hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
		return `IR-${status}-${hash.toString(16).toUpperCase().padStart(8, "0").slice(0, 6)}`;
	});

	const tone = $derived.by(() => {
		if (report.tone === "red")
			return { text: "text-error", bar: "bg-error/70", dot: "bg-error", ring: "border-error/25" };
		if (report.tone === "blue")
			return { text: "text-primary-fg", bar: "bg-primary/70", dot: "bg-primary", ring: "border-primary/25" };
		return { text: "text-warning", bar: "bg-warning/70", dot: "bg-warning", ring: "border-warning/25" };
	});

	const shortcuts = [
		{ label: "Dashboard", href: "/" },
		{ label: "Map", href: "/map" },
		{ label: "Forces", href: "/training" },
		{ label: "Intel", href: "/intel" }
	];

	let copied = $state(false);
	async function copyTrace() {
		if (!trace) return;
		try {
			await navigator.clipboard.writeText(trace);
			copied = true;
			setTimeout(() => (copied = false), 2000);
		} catch {
			copied = false;
		}
	}
</script>

<Seo title="Incident report · PsyOps" description="Something went wrong on PsyOps." robots="noindex, nofollow" />

<main class="relative isolate flex min-h-dvh w-full flex-col items-center justify-center overflow-hidden px-4 py-10">
	<AuthShowcase />

	<div class="relative z-10 w-full max-w-lg">
		<div class="panel animate-pop-in relative overflow-hidden rounded-sm">
			<div class="absolute inset-x-0 top-0 h-0.5 {tone.bar}" aria-hidden="true"></div>

			<!-- Report header -->
			<div
				class="flex items-center justify-between gap-3 border-b border-line/20 px-5 py-2.5 font-mono text-[10px] uppercase tracking-[0.24em] text-fg-muted"
			>
				<span class="flex min-w-0 items-center gap-2">
					<span
						class="inline-block size-1.5 shrink-0 rounded-full {tone.dot} motion-safe:animate-pulse"
						aria-hidden="true"
					></span>
					Incident report
				</span>
				<span class="truncate text-fg-faint">{caseNo}</span>
			</div>

			<div class="px-6 py-8 text-center sm:px-9">
				<div class="relative mx-auto w-fit">
					<span class="absolute -inset-5 rounded-full bg-surface-4/40 blur-xl" aria-hidden="true"></span>
					<span class="absolute -inset-3 rounded-full border {tone.ring}" aria-hidden="true"></span>
					<ReportIcon class="relative size-16" />
				</div>

				<p class="mt-5 font-mono text-[11px] uppercase tracking-[0.28em] {tone.text}">{report.label}</p>

				<div class="relative mt-2 flex items-center justify-center gap-3" aria-hidden="true">
					<span class="h-px w-10 bg-line/25"></span>
					<span class="font-mono text-6xl font-black leading-none tracking-tight text-fg/12">{status}</span>
					<span class="h-px w-10 bg-line/25"></span>
				</div>

				<h1 class="-mt-4 font-serif text-3xl font-bold text-fg">{report.title}</h1>
				<p class="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-fg-soft">{report.text}</p>

				{#if status !== 404}
					<p class="mt-3 break-all font-mono text-[11px] text-fg-muted">
						Route <span class="text-fg-body">{page.url.pathname}</span>
					</p>
				{/if}

				{#if status === 404}
					<div class="mt-5 flex flex-wrap justify-center gap-1.5">
						{#each shortcuts as shortcut (shortcut.href)}
							<Button href={shortcut.href} size="xs" variant="ghost">{shortcut.label}</Button>
						{/each}
					</div>
				{/if}

				{#if page.error?.requestId}
					<div class="mt-5 rounded-sm border border-line/20 bg-surface-2/60 px-3 py-2.5 text-left">
						<p class="font-mono text-[10px] uppercase tracking-wide text-fg-muted">Request ID</p>
						<p class="mt-0.5 select-all font-mono text-xs font-semibold text-fg-body">
							{page.error.requestId}
						</p>
						<p class="mt-1 text-[11px] text-fg-muted">Please include this when reporting the issue.</p>
					</div>
				{/if}

				{#if page.error?.isAdmin && trace}
					<div class="mt-5 text-left">
						<div class="flex items-center justify-between gap-2">
							<p class="font-mono text-[10px] uppercase tracking-wide text-fg-muted">Admin trace</p>
							<Button
								size="xs"
								variant="secondary"
								icon={copied ? FluentCheckmark20Filled : FluentCopy20Filled}
								onclick={copyTrace}
							>
								{copied ? "Copied" : "Copy"}
							</Button>
						</div>
						<pre
							class="mt-2 max-h-64 overflow-auto rounded-sm border border-line/20 bg-surface-0 p-3 font-mono text-[11px] leading-relaxed whitespace-pre-wrap break-all text-fg-soft">{trace}</pre>
					</div>
				{/if}

				<div class="mt-6 flex flex-col gap-2">
					{#if status === 401}
						<Button href="/auth/login" variant="primary" size="lg" block icon={FluentArrowRight20Filled}>
							Sign in with the bot
						</Button>
					{:else if status >= 500}
						<Button variant="primary" size="lg" block onclick={() => location.reload()}>Try again</Button>
					{:else if canGoBack}
						<Button variant="primary" size="lg" block icon={FluentEmojiLeftArrow} onclick={() => history.back()}>
							Go back
						</Button>
					{:else}
						<Button href="/" variant="primary" size="lg" block icon={FluentArrowRight20Filled}>Go to dashboard</Button>
					{/if}

					<Button
						href={`https://t.me/${botUsername}`}
						variant="ghost"
						size="sm"
						block
						icon={FluentEmojiEnvelopeWithArrow}
					>
						Report this incident
					</Button>
				</div>
			</div>

			<div
				class="flex items-center justify-between gap-3 border-t border-line/20 px-5 py-2 font-mono text-[9px] uppercase tracking-[0.2em] text-fg-faint"
			>
				<span>PsyOps · Operations</span>
				<span class="truncate">{caseNo}</span>
			</div>
		</div>
	</div>
</main>
