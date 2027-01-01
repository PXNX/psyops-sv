// Shared overlay behaviour for modals, sheets and the command palette.
// The dock shell scrolls inside #main-content rather than the window, so a
// body-only overflow lock leaves the page moving behind the dialog.

const FOCUSABLE =
	'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Stop the document and dock main scroller from moving while an overlay is open. */
export function lockPageScroll(): () => void {
	if (typeof document === "undefined") return () => {};
	const targets = [
		document.documentElement,
		document.body,
		document.querySelector<HTMLElement>("#main-content")
	].filter((el): el is HTMLElement => !!el);
	const previous = targets.map((el) => [el, el.style.overflow] as const);
	for (const el of targets) el.style.overflow = "hidden";
	return () => {
		for (const [el, value] of previous) el.style.overflow = value;
	};
}

/** Keep Tab / Shift+Tab inside the active dialog and wrap at the ends. */
export function trapFocus(event: KeyboardEvent, container: HTMLElement | null): void {
	if (event.key !== "Tab" || !container) return;
	const focusable = [...container.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
		(el) => el.getClientRects().length > 0 && !el.hasAttribute("inert")
	);
	if (focusable.length === 0) {
		event.preventDefault();
		container.focus({ preventScroll: true });
		return;
	}
	const first = focusable[0]!;
	const last = focusable[focusable.length - 1]!;
	const active = document.activeElement;
	if (event.shiftKey) {
		if (active === first || active === container || !container.contains(active)) {
			event.preventDefault();
			last.focus();
		}
	} else if (active === last || active === container || !container.contains(active)) {
		event.preventDefault();
		first.focus();
	}
}
