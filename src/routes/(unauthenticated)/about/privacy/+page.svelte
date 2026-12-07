<!-- Privacy Policy. The legal text keeps its meaning; this pass only
     re-organises it into anchored sections with a table of contents. -->
<script lang="ts">
	import FluentPersonShield24Regular from "~icons/fluent/person-shield-24-regular";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentLock20Filled from "~icons/fluent/lock-20-filled";
	import FluentEye20Filled from "~icons/fluent/eye-20-filled";
	import FluentDelete20Filled from "~icons/fluent/delete-20-filled";
	import FluentGlobe20Filled from "~icons/fluent/globe-20-filled";
	import FluentDocument20Filled from "~icons/fluent/document-20-filled";
	import FluentList20Filled from "~icons/fluent/list-20-filled";
	import FluentClock20Filled from "~icons/fluent/clock-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentHeart20Filled from "~icons/fluent/heart-20-filled";
	import FluentArrowSync20Filled from "~icons/fluent/arrow-sync-20-filled";
	import FluentArrowCounterclockwise20Filled from "~icons/fluent/arrow-counterclockwise-20-filled";
	import FluentChat20Filled from "~icons/fluent/chat-20-filled";
	import Seo from "#lib/component/Seo.svelte";
	import Button from "#lib/component/ui/Button.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import AboutHeader from "#lib/component/about/AboutHeader.svelte";
	import AboutSection from "#lib/component/about/AboutSection.svelte";
	import AboutToc from "#lib/component/about/AboutToc.svelte";

	const contactEmail = "support@psyops.app";

	const sections = [
		{ id: "controller", title: "Data controller" },
		{ id: "legal-basis", title: "Legal basis" },
		{ id: "data", title: "Data we collect" },
		{ id: "purposes", title: "Why we process it" },
		{ id: "retention", title: "Retention" },
		{ id: "sharing", title: "Sharing & transfers" },
		{ id: "rights", title: "Your GDPR rights" },
		{ id: "security", title: "Data security" },
		{ id: "cookies", title: "Cookies & tracking" },
		{ id: "children", title: "Children's privacy" },
		{ id: "automated", title: "Automated decisions" },
		{ id: "authority", title: "Supervisory authority" },
		{ id: "changes", title: "Changes to this policy" },
		{ id: "contact", title: "Contact" }
	];

	const legalBases = [
		{
			title: "Contract performance (Art. 6(1)(b))",
			text: "Processing necessary to provide the game platform services, manage your account, and fulfill our contractual obligations to you."
		},
		{
			title: "Consent (Art. 6(1)(a))",
			text: "Processing based on your explicit consent for optional features like marketing communications or location services. You may withdraw consent at any time."
		},
		{
			title: "Legitimate interest (Art. 6(1)(f))",
			text: "Processing for platform security, fraud prevention, and service improvement, where our legitimate interests do not override your rights and freedoms."
		},
		{
			title: "Legal obligation (Art. 6(1)(c))",
			text: "Processing required to comply with legal obligations, such as responding to lawful requests from authorities."
		}
	];

	const dataCategories = [
		{
			title: "Identity data",
			text: "Email address, username, profile picture (optional)",
			basis: "Legal basis: Contract performance, Consent (for optional profile information)"
		},
		{
			title: "Technical data",
			text: "IP address, browser type, device information, cookies, session data, approximate location (derived from IP)",
			basis: "Legal basis: Legitimate interest (security and service optimization)"
		},
		{
			title: "Usage data",
			text: "In-game activities, political actions, economic transactions, interaction patterns, preferences",
			basis: "Legal basis: Contract performance, Legitimate interest"
		},
		{
			title: "Communications data",
			text: "Messages sent within the platform, support tickets, correspondence with us",
			basis: "Legal basis: Contract performance, Legitimate interest"
		}
	];

	const purposes = [
		"Providing and maintaining the game platform and its features",
		"Managing your account and processing your requests",
		"Personalizing your experience and improving our services",
		"Communicating with you about updates, support, and service-related information",
		"Detecting and preventing fraud, abuse, security breaches, and illegal activities",
		"Analyzing usage patterns to improve game mechanics and user experience",
		"Complying with legal obligations and responding to lawful requests from authorities"
	];

	const retention = [
		{ label: "Active accounts", text: "Data retained while your account is active" },
		{
			label: "Deleted accounts",
			text: "Most data deleted within 30 days; some data retained for up to 90 days for backup purposes"
		},
		{
			label: "Legal obligations",
			text: "Certain data may be retained longer to comply with legal, tax, or regulatory requirements (typically 3–7 years)"
		},
		{
			label: "Security incidents",
			text: "Data related to security breaches or violations may be retained for up to 5 years"
		}
	];

	const rights = [
		{
			title: "Right of access (Art. 15)",
			text: "Request confirmation of what personal data we process and obtain a copy"
		},
		{ title: "Right to rectification (Art. 16)", text: "Request correction of inaccurate or incomplete personal data" },
		{
			title: 'Right to erasure / "right to be forgotten" (Art. 17)',
			text: "Request deletion of your personal data (subject to legal retention requirements)"
		},
		{
			title: "Right to restriction of processing (Art. 18)",
			text: "Request limitation of processing in certain circumstances"
		},
		{
			title: "Right to data portability (Art. 20)",
			text: "Receive your personal data in a structured, commonly used format and transmit it to another controller"
		},
		{
			title: "Right to object (Art. 21)",
			text: "Object to processing based on legitimate interests or for direct marketing purposes"
		},
		{
			title: "Right to withdraw consent (Art. 7(3))",
			text: "Withdraw consent at any time where processing is based on consent"
		},
		{
			title: "Right to lodge a complaint (Art. 77)",
			text: "Lodge a complaint with your national data protection authority"
		}
	];

	const security = [
		"Encryption of data in transit (TLS/SSL) and at rest",
		"Regular security audits and vulnerability assessments",
		"Access controls and authentication mechanisms",
		"Employee training on data protection and confidentiality",
		"Incident response and breach notification procedures"
	];

	const cookies = [
		{
			title: "Essential cookies",
			text: "Required for platform functionality (session management, security). No consent needed."
		},
		{ title: "Analytics cookies", text: "Help us understand usage patterns. Requires consent." },
		{ title: "Preference cookies", text: "Remember your settings and preferences. Requires consent." }
	];
