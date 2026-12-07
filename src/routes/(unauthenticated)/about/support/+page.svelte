<!-- Support: contact and bug report forms that compose a mail draft, plus
     links to the self-service docs. -->
<script lang="ts">
	import Seo from "#lib/component/Seo.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import AboutHeader from "#lib/component/about/AboutHeader.svelte";
	import { Button } from "#lib/component/ui/index.js";
	import FluentChat20Filled from "~icons/fluent/chat-20-filled";
	import FluentBug20Filled from "~icons/fluent/bug-20-filled";
	import FluentMail20Filled from "~icons/fluent/mail-20-filled";
	import FluentBookOpen20Filled from "~icons/fluent/book-open-20-filled";
	import FluentQuestion20Filled from "~icons/fluent/question-20-filled";
	import FluentPersonShield24Regular from "~icons/fluent/person-shield-24-regular";
	import FluentDocumentText20Filled from "~icons/fluent/document-text-20-filled";
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";

	const contactEmail = "support@psyops.app";
	let contact = $state({ name: "", email: "", subject: "", message: "" });
	let bug = $state({ title: "", description: "", severity: "Low - Minor issue" });

	function mail(subject: string, body: string) {
		window.location.assign(
			`mailto:${contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
		);
	}

	function sendContact(event: SubmitEvent) {
		event.preventDefault();
		mail(contact.subject || "Contact from PsyOps", `From: ${contact.name} <${contact.email}>\n\n${contact.message}`);
	}

	function sendBug(event: SubmitEvent) {
		event.preventDefault();
		mail(`[Bug] ${bug.title}`, `Severity: ${bug.severity}\n\n${bug.description}`);
	}

	const helpLinks = [
		{
			href: "/docs/faq",
			title: "FAQ",
			description: "Quick answers to common questions.",
			icon: FluentQuestion20Filled
		},
		{
			href: "/docs",
			title: "Documentation",
			description: "Guides for every game system.",
			icon: FluentBookOpen20Filled
		},
		{
			href: "/about/privacy",
			title: "Privacy Policy",
			description: "What we store and your rights.",
			icon: FluentPersonShield24Regular
		},
		{
			href: "/about/terms",
			title: "Terms of Service",
			description: "The rules for playing here.",
			icon: FluentDocumentText20Filled
		}
	];
</script>

<Seo
	title="Support · PsyOps"
	description="Contact the PsyOps team, ask a question or report a bug. We are here to help with the game and your account."
/>

<PageContainer maxWidth="5xl" class="py-12">
	<div class="animate-soft-in space-y-6">
		<AboutHeader
			title="Support"
			description="Questions, feedback or something broken? Pick a channel below or write to us directly."
			section="Help"
			icon={FluentChat20Filled}
			tone="friendly"
		>
			{#snippet actions()}
				<Button href="mailto:{contactEmail}" variant="secondary" size="sm" icon={FluentMail20Filled}>
					{contactEmail}
				</Button>
			{/snippet}
		</AboutHeader>

		<div class="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
			<div class="min-w-0 space-y-4">
				<section class="panel rounded-sm p-5" aria-labelledby="contact-heading">
					<h2 id="contact-heading" class="flex items-center gap-2 font-serif text-xl text-heading">
						<span
							class="flex size-8 items-center justify-center rounded-sm border border-friendly/30 bg-friendly-bg/18 text-friendly-fg"
						>
							<FluentMail20Filled class="size-4" />
						</span>
						Contact us
					</h2>
					<form class="mt-4 space-y-3" onsubmit={sendContact}>
						<div class="grid gap-3 sm:grid-cols-2">
							<label class="block">
								<span class="field-label">Name</span>
								<input
									class="field-control w-full rounded-sm px-3 py-2 text-sm"
									bind:value={contact.name}
									autocomplete="name"
								/>
							</label>
							<label class="block">
								<span class="field-label">Email</span>
								<input
									type="email"
									class="field-control w-full rounded-sm px-3 py-2 text-sm"
									bind:value={contact.email}
									autocomplete="email"
								/>
							</label>
						</div>
						<label class="block">
							<span class="field-label">Subject</span>
							<input class="field-control w-full rounded-sm px-3 py-2 text-sm" bind:value={contact.subject} />
						</label>
						<label class="block">
							<span class="field-label">Message <span class="text-hostile-fg" aria-hidden="true">*</span></span>
							<textarea
								rows="5"
								required
								class="field-control w-full rounded-sm px-3 py-2 text-sm"
								bind:value={contact.message}
								aria-describedby="contact-hint"></textarea>
						</label>
						<p id="contact-hint" class="field-hint">
							This opens a draft in your email app; nothing is sent from this page.
						</p>
						<div class="flex flex-wrap items-center gap-2">
							<Button type="submit" variant="primary" disabled={!contact.message.trim()}>Open email</Button>
							<Button href="/docs/faq" variant="ghost" size="sm" iconRight={FluentChevronRight20Filled}>
								Check the FAQ first
							</Button>
						</div>
					</form>
				</section>

				<section class="panel rounded-sm p-5" aria-labelledby="bug-heading">
					<h2 id="bug-heading" class="flex items-center gap-2 font-serif text-xl text-heading">
						<span
							class="flex size-8 items-center justify-center rounded-sm border border-hostile/30 bg-hostile/10 text-hostile-fg"
						>
							<FluentBug20Filled class="size-4" />
						</span>
						Report a bug
					</h2>
					<form class="mt-4 space-y-3" onsubmit={sendBug}>
						<label class="block">
							<span class="field-label">Title <span class="text-hostile-fg" aria-hidden="true">*</span></span>
							<input required class="field-control w-full rounded-sm px-3 py-2 text-sm" bind:value={bug.title} />
						</label>
						<label class="block">
							<span class="field-label">What happened?</span>
							<textarea
								rows="5"
								class="field-control w-full rounded-sm px-3 py-2 text-sm"
								bind:value={bug.description}
								aria-describedby="bug-hint"
								placeholder="What did you expect, and what happened instead? Steps to reproduce help a lot."></textarea>
						</label>
						<label class="block sm:max-w-xs">
							<span class="field-label">Severity</span>
							<select class="field-control w-full rounded-sm px-3 py-2 text-sm" bind:value={bug.severity}>
								<option>Low - Minor issue</option>
								<option>Medium - Affects functionality</option>
								<option>High - Major issue</option>
								<option>Critical - App breaking</option>
							</select>
						</label>
						<p id="bug-hint" class="field-hint">
							Include your account name, the page and any error message so we can reproduce it.
						</p>
						<Button type="submit" variant="secondary" disabled={!bug.title.trim()}>Open report</Button>
					</form>
				</section>
			</div>

			<aside class="min-w-0">
				<section class="panel rounded-sm p-5" aria-labelledby="help-heading">
					<h2 id="help-heading" class="section-title">Help yourself first</h2>
					<ul class="mt-3 space-y-2">
						{#each helpLinks as link (link.href)}
							<li>
								<a
									href={link.href}
									class="panel-interactive soft-lift group flex items-start gap-3 rounded-sm p-3 no-underline"
								>
									<span
										class="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-sm border border-line/20 bg-surface-2 text-fg-muted group-hover:text-primary-fg"
									>
										<link.icon class="size-4" />
									</span>
									<span class="min-w-0 flex-1">
										<span class="block text-sm font-medium text-fg group-hover:text-primary-hover">{link.title}</span>
										<span class="mt-0.5 block text-xs text-fg-muted">{link.description}</span>
									</span>
									<FluentChevronRight20Filled class="mt-2 size-3.5 shrink-0 text-fg-faint" />
								</a>
							</li>
						{/each}
					</ul>
					<div class="mt-4 border-t border-line/15 pt-4 text-xs leading-relaxed text-fg-muted">
						<p>
							For account-specific problems, write from the email linked to your account and include your in-game name.
						</p>
						<p class="mt-2">
							<span class="text-fg-soft">Email:</span>
							<a href="mailto:{contactEmail}" class="text-primary-fg hover:underline">{contactEmail}</a>
						</p>
					</div>
				</section>
			</aside>
		</div>
	</div>
</PageContainer>
