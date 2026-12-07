<!-- Credits: every package and icon set PsyOps builds on, searchable so a
     specific dependency can be found without scanning the whole list. -->
<script lang="ts">
	import Seo from "#lib/component/Seo.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import AboutHeader from "#lib/component/about/AboutHeader.svelte";
	import { Badge, Button } from "#lib/component/ui/index.js";
	import FluentCertificate20Filled from "~icons/fluent/certificate-20-filled";
	import FluentOpen20Filled from "~icons/fluent/open-20-filled";
	import FluentImage20Filled from "~icons/fluent/image-20-filled";
	import FluentSearch20Regular from "~icons/fluent/search-20-regular";
	import FluentDismiss20Regular from "~icons/fluent/dismiss-20-regular";
	import type { PageData } from "./$types";

	let { data }: { data: PageData } = $props();

	let query = $state("");
	let licenseFilter = $state("all");

	const q = $derived(query.trim().toLowerCase());
	const licenseTypes = $derived(
		[...new Set(data.licenses.map((pkg) => pkg.license))].sort((a, b) => a.localeCompare(b))
	);
	const filtered = $derived(
		data.licenses.filter((pkg) => {
			const matchesQuery = !q || `${pkg.name} ${pkg.license} ${pkg.author ?? ""}`.toLowerCase().includes(q);
			const matchesLicense = licenseFilter === "all" || pkg.license === licenseFilter;
			return matchesQuery && matchesLicense;
		})
	);
	const iconCount = $derived(data.iconSets.reduce((sum, set) => sum + (set.total ?? 0), 0));
	const filteredIcons = $derived(
		data.iconSets.filter((set) => !q || `${set.name} ${set.prefix} ${set.author ?? ""}`.toLowerCase().includes(q))
	);
	const filteredCount = $derived(filtered.length + filteredIcons.length);
	const hasFilter = $derived(Boolean(q) || licenseFilter !== "all");

	function reset() {
		query = "";
		licenseFilter = "all";
	}
</script>

<Seo
	title="Open Source Licenses · PsyOps"
	description="The open source packages, icon sets and artwork PsyOps builds on, with credits to everyone who maintains them."
/>

