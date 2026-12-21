<!-- Terms of Service, as plain prose in one column. -->
<script lang="ts">
	import Seo from "#lib/component/Seo.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import AboutHeader from "#lib/component/about/AboutHeader.svelte";
	import InstrumentFooter from "#lib/component/about/InstrumentFooter.svelte";
	import Prose from "#lib/component/about/Prose.svelte";
</script>

<Seo
	title="Terms of Service · PsyOps"
	description="The rules for playing PsyOps: accounts, fair play, content and what happens when an account is suspended."
/>

<PageContainer maxWidth="3xl" class="py-10">
	<div class="animate-soft-in space-y-8">
		<AboutHeader
			title="Terms of Service"
			description="By creating an account or playing PsyOps you agree to these terms."
			meta="Last updated December 2026"
		/>

		<Prose>
			<h2 id="account">Your account</h2>
			<ul>
				<li>You must be at least 16 years old.</li>
				<li>One person, one account. Alternate accounts are not allowed.</li>
				<li>You are responsible for everything done with your account, so keep your sign-in secure.</li>
			</ul>

			<h2 id="fair-play">Fair play</h2>
			<p>You may not:</p>
			<ul>
				<li>harass, threaten or post hate speech against other players;</li>
				<li>post sexual, violent or illegal content;</li>
				<li>use bots, scripts or other automation to play;</li>
				<li>exploit bugs instead of reporting them;</li>
				<li>access other players' accounts or attack the service;</li>
				<li>buy or sell accounts, currency or items for real money.</li>
			</ul>
			<p>
				Political intrigue, propaganda and betrayal inside the game are part of play. Taking them to real people outside
				the game is not.
			</p>

			<h2 id="content">Content</h2>
			<p>
				You keep the rights to what you write, such as articles, party programmes and messages. You allow us to show it
				to other players within PsyOps. We may remove content that breaks these terms.
			</p>
			<p>The game itself, its code, design and artwork belong to PsyOps or their respective licensors.</p>

			<h2 id="virtual-items">Virtual currency and items</h2>
			<p>
				Money, resources and items in the game have no real-world value and cannot be paid out. We may rebalance, change
				or reset them, for example to fix a bug or an exploit.
			</p>

			<h2 id="suspension">Suspension and deletion</h2>
			<p>
				We may warn, mute, suspend or ban accounts that break these terms. You can delete your account at any time in
				<a href="/settings">Settings</a>.
			</p>

			<h2 id="liability">No warranty</h2>
			<p>
				PsyOps is provided as is. We do not guarantee that it is always available or free of bugs, and we are not liable
				for lost progress or items, as far as the law allows.
			</p>

			<h2 id="changes">Changes</h2>
			<p>
				We may update these terms. Significant changes are announced in the game; continuing to play afterwards means
				you accept them.
			</p>

			<p class="mt-10 text-fg-muted">Questions? <a href="/support">Contact support</a>.</p>
		</Prose>

		<InstrumentFooter instrument="Terms of Service" version="2026.12" effective="December 2026" />
	</div>
</PageContainer>
