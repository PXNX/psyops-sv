<!-- src/lib/component/ui/DatePicker.svelte -->
<!-- A daisyUI calendar in a dropdown, bound to an ISO date ("YYYY-MM-DD").
     Native <input type="date"> looks different in every browser and cannot be
     themed; this keeps the console look, supports min/max, and still submits a
     plain hidden input so it works inside ordinary GET/POST forms.
     Keyboard: Enter/Space opens, arrows move by day/week, PageUp/PageDown by
     month, Home goes to today, Enter picks, Esc closes. -->
<script lang="ts">
	import FluentCalendar from "~icons/fluent/calendar-24-regular";
	import FluentChevronLeft from "~icons/fluent/chevron-left-20-filled";
	import FluentChevronRight from "~icons/fluent/chevron-right-20-filled";
	import FluentDismiss from "~icons/fluent/dismiss-20-regular";
	import {
		addDays,
		addMonths,
		clampISODate,
		formatISODate,
		isValidISODate,
		isWithinRange,
		monthGrid,
		monthLabel,
		startOfMonth,
		todayISO,
		weekdayLabels
	} from "#lib/utils/calendar.js";

	interface Props {
		/** The chosen ISO date; bindable. Empty means "no date". */
		value?: string;
		/** Name of the hidden input submitted with the form. */
		name?: string;
		id?: string;
		min?: string;
		max?: string;
		placeholder?: string;
		disabled?: boolean;
		/** Allow clearing the value with a small × (default true). */
		clearable?: boolean;
		class?: string;
	}

	let {
		value = $bindable(""),
		name,
		id,
		min,
		max,
		placeholder = "Pick a date",
		disabled = false,
		clearable = true,
		class: className = ""
	}: Props = $props();

	const weekStartsOn = 1;
	const inputId = $derived(id ?? name ?? "date-picker");

	let open = $state(false);
	let view = $state(startOfMonth(isValidISODate(value) ? value : todayISO()));
	let active = $state(isValidISODate(value) ? value : todayISO());
	let root: HTMLDivElement | undefined = $state();
	let panel: HTMLDivElement | undefined = $state();

	const grid = $derived(monthGrid(view, weekStartsOn));
	const labels = $derived(weekdayLabels(weekStartsOn));
	const selectedLabel = $derived(formatISODate(value));

	$effect(() => {
		if (!open) return;
		const onDown = (event: PointerEvent) => {
			if (root && !root.contains(event.target as Node)) close(false);
		};
		document.addEventListener("pointerdown", onDown);
		return () => document.removeEventListener("pointerdown", onDown);
	});

	function allowed(iso: string): boolean {
		return isWithinRange(iso, min, max);
	}

	function openCalendar() {
		if (disabled) return;
		const anchor = clampISODate(isValidISODate(value) ? value : todayISO(), min, max);
		view = startOfMonth(anchor);
		active = anchor;
		open = true;
		queueMicrotask(() => focusActive());
	}

	function close(refocus = true) {
		open = false;
		if (refocus) root?.querySelector<HTMLButtonElement>("[data-trigger]")?.focus();
	}

	function pick(iso: string) {
		if (!allowed(iso)) return;
		value = iso;
		view = startOfMonth(iso);
		active = iso;
		close();
	}

	function clear() {
		value = "";
		close();
	}

	function focusActive() {
		panel?.querySelector<HTMLButtonElement>(`[data-day="${active}"]`)?.focus();
	}

	function move(iso: string) {
		const next = clampISODate(iso, min, max);
		active = next;
		view = startOfMonth(next);
		queueMicrotask(() => focusActive());
	}

	function onPanelKey(event: KeyboardEvent) {
		switch (event.key) {
			case "ArrowLeft":
				event.preventDefault();
				move(addDays(active, -1));
				break;
			case "ArrowRight":
				event.preventDefault();
				move(addDays(active, 1));
				break;
			case "ArrowUp":
				event.preventDefault();
				move(addDays(active, -7));
				break;
			case "ArrowDown":
				event.preventDefault();
				move(addDays(active, 7));
				break;
			case "PageUp":
				event.preventDefault();
				move(addMonths(active, -1));
				break;
			case "PageDown":
				event.preventDefault();
				move(addMonths(active, 1));
				break;
			case "Home":
				event.preventDefault();
				move(clampISODate(todayISO(), min, max));
				break;
			case "Escape":
				event.preventDefault();
				close();
				break;
			case "Tab":
				close(false);
				break;
		}
	}
