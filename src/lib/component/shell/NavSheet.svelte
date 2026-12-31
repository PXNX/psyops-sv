<!-- Full-height navigation sheet on phones and small tablets: a search entry
     and every destination grouped the same way as the desktop sidebar. -->
<script lang="ts">
	import BottomSheet from "#lib/component/BottomSheet.svelte";
	import FluentSearch from "~icons/fluent/search-24-regular";
	import type { AppNavGroup } from "#lib/config/sections.js";
	import AppNav from "./AppNav.svelte";

	interface Props {
		open: boolean;
		groups: AppNavGroup[];
		pathname: string;
		profileHref: string;
		onSearch: () => void;
	}

	let { open = $bindable(false), groups, pathname, profileHref, onSearch }: Props = $props();
</script>

<BottomSheet bind:open title="Navigate">
	{#snippet children()}
		<button
			type="button"
			class="press-spring mb-4 flex min-h-11 w-full items-center gap-3 rounded-sm border border-line/20 bg-surface-1 px-3 text-left text-sm text-fg-muted transition-colors hover:border-primary/50 hover:text-fg"
			onclick={() => {
				open = false;
				onSearch();
			}}
		>
			<FluentSearch class="size-4 shrink-0" aria-hidden="true" />
			<span class="flex-1">Search every section…</span>
			<kbd class="kbd kbd-xs hidden sm:inline-flex">⌘K</kbd>
		</button>
		<AppNav {groups} {pathname} {profileHref} variant="sheet" onNavigate={() => (open = false)} />
	{/snippet}
</BottomSheet>
