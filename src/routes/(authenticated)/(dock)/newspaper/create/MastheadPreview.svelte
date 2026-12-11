<!-- src/routes/(authenticated)/(dock)/newspaper/create/MastheadPreview.svelte -->
<!-- A live mock of the newsstand card while the masthead is being written. -->
<script lang="ts">
	import MdiNewspaper from "~icons/mdi/newspaper";
	import Logo from "#lib/component/Logo.svelte";

	interface Props {
		name: string;
		tagline?: string;
		logoUrl?: string | null;
		class?: string;
	}

	let { name, tagline = "", logoUrl = null, class: className = "" }: Props = $props();

	const title = $derived(name.trim() || "Your Masthead");
	const hasTagline = $derived(!!tagline.trim());
</script>

<div class="panel overflow-hidden rounded-sm {className}">
	<div class="border-b-2 border-line/25 px-4 pt-4 pb-3 text-center">
		<p class="font-mono text-[9px] uppercase tracking-[0.3em] text-fg-muted">The PsyOps Press</p>
		<div class="mt-3 flex items-center justify-center gap-3">
			<Logo
				src={logoUrl}
				alt=""
				class="size-10 shrink-0 rounded-sm border border-line/15"
				placeholderIcon={MdiNewspaper}
				placeholderGradient="from-surface-6 to-surface-6"
			/>
			<p class="min-w-0 font-serif text-2xl leading-none text-fg break-words">{title}</p>
		</div>
		{#if hasTagline}
			<p class="mt-2 line-clamp-2 text-xs leading-snug text-fg-soft">{tagline.trim()}</p>
		{:else}
			<p class="mt-2 text-xs italic text-fg-faint">Your tagline appears here.</p>
		{/if}
		<p class="mt-3 font-mono text-[9px] uppercase tracking-[0.2em] text-fg-muted">Vol. I · No. 1 · New publication</p>
	</div>

	<div class="space-y-2 p-3" aria-hidden="true">
		<div class="h-1.5 w-4/5 rounded-full bg-surface-8"></div>
		<div class="h-1.5 w-full rounded-full bg-surface-8"></div>
		<div class="h-1.5 w-2/3 rounded-full bg-surface-8"></div>
		<div class="grid grid-cols-2 gap-2 pt-1">
			<div class="space-y-1.5">
				<div class="h-1 w-full rounded-full bg-surface-7"></div>
				<div class="h-1 w-5/6 rounded-full bg-surface-7"></div>
				<div class="h-1 w-3/4 rounded-full bg-surface-7"></div>
			</div>
			<div class="space-y-1.5">
				<div class="h-1 w-full rounded-full bg-surface-7"></div>
				<div class="h-1 w-2/3 rounded-full bg-surface-7"></div>
				<div class="h-1 w-4/5 rounded-full bg-surface-7"></div>
			</div>
		</div>
	</div>
</div>
