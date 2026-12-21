<!-- Privacy Policy, as plain prose in one column. It describes what the
     app actually stores; keep it in sync when that changes. -->
<script lang="ts">
	import Seo from "#lib/component/Seo.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import AboutHeader from "#lib/component/about/AboutHeader.svelte";
	import InstrumentFooter from "#lib/component/about/InstrumentFooter.svelte";
	import Prose from "#lib/component/about/Prose.svelte";

	const contactEmail = "support@psyops.app";
</script>

<Seo
	title="Privacy Policy · PsyOps"
	description="How PsyOps handles your data: what we store, why we store it, and the rights you have over your account and personal information."
/>

<PageContainer maxWidth="3xl" class="py-10">
	<div class="animate-soft-in space-y-8">
		<AboutHeader
			title="Privacy Policy"
			description="What we store, why, and how to get it removed."
			meta="Last updated December 2026"
		/>

		<Prose>
			<h2 id="what">What we store</h2>
			<ul>
				<li>
					<strong>Sign-in.</strong> Your email address and account id from Google or Telegram, whichever you sign in with.
					We never see your password.
				</li>
				<li>
					<strong>Profile.</strong> The name, avatar and texts you choose to add.
				</li>
				<li>
					<strong>Gameplay.</strong> Everything you do in the game, such as votes, trades, laws and battles, and the messages
					and articles you write.
				</li>
				<li>
					<strong>Moderation.</strong> Reports, warnings and bans, and the IP address from which you accepted the chat rules.
				</li>
				<li>
					<strong>Notifications.</strong> If you turn on push notifications, the subscription your browser gives us and its
					user agent.
				</li>
			</ul>
			<p>We do not use analytics or advertising trackers, and we do not sell data.</p>

			<h2 id="why">Why</h2>
			<p>
				We use this data to run the game for you (GDPR Art. 6(1)(b)) and to keep it safe from abuse and cheating (Art.
				6(1)(f)). Push notifications are only sent if you turned them on, and you can turn them off at any time (Art.
				6(1)(a)).
			</p>

			<h2 id="cookies">Cookies</h2>
			<p>
				We set only the cookies the site needs: a session cookie that keeps you signed in, short-lived cookies during
				sign-in, and cookies remembering your theme and language. No consent banner is needed for these.
			</p>

			<h2 id="sharing">Who processes it</h2>
			<p>
				The site runs on a cloud hosting provider with a managed database and file storage for uploaded images. They
				process data only on our behalf. Sign-in goes through Google or Telegram, and push notifications through your
				browser's push service. Data may be processed outside the EU/EEA under the safeguards the GDPR requires.
			</p>

			<h2 id="retention">How long</h2>
			<p>
				We keep your data while your account exists. When you delete your account in <a href="/settings">Settings</a>,
				your account and personal data are removed right away. Backups that still contain them are overwritten within 90
				days.
			</p>

			<h2 id="rights">Your rights</h2>
			<p>
				You can ask for a copy of your data, its correction or deletion, restriction of processing, or object to it.
				Write to <a href="mailto:{contactEmail}">{contactEmail}</a>; we answer within 30 days. You can also complain to
				your
				<a href="https://edpb.europa.eu/about-edpb/board/members_en" target="_blank" rel="noopener noreferrer">
					data protection authority
				</a>.
			</p>

			<h2 id="age">Age</h2>
			<p>PsyOps is not meant for anyone under 16. If we learn that a child has signed up, we delete the account.</p>

			<h2 id="changes">Changes</h2>
			<p>When this policy changes, we update the date above and announce significant changes in the game.</p>
		</Prose>

		<InstrumentFooter instrument="Privacy Policy" version="2026.12" effective="December 2026" />
	</div>
</PageContainer>
