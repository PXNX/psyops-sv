<!-- Credits: every package and icon set PsyOps builds on, searchable so a
     specific dependency can be found without scanning the whole list. -->
<script lang="ts">
	import Seo from "#lib/component/Seo.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import AboutHeader from "#lib/component/about/AboutHeader.svelte";
	import FluentSearch20Regular from "~icons/fluent/search-20-regular";
	import type { PageData } from "./$types";

	let { data }: { data: PageData } = $props();

	let query = $state("");
	let licenseFilter = $state("all");

	const q = $derived(query.trim().toLowerCase());
	const licenseCounts = $derived(
		[
			...data.licenses
				.reduce((map, pkg) => map.set(pkg.license, (map.get(pkg.license) ?? 0) + 1), new Map<string, number>())
				.entries()
		].sort((a, b) => b[1] - a[1])
	);
	const packages = $derived(
		data.licenses.filter(
			(pkg) =>
				(licenseFilter === "all" || pkg.license === licenseFilter) &&
				(!q || `${pkg.name} ${pkg.license} ${pkg.author ?? ""}`.toLowerCase().includes(q))
		)
	);
	const iconSets = $derived(
		data.iconSets.filter(
			(set) =>
				(licenseFilter === "all" || set.license === licenseFilter) &&
				(!q || `${set.name} ${set.prefix} ${set.author ?? ""}`.toLowerCase().includes(q))
		)
	);
</script>

<Seo
	title="Open Source Licenses · PsyOps"
	description="The open source packages and icon sets PsyOps builds on, with credits to everyone who maintains them."
/>

<PageContainer maxWidth="4xl">
	<div class="animate-soft-in space-y-8">
		<AboutHeader
			title="Licenses"
			description="PsyOps is built on open source software. Thank you to everyone who maintains it."
			meta="{data.licenses.length} packages · {data.iconSets.length} icon sets"
		/>

		<div class="flex flex-col gap-2 sm:flex-row">
			<label
				class="flex min-w-0 flex-1 items-center gap-2 rounded-sm border border-line/20 bg-surface-1 px-2.5 py-2 text-sm focus-within:border-primary/50"
			>
				<FluentSearch20Regular class="size-4 shrink-0 text-fg-muted" />
				<input
					bind:value={query}
					type="search"
					placeholder="Search by name or author"
					aria-label="Search packages and icon sets"
					class="w-full bg-transparent text-sm text-fg outline-none placeholder:text-fg-faint"
				/>
			</label>
			<select
				bind:value={licenseFilter}
				aria-label="Filter by license"
				class="field-control w-full rounded-sm px-2.5 py-2 text-sm sm:w-auto"
			>
				<option value="all">All licenses</option>
				{#each licenseCounts as [license, count] (license)}
					<option value={license}>{license} ({count})</option>
				{/each}
			</select>
		</div>

		{#snippet row(name: string, url: string | null | undefined, detail: string, license: string)}
			<li class="flex flex-col gap-1 py-2.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
				<span class="min-w-0">
					{#if url}
						<a
							href={url}
							target="_blank"
							rel="noopener noreferrer"
							class="text-sm font-medium text-fg [overflow-wrap:anywhere] hover:text-primary-hover hover:underline"
						>
							{name}
						</a>
					{:else}
						<span class="text-sm font-medium text-fg [overflow-wrap:anywhere]">{name}</span>
					{/if}
					<span class="text-xs text-fg-muted break-words sm:ml-1.5">{detail}</span>
				</span>
				<span class="shrink-0 font-mono text-[11px] text-fg-muted">{license}</span>
			</li>
		{/snippet}

		<section aria-labelledby="packages-heading">
			<h2 id="packages-heading" class="section-title">
				Packages <span class="font-normal text-fg-muted tabular-nums">{packages.length}</span>
			</h2>
			{#if packages.length === 0}
				<p class="mt-3 text-sm text-fg-muted">No package matches.</p>
			{:else}
				<ul class="mt-2 divide-y divide-line/10 border-y border-line/10">
					{#each packages as pkg (pkg.name)}
						{@render row(pkg.name, pkg.url, `${pkg.version}${pkg.author ? ` · ${pkg.author}` : ""}`, pkg.license)}
					{/each}
				</ul>
			{/if}
		</section>

		<section aria-labelledby="icons-heading">
			<h2 id="icons-heading" class="section-title">
				Icon sets <span class="font-normal text-fg-muted tabular-nums">{iconSets.length}</span>
			</h2>
			{#if iconSets.length === 0}
				<p class="mt-3 text-sm text-fg-muted">No icon set matches.</p>
			{:else}
				<ul class="mt-2 divide-y divide-line/10 border-y border-line/10">
					{#each iconSets as set (set.prefix)}
						{@render row(
							set.name,
							set.authorUrl,
							[set.author, set.total ? `${set.total.toLocaleString()} icons` : ""].filter(Boolean).join(" · "),
							set.license
						)}
					{/each}
				</ul>
			{/if}
		</section>

		<p class="text-xs text-fg-muted">
			Missing a credit? <a href="/support" class="text-primary-fg hover:underline">Tell us</a>.
		</p>
	</div>
</PageContainer>