</script>

<Seo
	title="Privacy Policy · PsyOps"
	description="How PsyOps handles your data: what we store, why we store it, and the rights you have over your account and personal information."
/>

<PageContainer maxWidth="5xl" class="py-12">
	<div class="animate-soft-in space-y-6">
		<AboutHeader
			title="Privacy Policy"
			description="What we store, why we store it, and the rights you have over your data."
			section="Legal"
			icon={FluentPersonShield24Regular}
			tone="friendly"
			meta="Last updated January 2025"
		/>

		<div class="flex items-start gap-3 rounded-sm border border-friendly/30 bg-friendly-bg/18 p-4">
			<FluentGlobe20Filled class="mt-0.5 size-5 shrink-0 text-friendly" />
			<div class="text-sm">
				<p class="font-semibold text-friendly-fg">GDPR compliance</p>
				<p class="text-friendly-fg/80">
					This privacy policy complies with the EU General Data Protection Regulation (GDPR) and other applicable data
					protection laws.
				</p>
			</div>
		</div>

		<div class="grid gap-6 lg:grid-cols-[minmax(0,1fr)_15rem]">
			<div class="min-w-0 space-y-4">
				<AboutToc items={sections} variant="inline" />

				<AboutSection id="controller" title="Data controller" icon={FluentDocument20Filled} tone="politics">
					<p>
						The data controller responsible for your personal data is PsyOps. For data protection inquiries, please
						contact us at:
					</p>
					<div class="panel-muted mt-3 rounded-sm p-4">
						<p>
							<strong class="text-fg">Email:</strong>
							<a href="mailto:{contactEmail}" class="text-primary-fg hover:underline">{contactEmail}</a>
						</p>
						<p class="mt-1">
							<strong class="text-fg">Response time:</strong> within 30 days for data protection requests
						</p>
					</div>
				</AboutSection>

				<AboutSection id="legal-basis" title="Legal basis for processing" icon={FluentShield20Filled} tone="friendly">
					<p>We process your personal data under the following legal bases (GDPR Art. 6):</p>
					<div class="mt-3 space-y-2">
						{#each legalBases as basis (basis.title)}
							<div class="panel-muted rounded-sm p-4">
								<h3 class="mb-1 font-semibold text-fg">{basis.title}</h3>
								<p class="text-sm">{basis.text}</p>
							</div>
						{/each}
					</div>
				</AboutSection>

				<AboutSection id="data" title="Personal data we collect" icon={FluentEye20Filled} tone="politics">
					<div class="space-y-4">
						{#each dataCategories as category (category.title)}
							<div class="space-y-1">
								<h3 class="font-semibold text-fg">{category.title}</h3>
								<p>{category.text}</p>
								<p class="text-xs text-fg-muted">{category.basis}</p>
							</div>
						{/each}
					</div>
				</AboutSection>

				<AboutSection id="purposes" title="Purposes of processing" icon={FluentList20Filled} tone="primary">
					<ul class="space-y-2.5">
						{#each purposes as purpose}
							<li class="flex items-start gap-3">
								<span class="mt-2 size-1.5 shrink-0 rounded-full bg-politics"></span>
								<span>{purpose}</span>
							</li>
						{/each}
					</ul>
				</AboutSection>

				<AboutSection id="retention" title="Data retention" icon={FluentClock20Filled} tone="primary">
					<p>
						We retain your personal data only for as long as necessary to fulfill the purposes for which it was
						collected, including:
					</p>
					<div class="panel-muted mt-3 space-y-2 rounded-sm p-4">
						{#each retention as item (item.label)}
							<p><strong class="text-fg">{item.label}:</strong> {item.text}</p>
						{/each}
					</div>
				</AboutSection>

				<AboutSection id="sharing" title="Data sharing & transfers" icon={FluentPeople20Filled} tone="politics">
					<div class="space-y-4">
						<div class="space-y-1">
							<h3 class="font-semibold text-fg">Third-party service providers</h3>
							<p>
								We may share data with trusted service providers who assist in operating our platform (hosting,
								analytics, email services). These providers are contractually bound to protect your data and process it
								only as instructed.
							</p>
						</div>
						<div class="space-y-1">
							<h3 class="font-semibold text-fg">Legal requirements</h3>
							<p>
								We may disclose data when required by law, court order, or to protect our rights, safety, or the rights
								of others.
							</p>
						</div>
						<div class="space-y-1">
							<h3 class="font-semibold text-fg">International transfers</h3>
							<p>
								If we transfer data outside the EU/EEA, we ensure adequate protection through Standard Contractual
								Clauses (SCCs), adequacy decisions, or other approved mechanisms under GDPR Art. 44–49.
							</p>
						</div>
						<div
							class="flex items-start gap-3 rounded-sm border border-politics/30 bg-politics-bg/15 p-4 text-politics-fg"
						>
							<FluentShield20Filled class="mt-0.5 size-5 shrink-0" />
							<span>We never sell your personal data to third parties for marketing purposes.</span>
						</div>
					</div>
				</AboutSection>

				<AboutSection id="rights" title="Your rights under GDPR" icon={FluentDelete20Filled} tone="positive">
					<p>You have the following rights regarding your personal data:</p>
					<div class="mt-3 space-y-2">
						{#each rights as right (right.title)}
							<div class="panel-muted rounded-sm p-4">
								<h3 class="mb-0.5 font-semibold text-fg">{right.title}</h3>
								<p class="text-sm">{right.text}</p>
							</div>
						{/each}
					</div>
					<div class="mt-3 rounded-sm border border-positive/30 bg-positive-bg/18 p-4 text-positive-fg">
						To exercise any of these rights, contact us at
						<a href="mailto:{contactEmail}" class="underline underline-offset-2">{contactEmail}</a>. We will respond
						within 30 days as required by GDPR.
					</div>
				</AboutSection>

				<AboutSection id="security" title="Data security & protection" icon={FluentLock20Filled} tone="friendly">
					<p>
						We implement appropriate technical and organizational measures to protect your personal data against
						unauthorized access, alteration, disclosure, or destruction, including:
					</p>
					<ul class="mt-3 space-y-2">
						{#each security as measure}
							<li class="flex items-start gap-3">
								<span class="mt-2 size-1.5 shrink-0 rounded-full bg-friendly"></span>
								<span>{measure}</span>
							</li>
						{/each}
					</ul>
					<p class="mt-3">
						In the event of a data breach affecting your rights and freedoms, we will notify you and the relevant
						supervisory authority within 72 hours as required by GDPR Art. 33–34.
					</p>
				</AboutSection>

				<AboutSection id="cookies" title="Cookies & tracking technologies" icon={FluentGlobe20Filled} tone="primary">
					<p>
						We use cookies and similar technologies in accordance with the ePrivacy Directive. We obtain your consent
						before using non-essential cookies.
					</p>
					<dl class="mt-3 space-y-2">
						{#each cookies as cookie (cookie.title)}
							<div>
								<dt class="text-sm font-semibold text-fg">{cookie.title}</dt>
								<dd class="text-sm">{cookie.text}</dd>
							</div>
						{/each}
					</dl>
					<p class="mt-3">
						You can manage cookie preferences in your browser settings or through our cookie consent banner. Visit our
						Cookie Policy for detailed information.
					</p>
				</AboutSection>

				<AboutSection id="children" title="Children's privacy" icon={FluentHeart20Filled} tone="friendly">
					<p>
						Our platform is not intended for children under 16 years of age (or the applicable age of consent in your
						jurisdiction). We do not knowingly collect personal data from children. If you believe we have collected
						data from a child, please contact us immediately for deletion.
					</p>
				</AboutSection>

				<AboutSection
					id="automated"
					title="Automated decision-making & profiling"
					icon={FluentArrowSync20Filled}
					tone="primary"
				>
					<p>
						We do not use automated decision-making processes that produce legal effects or similarly significantly
						affect you. Some game features use algorithms for matchmaking or recommendations, but these do not impact
						your rights. You have the right to human intervention if you believe an automated decision unfairly affects
						you (GDPR Art. 22).
					</p>
				</AboutSection>

				<AboutSection id="authority" title="Supervisory authority" icon={FluentGlobe20Filled} tone="primary">
					<p>
						You have the right to lodge a complaint with your national data protection authority if you believe we have
						not complied with data protection laws.
					</p>
					<p class="mt-2">
						Find your local authority:
						<a
							href="https://edpb.europa.eu/about-edpb/board/members_en"
							class="text-primary-fg hover:text-primary-hover hover:underline"
							target="_blank"
							rel="noopener noreferrer"
						>
							EDPB member list
						</a>
					</p>
				</AboutSection>

				<AboutSection
					id="changes"
					title="Changes to this privacy policy"
					icon={FluentArrowCounterclockwise20Filled}
					tone="friendly"
				>
					<p>
						We may update this privacy policy to reflect changes in our practices or legal requirements. We will notify
						you of material changes via email or prominent notice on the platform at least 30 days before they take
						effect. The "Last updated" date at the top indicates when changes were made.
					</p>
				</AboutSection>

				<AboutSection id="contact" title="Questions or data rights requests?" icon={FluentChat20Filled} tone="friendly">
					<p>For privacy inquiries or to exercise your GDPR rights, contact us:</p>
					<div class="panel-muted mt-3 rounded-sm p-3">
						<p>
							<strong class="text-fg">Email:</strong>
							<a href="mailto:{contactEmail}" class="text-primary-fg hover:underline">{contactEmail}</a>
						</p>
						<p class="mt-1"><strong class="text-fg">Response time:</strong> within 30 days as required by GDPR</p>
					</div>
					<div class="mt-4 flex flex-wrap gap-2">
						<Button href="/about/support" variant="primary" size="sm">Contact support</Button>
						<Button href="/about/terms" variant="secondary" size="sm">Terms of Service</Button>
					</div>
				</AboutSection>

				<footer class="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line/20 pt-4 text-xs text-fg-muted">
					<span>Related:</span>
					<a href="/about/terms" class="text-primary-fg hover:text-primary-hover hover:underline">Terms of Service</a>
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
