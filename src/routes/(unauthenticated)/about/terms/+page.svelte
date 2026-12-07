<!-- Terms of Service. The legal text is unchanged in meaning; this is a
     layout and readability pass with a table of contents and anchors. -->
<script lang="ts">
	import FluentDocumentText20Filled from "~icons/fluent/document-text-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import FluentDismiss20Filled from "~icons/fluent/dismiss-20-filled";
	import FluentWarning20Filled from "~icons/fluent/warning-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentDocument20Filled from "~icons/fluent/document-20-filled";
	import FluentArrowSync20Filled from "~icons/fluent/arrow-sync-20-filled";
	import FluentChat20Filled from "~icons/fluent/chat-20-filled";
	import Seo from "#lib/component/Seo.svelte";
	import Button from "#lib/component/ui/Button.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import AboutHeader from "#lib/component/about/AboutHeader.svelte";
	import AboutSection from "#lib/component/about/AboutSection.svelte";
	import AboutToc from "#lib/component/about/AboutToc.svelte";

	const sections = [
		{ id: "acceptance", title: "Acceptance of terms" },
		{ id: "accounts", title: "Accounts & responsibilities" },
		{ id: "conduct", title: "Prohibited conduct" },
		{ id: "content", title: "Content & intellectual property" },
		{ id: "currency", title: "Virtual currency & items" },
		{ id: "termination", title: "Account termination" },
		{ id: "disclaimers", title: "Disclaimers & liability" },
		{ id: "changes", title: "Changes to these terms" },
		{ id: "contact", title: "Questions?" }
	];

	const accountRules = [
		"You must be at least 13 years old to create an account",
		"You are responsible for maintaining the security of your account credentials",
		"You must provide accurate and truthful information during registration",
		"One person may only maintain one account at a time",
		"You are responsible for all activities that occur under your account, including actions taken by others with access to your credentials"
	];

	const prohibited = [
		"Harassment, hate speech, or threatening behavior toward other users",
		"Creating multiple accounts or using automated tools (bots)",
		"Exploiting bugs or game mechanics for unfair advantages",
		"Sharing explicit, violent, or illegal content",
		"Attempting to gain unauthorized access to other accounts or systems",
		"Trading or selling accounts, in-game currency, or items for real money"
	];
</script>

<Seo
	title="Terms of Service · PsyOps"
	description="The rules for playing PsyOps: accounts, fair play, content and what happens when an account is suspended."
/>

