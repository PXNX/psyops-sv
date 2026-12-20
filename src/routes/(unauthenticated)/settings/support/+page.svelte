<!-- Support: one way to reach us, what to put in a bug report, and where
     to look first. -->
<script lang="ts">
	import Seo from "#lib/component/Seo.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import AboutHeader from "#lib/component/about/AboutHeader.svelte";
	import Prose from "#lib/component/about/Prose.svelte";
	import { Button } from "#lib/component/ui/index.js";
	import FluentMail20Filled from "~icons/fluent/mail-20-filled";

	const contactEmail = "support@psyops.app";
	const bugTemplate = encodeURIComponent(
		"Your in-game name:\nPage (URL):\nWhat you did:\nWhat you expected:\nWhat happened instead:\n"
	);
</script>

<Seo title="Support · PsyOps" description="Report a bug or get help with PsyOps." />

<PageContainer maxWidth="3xl" class="py-10">
	<div class="animate-soft-in space-y-8">
		<AboutHeader title="Support" description="Something broken or unclear? Write to us.">
			{#snippet actions()}
				<Button href="mailto:{contactEmail}" icon={FluentMail20Filled}>{contactEmail}</Button>
				<Button href="mailto:{contactEmail}?subject=Bug%20report&body={bugTemplate}" variant="secondary">
					Report a bug
				</Button>
			{/snippet}
		</AboutHeader>

		<Prose>
			<h2>Before you write</h2>
			<p>
				Most questions about game rules are answered in the <a href="/docs/faq">FAQ</a> and the
				<a href="/docs">documentation</a>. Player conduct in chat can be reported directly from the message.
			</p>

			<h2>Good bug reports</h2>
			<ul>
				<li>Write from the email address of your account, or include your in-game name.</li>
				<li>Name the page and what you clicked.</li>
				<li>Say what you expected and what happened instead, including any error message.</li>
				<li>A screenshot helps.</li>
			</ul>
			<p>For data requests (copy, correction, deletion) see the <a href="/settings/privacy#rights">Privacy Policy</a>.</p>
		</Prose>
	</div>
</PageContainer>
