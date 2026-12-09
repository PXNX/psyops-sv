<!-- About hub: what PsyOps is, the current version, and an index of the
     pages about the game itself. -->
<script lang="ts">
	import FluentChevronRight20Filled from "~icons/fluent/chevron-right-20-filled";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import Seo from "#lib/component/Seo.svelte";
	import AboutNav from "#lib/component/about/AboutNav.svelte";
	import type { PageData } from "./$types";

	let { data }: { data: PageData } = $props();

	const links = $derived([
		{
			href: "/docs",
			title: "Documentation",
			description: `${data.docsCount} guides on politics, the economy, war and intelligence.`
		},
		{
			href: "/changelog",
			title: "Changelog",
			description: data.latest ? `Latest update ${data.latest.version}.` : "Every update, day by day."
		},
		{
			href: "/about/licenses",
			title: "Licenses",
			description: `${data.packageCount} open source packages and ${data.iconSetCount} icon sets.`
		},
		{
			href: "/about/support",
			title: "Support",
			description: "Report a bug or ask a question."
		},
		{
			href: "/about/terms",
			title: "Terms of Service",
			description: "The rules for playing."
		},
		{
			href: "/about/privacy",
			title: "Privacy Policy",
			description: "What we store and why."
		}
	]);
</script>

<Seo
	title="About · PsyOps"
	description="PsyOps is a global political simulation: build a state, command its forces, shape public opinion and write the story everyone else reads."
/>

<PageContainer maxWidth="3xl" class="py-10">
	<div class="animate-soft-in space-y-8">
		<AboutNav />

		<header class="flex items-center gap-4">
			<img alt="" class="size-14 shrink-0" src="/logo.svg" />
			<div class="min-w-0">
				<h1 class="font-serif text-3xl leading-tight text-heading">PsyOps</h1>
				<p class="mt-1 text-sm text-fg-soft">
					A multiplayer political simulation. Version <span class="tabular-nums">{data.version}</span>.
				</p>
			</div>
		</header>

		<ul class="divide-y divide-line/10 border-y border-line/10">
			{#each links as link (link.href)}
				<li>
					<a href={link.href} class="group flex items-center gap-3 py-3.5">
						<span class="min-w-0 flex-1">
							<span class="block text-sm font-medium text-heading group-hover:text-primary-hover">{link.title}</span>
							<span class="mt-0.5 block text-xs text-fg-muted">{link.description}</span>
						</span>
						<FluentChevronRight20Filled class="size-4 shrink-0 text-fg-faint group-hover:text-primary-hover" />
					</a>
				</li>
			{/each}
		</ul>
	</div>
</PageContainer>