</script>

<div class={["dropdown w-full", open && "dropdown-open", className].filter(Boolean).join(" ")} bind:this={root}>
	<div class="relative w-full">
		<button
			type="button"
			data-trigger
			{disabled}
			class="input input-bordered flex w-full items-center gap-2 text-left text-sm {clearable && value
				? 'pr-9'
				: ''} {value ? 'text-fg' : 'text-fg-faint'} disabled:opacity-50"
			aria-haspopup="dialog"
			aria-expanded={open}
			aria-controls="{inputId}-calendar"
			onclick={() => (open ? close() : openCalendar())}
		>
			<FluentCalendar class="size-4 shrink-0 text-fg-muted" />
			<span class="min-w-0 flex-1 truncate">{selectedLabel || placeholder}</span>
		</button>
		{#if clearable && value && !disabled}
			<button
				type="button"
				class="btn btn-ghost btn-square btn-xs absolute top-1/2 right-1.5 -translate-y-1/2"
				aria-label="Clear date"
				onclick={clear}
			>
				<FluentDismiss class="size-3.5" />
			</button>
		{/if}
	</div>

	{#if name}
		<input type="hidden" {name} {value} />
	{/if}

	{#if open}
		<div
			bind:this={panel}
			id="{inputId}-calendar"
			role="dialog"
			tabindex="-1"
			aria-label="Choose a date"
			class="dropdown-content z-50 mt-1 w-72 rounded-sm border border-line/20 bg-surface-2 p-3 shadow-2xl"
			onkeydown={onPanelKey}
		>
			<div class="mb-2 flex items-center justify-between gap-1">
				<button
					type="button"
					class="btn btn-ghost btn-square btn-sm"
					aria-label="Previous month"
					onclick={() => (view = addMonths(view, -1))}
				>
					<FluentChevronLeft class="size-4" />
				</button>
				<span class="text-sm font-semibold tracking-wide text-fg" aria-live="polite">{monthLabel(view)}</span>
				<button
					type="button"
					class="btn btn-ghost btn-square btn-sm"
					aria-label="Next month"
					onclick={() => (view = addMonths(view, 1))}
				>
					<FluentChevronRight class="size-4" />
				</button>
			</div>

			<div class="grid grid-cols-7 gap-0.5 text-center" aria-hidden="true">
				{#each labels as label (label)}
					<span class="pb-1 text-[10px] font-medium uppercase tracking-wider text-fg-muted">{label.slice(0, 2)}</span>
				{/each}
			</div>

			<div class="grid grid-cols-7 gap-0.5" aria-label={monthLabel(view)}>
				{#each grid as week, w (w)}
					{#each week as day (day.iso)}
						<button
							type="button"
							data-day={day.iso}
							disabled={!allowed(day.iso)}
							tabindex={day.iso === active ? 0 : -1}
							aria-label={formatISODate(day.iso)}
							aria-pressed={day.iso === value}
							aria-current={day.today ? "date" : undefined}
							class="btn h-8 min-h-0 w-full rounded-sm px-0 text-xs font-normal
								{day.iso === value ? 'btn-primary' : 'btn-ghost'}
								{day.today && day.iso !== value ? 'border border-primary/50 text-primary-fg' : ''}
								{!day.inMonth ? 'text-fg-faint opacity-60' : ''}"
							onclick={() => pick(day.iso)}
						>
							{day.day}
						</button>
					{/each}
				{/each}
			</div>

			<div class="mt-2 flex items-center justify-between border-t border-line/15 pt-2">
				<button type="button" class="btn btn-ghost btn-xs" onclick={() => pick(clampISODate(todayISO(), min, max))}>
					Today
				</button>
				{#if clearable && value}
					<button type="button" class="btn btn-ghost btn-xs" onclick={clear}>Clear</button>
				{/if}
			</div>
		</div>
	{/if}
</div>
