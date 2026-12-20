<!-- src/lib/component/CommandPalette.svelte -->
<!-- Quick jump for wide screens: Cmd/Ctrl+K opens a filtered list of every
     section, arrows move, Enter goes. The dock stays short; this is the index. -->
<script lang="ts">
	import { goto } from "$app/navigation";
	import SearchIcon from "~icons/fluent/search-24-regular";

	interface Item {
		href: string;
		label: string;
	}

	let { open = $bindable(false), items }: { open: boolean; items: Item[] } = $props();

	let query = $state("");
	let active = $state(0);
	let inputEl = $state<HTMLInputElement | undefined>();

	const filtered = $derived.by(() => {
		const q = query.trim().toLowerCase();
		const pool = q
			? items.filter((item) => item.label.toLowerCase().includes(q) || item.href.toLowerCase().includes(q))
			: items;
		return pool.slice(0, 10);
	});

	/** The highlighted row is the first result again after each search. */
	$effect(() => {
		void filtered;
		active = 0;
	});

	// Opening resets the search and focuses the field; closing unlocks the page.
	$effect(() => {
		if (!open) return;
		query = "";
		active = 0;
		const { overflow } = document.body.style;
		document.body.style.overflow = "hidden";
		const focus = requestAnimationFrame(() => inputEl?.focus());
		return () => {
			cancelAnimationFrame(focus);
			document.body.style.overflow = overflow;
		};
	});

	function go(href: string) {
		open = false;
		void goto(href);
	}

	function onKeydown(event: KeyboardEvent) {
		// Cmd/Ctrl+K toggles from anywhere, even inside another input.
		if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
			event.preventDefault();
			open = !open;
			return;
		}
		if (!open) return;
		if (event.key === "Escape") {
			event.preventDefault();
			open = false;
		} else if (event.key === "ArrowDown") {
			event.preventDefault();
			active = Math.min(active + 1, filtered.length - 1);
		} else if (event.key === "ArrowUp") {
			event.preventDefault();
			active = Math.max(active - 1, 0);
		} else if (event.key === "Enter") {
			event.preventDefault();
			const item = filtered[active];
			if (item) go(item.href);
		}
	}
</script>

<svelte:window onkeydown={onKeydown} />

{#if open}
	<div class="modal modal-open modal-top z-5003" role="dialog" aria-modal="true" aria-label="Command palette">
		<!-- Same backdrop convention as Modal.svelte. -->
		<div class="modal-backdrop" onclick={() => (open = false)} role="presentation"></div>
		<div class="panel relative z-10 mx-auto w-[calc(100vw-1.5rem)] max-w-xl overflow-hidden rounded-sm p-0">
			<div class="flex items-center gap-2 border-b border-line/15 px-4">
				<SearchIcon class="size-5 shrink-0 text-fg-muted" aria-hidden="true" />
				<input
					bind:this={inputEl}
					bind:value={query}
					class="w-full bg-transparent py-3.5 text-sm text-fg outline-none placeholder:text-fg-faint"
					placeholder="Jump to a section…"
					aria-label="Search sections"
					aria-controls="palette-results"
					aria-activedescendant={filtered[active] ? `palette-item-${active}` : undefined}
					role="combobox"
					aria-expanded="true"
					autocomplete="off"
					spellcheck="false"
				/>
				<kbd class="kbd kbd-sm hidden shrink-0 sm:inline-flex">esc</kbd>
			</div>
			<ul id="palette-results" class="max-h-[60vh] overflow-y-auto p-1" role="listbox" aria-label="Sections">
				{#each filtered as item, i (item.href)}
					<li id={`palette-item-${i}`} role="option" aria-selected={i === active}>
						<a
							href={item.href}
							class="flex items-center justify-between gap-3 rounded-sm px-3 py-2 text-sm transition-colors {i ===
							active
								? 'bg-primary/12 text-fg'
								: 'text-fg-soft'}"
							onclick={(event) => {
								event.preventDefault();
								go(item.href);
							}}
							onmouseenter={() => (active = i)}
							tabindex="-1"
						>
							<span class="truncate">{item.label}</span>
							<span class="data shrink-0 text-xs text-fg-faint">{item.href}</span>
						</a>
					</li>
				{:else}
					<li class="px-3 py-6 text-center text-sm text-fg-muted">No section matches “{query}”.</li>
				{/each}
			</ul>
		</div>
	</div>
{/if}