<PageContainer maxWidth="5xl" class="py-12">
	<div class="animate-soft-in space-y-6">
		<AboutHeader
			title="Terms of Service"
			description="Rules and guidelines for using the platform. By playing PsyOps you agree to them."
			section="Legal"
			icon={FluentDocumentText20Filled}
			tone="politics"
			meta="Effective January 2025"
		/>

		<div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_15rem]">
			<div class="min-w-0 space-y-4">
				<AboutToc items={sections} variant="inline" />

				<AboutSection id="acceptance" title="Acceptance of terms" icon={FluentCheckmark20Filled} tone="friendly">
					<p>
						By accessing or using PsyOps, you agree to be bound by these Terms of Service and all applicable laws and
						regulations. If you do not agree with any of these terms, you are prohibited from using this platform.
					</p>
				</AboutSection>

				<AboutSection
					id="accounts"
					title="User accounts & responsibilities"
					icon={FluentShield20Filled}
					tone="politics"
				>
					<ul class="space-y-2.5">
						{#each accountRules as rule}
							<li class="flex items-start gap-3">
								<FluentCheckmark20Filled class="mt-0.5 size-4 shrink-0 text-positive" />
								<span>{rule}</span>
							</li>
						{/each}
					</ul>
				</AboutSection>

				<AboutSection id="conduct" title="Prohibited conduct" icon={FluentDismiss20Filled} tone="hostile">
					<p>You agree <strong class="text-fg">not</strong> to engage in any of the following activities:</p>
					<ul class="mt-3 space-y-2.5">
						{#each prohibited as rule}
							<li class="flex items-start gap-3">
								<FluentDismiss20Filled class="mt-0.5 size-4 shrink-0 text-hostile-fg" />
								<span>{rule}</span>
							</li>
						{/each}
					</ul>
				</AboutSection>

				<AboutSection id="content" title="Content & intellectual property" icon={FluentDocument20Filled} tone="primary">
					<div class="space-y-4">
						<div class="space-y-1.5">
							<h3 class="font-semibold text-fg">User-generated content</h3>
							<p>
								You retain ownership of content you create (articles, party descriptions, etc.), but grant us a license
								to display and distribute it within the platform.
							</p>
						</div>
						<div class="space-y-1.5">
							<h3 class="font-semibold text-fg">Platform content</h3>
							<p>
								All platform code, design, mechanics, and original content are owned by PsyOps and protected by
								intellectual property laws.
							</p>
						</div>
					</div>
				</AboutSection>

				<AboutSection id="currency" title="Virtual currency & items" icon={FluentWarning20Filled} tone="primary">
					<p>
						All in-game currency, resources, and items are virtual and have no real-world monetary value. They cannot be
						exchanged for real money or transferred outside the platform.
					</p>
					<div
						class="mt-4 flex items-start gap-3 rounded-sm border border-primary/35 bg-primary/12 p-4 text-primary-fg"
					>
						<FluentWarning20Filled class="mt-0.5 size-5 shrink-0" />
						<span>
							We reserve the right to modify, suspend, or terminate virtual items or currency at any time for any
							reason.
						</span>
					</div>
				</AboutSection>

				<AboutSection id="termination" title="Account termination" icon={FluentDismiss20Filled} tone="hostile">
					<p>
						We reserve the right to suspend or terminate your account at any time for violations of these Terms, illegal
						activity, or behavior that harms the platform or other users. You may also delete your account at any time
						through account settings.
					</p>
				</AboutSection>

				<AboutSection
					id="disclaimers"
					title="Disclaimers & limitation of liability"
					icon={FluentWarning20Filled}
					tone="primary"
				>
					<div class="space-y-3">
						<p>
							The platform is provided "as is" without warranties of any kind. We do not guarantee uninterrupted
							service, bug-free operation, or that the platform will meet your expectations.
						</p>
						<p>
							We are not liable for any indirect, incidental, or consequential damages arising from your use of the
							platform, including loss of data, progress, or virtual items.
						</p>
					</div>
				</AboutSection>

				<AboutSection id="changes" title="Changes to these terms" icon={FluentArrowSync20Filled} tone="friendly">
					<p>
						We may update these Terms of Service from time to time. We will notify you of significant changes through
						the platform or via email. Continued use of the platform after changes constitutes acceptance of the updated
						terms.
					</p>
				</AboutSection>

				<AboutSection id="contact" title="Questions about these terms?" icon={FluentChat20Filled} tone="friendly">
					<p>If you have any questions about these Terms of Service, please contact our support team.</p>
					<div class="mt-4 flex flex-wrap gap-2">
						<Button href="/about/support" variant="primary" size="sm">Contact support</Button>
						<Button href="/about/privacy" variant="secondary" size="sm">Privacy Policy</Button>
					</div>
				</AboutSection>

				<footer class="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line/20 pt-4 text-xs text-fg-muted">
					<span>Related:</span>
					<a href="/about/privacy" class="text-primary-fg hover:text-primary-hover hover:underline">Privacy Policy</a>
					<span aria-hidden="true" class="text-fg-faint">·</span>
					<a href="/about/support" class="text-primary-fg hover:text-primary-hover hover:underline">Support</a>
					<span aria-hidden="true" class="text-fg-faint">·</span>
					<a href="/about" class="text-primary-fg hover:text-primary-hover hover:underline">About PsyOps</a>
				</footer>
			</div>

			<aside class="min-w-0">
				<AboutToc items={sections} variant="rail" />
			</aside>
		</div>
	</div>
</PageContainer>
