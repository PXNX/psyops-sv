<!-- Command palette: Cmd/Ctrl+K opens a searchable, grouped index of every
     destination. Arrows move, Enter jumps, Escape closes. -->
<script lang="ts">
	import { goto } from "$app/navigation";
	import SearchIcon from "~icons/fluent/search-24-regular";
	import ArrowIcon from "~icons/fluent/arrow-enter-20-regular";
	import CloseIcon from "~icons/fluent/dismiss-20-regular";
	import { IconButton } from "#lib/component/ui/index.js";
	import { lockPageScroll, trapFocus } from "#lib/utils/overlay.js";
	import type { NavIcon } from "#lib/config/sections.js";
	import { navIcon } from "./shell/nav-icons.js";

	interface PaletteItem {
		href: string;
		label: string;
		description?: string;
		group?: string;
		icon?: NavIcon;
		keywords?: string[];
	}

	let { open = $bindable(false), items }: { open: boolean; items: PaletteItem[] } = $props();

	let query = $state("");
	let active = $state(0);
	let inputEl = $state<HTMLInputElement | undefined>();
	let listEl = $state<HTMLUListElement | undefined>();
	let dialogEl = $state<HTMLElement | undefined>();

	const filtered = $derived.by(() => {
		const q = query.trim().toLowerCase();
		const pool = q
			? items.filter((item) => {
					const haystack = [item.label, item.description ?? "", item.href, item.group ?? "", ...(item.keywords ?? [])]
						.join(" ")
						.toLowerCase();
					return q.split(/\s+/).every((word) => haystack.includes(word));
				})
			: items;
		const seen = new Set<string>();
		return pool
			.filter((item) => {
				if (seen.has(item.href)) return false;
				seen.add(item.href);
				return true;
			})
			.map((item, index) => ({ ...item, index }));
	});

	const grouped = $derived.by(() => {
		const groups: { label: string; items: typeof filtered }[] = [];
		for (const item of filtered) {
			const label = item.group ?? "Sections";
			const last = groups[groups.length - 1];
			if (last && last.label === label) last.items.push(item);
			else groups.push({ label, items: [item] });
		}
		return groups;
	});

	/** The highlighted row is the first result again after each search. */
	$effect(() => {
		void query;
		active = 0;
	});

	$effect(() => {
		if (!open) return;
		const row = listEl?.querySelector<HTMLElement>(`[data-index="${active}"]`);
		row?.scrollIntoView({ block: "nearest" });
	});

	// Opening resets the search and focuses the field; closing unlocks the page.
	$effect(() => {
		if (!open) return;
		query = "";
		active = 0;
		const opener = document.activeElement as HTMLElement | null;
		const unlock = lockPageScroll();
		const focus = requestAnimationFrame(() => inputEl?.focus());
		return () => {
			cancelAnimationFrame(focus);
			unlock();
			opener?.focus?.({ preventScroll: true });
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
		} else if (event.key === "Tab") {
			trapFocus(event, dialogEl ?? null);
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
		<div
			bind:this={dialogEl}
			tabindex="-1"
			class="panel relative z-10 mx-auto w-[calc(100vw-1.5rem)] max-w-2xl overflow-hidden rounded-sm border-line/20 p-0 shadow-2xl outline-none"
		>
			<div class="h-0.5 w-full bg-gradient-to-r from-primary/80 via-primary/25 to-transparent" aria-hidden="true"></div>
			<div class="flex items-center gap-2.5 border-b border-line/15 px-4">
				<SearchIcon class="size-5 shrink-0 text-fg-muted" aria-hidden="true" />
				<input
					bind:this={inputEl}
					bind:value={query}
					class="w-full bg-transparent py-4 text-sm text-fg outline-none placeholder:text-fg-faint"
					placeholder="Search sections, tools and records…"
					aria-label="Search sections"
					aria-controls="palette-results"
					aria-activedescendant={filtered[active] ? `palette-item-${active}` : undefined}
					role="combobox"
					aria-expanded="true"
					autocomplete="off"
					spellcheck="false"
				/>
				<kbd class="kbd kbd-sm hidden shrink-0 sm:inline-flex">esc</kbd>
				<IconButton
					icon={CloseIcon}
					label="Close search"
					variant="ghost"
					size="sm"
					shape="square"
					class="sm:hidden"
					onclick={() => (open = false)}
				/>
			</div>
			<ul
				bind:this={listEl}
				id="palette-results"
				class="max-h-[62vh] overflow-y-auto p-2"
				role="listbox"
				aria-label="Sections"
			>
				{#each grouped as group (group.label)}
					<li
						class="px-2 pt-2 pb-1 font-mono text-[9px] font-semibold tracking-[0.2em] text-fg-faint uppercase"
						role="presentation"
					>
						{group.label}
					</li>
					{#each group.items as item (item.href)}
						{const Icon = $derived(item.icon ? navIcon(item.icon) : null)}
						<li id={`palette-item-${item.index}`} role="option" aria-selected={item.index === active}>
							<a
								href={item.href}
								class="flex items-center gap-3 rounded-sm px-2.5 py-2 text-sm transition-colors {item.index === active
									? 'bg-primary/12 text-fg'
									: 'text-fg-soft'}"
								onclick={(event) => {
									event.preventDefault();
									go(item.href);
								}}
								onmouseenter={() => (active = item.index)}
								tabindex="-1"
							>
								{#if Icon}
									<span
										class="grid size-7 shrink-0 place-items-center rounded-sm border {item.index === active
											? 'border-primary/35 bg-primary/15 text-primary-fg'
											: 'border-line/12 bg-surface-4 text-fg-muted'}"
									>
										<Icon class="size-4" />
									</span>
								{/if}
								<span class="min-w-0 flex-1">
									<span class="block truncate font-medium">{item.label}</span>
									{#if item.description}
										<span class="block truncate text-[11px] text-fg-muted">{item.description}</span>
									{/if}
								</span>
								<span class="data hidden shrink-0 text-[10px] text-fg-faint sm:inline">{item.href}</span>
								{#if item.index === active}
									<ArrowIcon class="size-4 shrink-0 text-primary-fg" aria-hidden="true" />
								{/if}
							</a>
						</li>
					{/each}
				{:else}
					<li class="px-3 py-10 text-center text-sm text-fg-muted">
						No section matches “{query}”. Try “market”, “state” or “settings”.
					</li>
				{/each}
			</ul>
			<div class="flex items-center gap-4 border-t border-line/12 bg-surface-3 px-4 py-2 text-[10px] text-fg-faint">
				<span class="flex items-center gap-1.5"
					><kbd class="kbd kbd-xs">↑</kbd><kbd class="kbd kbd-xs">↓</kbd> move</span
				>
				<span class="flex items-center gap-1.5"><kbd class="kbd kbd-xs">↵</kbd> open</span>
				<span class="ml-auto hidden items-center gap-1.5 sm:flex">
					<kbd class="kbd kbd-xs">⌘K</kbd> toggle
				</span>
			</div>
		</div>
	</div>
{/if}