<PageContainer maxWidth="5xl" class="py-12">
	<div class="animate-soft-in space-y-8">
		<AboutHeader
			title="Open source licenses"
			description="PsyOps stands on the work of many open source projects. Here is everything we build on, with links to the people who maintain it."
			section="Project"
			icon={FluentCertificate20Filled}
			tone="positive"
			meta="{data.licenses.length} packages · {data.iconSets.length} icon sets"
		/>

		<dl class="grid grid-cols-2 gap-2 sm:grid-cols-4">
			<div class="panel-muted rounded-sm p-3">
				<dt class="text-[10px] uppercase tracking-wide text-fg-muted">Packages</dt>
				<dd class="mt-0.5 text-xl font-bold tabular-nums text-heading">{data.licenses.length}</dd>
			</div>
			<div class="panel-muted rounded-sm p-3">
				<dt class="text-[10px] uppercase tracking-wide text-fg-muted">License types</dt>
				<dd class="mt-0.5 text-xl font-bold tabular-nums text-heading">{licenseTypes.length}</dd>
			</div>
			<div class="panel-muted rounded-sm p-3">
				<dt class="text-[10px] uppercase tracking-wide text-fg-muted">Icon sets</dt>
				<dd class="mt-0.5 text-xl font-bold tabular-nums text-heading">{data.iconSets.length}</dd>
			</div>
			<div class="panel-muted rounded-sm p-3">
				<dt class="text-[10px] uppercase tracking-wide text-fg-muted">Icons</dt>
				<dd class="mt-0.5 text-xl font-bold tabular-nums text-heading">{iconCount.toLocaleString()}</dd>
			</div>
		</dl>

		<section id="packages" class="scroll-mt-24" aria-labelledby="packages-heading">
			<div class="flex flex-wrap items-end justify-between gap-2">
				<div>
					<h2 id="packages-heading" class="section-title">Packages</h2>
					<p class="mt-1 text-sm text-fg-muted">Libraries, tools and frameworks used to build and run the game.</p>
				</div>
				<span class="text-xs tabular-nums text-fg-muted">{filtered.length} of {data.licenses.length}</span>
			</div>

			<div class="panel-muted mt-3 flex flex-col gap-2 rounded-sm p-3 sm:flex-row sm:items-center">
				<div
					class="flex min-w-0 flex-1 items-center gap-2 rounded-sm border border-line/20 bg-surface-1 px-2.5 py-2 text-sm focus-within:border-primary/50"
				>
					<FluentSearch20Regular class="size-4 shrink-0 text-fg-muted" />
					<input
						bind:value={query}
						type="search"
						placeholder="Search packages, licenses or authors…"
						aria-label="Search packages"
						class="w-full bg-transparent text-sm text-fg outline-none placeholder:text-fg-faint"
						onkeydown={(event) => {
							if (event.key === "Escape") query = "";
						}}
					/>
					{#if query}
						<button
							type="button"
							class="text-fg-muted hover:text-fg"
							onclick={() => (query = "")}
							aria-label="Clear search"
						>
							<FluentDismiss20Regular class="size-4" />
						</button>
					{/if}
				</div>
				<label class="flex items-center gap-2 text-xs text-fg-muted">
					<span class="shrink-0">License</span>
					<select bind:value={licenseFilter} class="field-control rounded-sm px-2.5 py-2 text-sm">
						<option value="all">All ({data.licenses.length})</option>
						{#each licenseTypes as license (license)}
							<option value={license}>{license} ({data.licenses.filter((p) => p.license === license).length})</option>
						{/each}
					</select>
				</label>
				{#if hasFilter}
					<Button variant="ghost" size="sm" onclick={reset} icon={FluentDismiss20Regular}>Reset</Button>
				{/if}
			</div>

			{#if filtered.length === 0}
				<div class="panel mt-3 flex flex-col items-center gap-3 rounded-sm px-4 py-10 text-center">
					<FluentSearch20Regular class="size-8 text-fg-faint" />
					<div>
						{#if data.licenses.length === 0}
							<p class="text-sm font-medium text-fg">No package credits found</p>
							<p class="mt-1 text-xs text-fg-muted">Dependency metadata is not available in this build.</p>
						{:else}
							<p class="text-sm font-medium text-fg">No package matches this filter</p>
							<p class="mt-1 text-xs text-fg-muted">Try a shorter search or another license type.</p>
						{/if}
					</div>
					{#if hasFilter}
						<Button variant="secondary" size="sm" onclick={reset}>Show all packages</Button>
					{/if}
				</div>
			{:else}
				<ul class="mt-3 grid gap-2 sm:grid-cols-2">
					{#each filtered as pkg, i (pkg.name)}
						<li
							class="panel-interactive soft-lift animate-rise-in flex items-center justify-between gap-3 rounded-sm p-3"
							style="--rise-delay: {Math.min(i, 10) * 25}ms"
						>
							<div class="min-w-0">
								{#if pkg.url}
									<a
										href={pkg.url}
										target="_blank"
										rel="noopener noreferrer"
										class="flex items-center gap-1 text-sm font-medium text-fg hover:text-primary-hover hover:underline"
									>
										<span class="truncate">{pkg.name}</span>
										<FluentOpen20Filled class="size-3.5 shrink-0 text-fg-muted" />
									</a>
								{:else}
									<p class="truncate text-sm font-medium text-fg">{pkg.name}</p>
								{/if}
								<p class="truncate text-xs text-fg-muted">
									v{pkg.version}{pkg.author ? ` · ${pkg.author}` : ""}
								</p>
							</div>
							<Badge tone={pkg.license === "Unknown" ? "neutral" : "green"} size="xs">{pkg.license}</Badge>
						</li>
					{/each}
				</ul>
			{/if}
		</section>

		<section id="icons" class="scroll-mt-24" aria-labelledby="icons-heading">
			<div class="flex flex-wrap items-end justify-between gap-2">
				<div class="flex items-center gap-2">
					<FluentImage20Filled class="size-5 text-primary-fg" />
					<div>
						<h2 id="icons-heading" class="section-title">Icons & assets</h2>
						<p class="mt-1 text-sm text-fg-muted">Icon collections used through Iconify.</p>
					</div>
				</div>
				<span class="text-xs tabular-nums text-fg-muted">{filteredIcons.length} of {data.iconSets.length}</span>
			</div>

			{#if filteredIcons.length === 0}
				<div class="panel mt-3 flex flex-col items-center gap-3 rounded-sm px-4 py-10 text-center">
					<FluentImage20Filled class="size-8 text-fg-faint" />
					<div>
						{#if data.iconSets.length === 0}
							<p class="text-sm font-medium text-fg">No icon sets found</p>
							<p class="mt-1 text-xs text-fg-muted">Icon set metadata is not available in this build.</p>
						{:else}
							<p class="text-sm font-medium text-fg">No icon set matches this filter</p>
							<p class="mt-1 text-xs text-fg-muted">Clear the search to see all icon collections.</p>
						{/if}
					</div>
					{#if hasFilter}
						<Button variant="secondary" size="sm" onclick={reset}>Show everything</Button>
					{/if}
				</div>
			{:else}
				<ul class="mt-3 grid gap-2 sm:grid-cols-2">
					{#each filteredIcons as set, i (set.prefix)}
						<li
							class="panel-muted soft-lift animate-rise-in rounded-sm p-4"
							style="--rise-delay: {Math.min(i, 10) * 30}ms"
						>
							<div class="flex items-center justify-between gap-3">
								<p class="text-sm font-medium text-fg">{set.name}</p>
								{#if set.licenseUrl}
									<a href={set.licenseUrl} target="_blank" rel="noopener noreferrer" class="hover:underline">
										<Badge tone="green" size="xs">{set.license}</Badge>
									</a>
								{:else}
									<Badge tone="green" size="xs">{set.license}</Badge>
								{/if}
							</div>
							<p class="mt-1 text-xs text-fg-muted">
								{#if set.author}
									{#if set.authorUrl}
										<a href={set.authorUrl} target="_blank" rel="noopener noreferrer" class="hover:text-primary-hover">
											{set.author}
										</a>
									{:else}{set.author}{/if}
								{/if}
								{#if set.total}{set.author ? " · " : ""}{set.total.toLocaleString()} icons{/if}
								<span class="ml-1 font-mono text-[10px] text-fg-faint">{set.prefix}</span>
							</p>
						</li>
					{/each}
				</ul>
			{/if}
		</section>

		<footer class="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line/20 pt-5 text-xs text-fg-muted">
			{#if filteredCount !== data.licenses.length + data.iconSets.length}
				<span>{filteredCount} credits shown.</span>
			{/if}
			<span>Missing a credit?</span>
			<a href="/about/support" class="text-primary-fg hover:text-primary-hover hover:underline">Tell us</a>
			<span aria-hidden="true" class="text-fg-faint">·</span>
			<a href="/about" class="text-primary-fg hover:text-primary-hover hover:underline">About PsyOps</a>
		</footer>
	</div>
</PageContainer>
