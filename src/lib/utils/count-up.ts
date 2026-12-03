// Count-up animation for numeric stats, used through `use:countUp`.
// Respects reduced-motion and leaves the text alone when not in a browser.

type CountUpOptions = {
	value: number;
	format?: (n: number) => string;
	duration?: number;
};

function resolve(
	input: number | CountUpOptions
): Required<Pick<CountUpOptions, "value" | "duration">> & Pick<CountUpOptions, "format"> {
	if (typeof input === "number") return { value: input, duration: 650 };
	return { value: input.value, duration: input.duration ?? 650, format: input.format };
}

export function countUp(node: HTMLElement, input: number | CountUpOptions) {
	if (typeof window === "undefined") return;

	let { value, format, duration } = resolve(input);
	let raf = 0;
	let start: number | null = null;

	const render = (n: number) => {
		node.textContent = format ? format(n) : String(value % 1 ? n.toFixed(1) : Math.round(n));
	};

	const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
	if (reduced || duration <= 0) {
		render(value);
		return {
			update(next: number | CountUpOptions) {
				({ value, format, duration } = resolve(next));
				render(value);
			},
			destroy() {}
		};
	}

	// Ease out cubic for a snappy, satisfying settle.
	const ease = (t: number) => 1 - Math.pow(1 - t, 3);

	const tick = (ts: number) => {
		if (start == null) start = ts;
		const t = Math.min(1, (ts - start) / duration);
		render(value * ease(t));
		if (t < 1) raf = requestAnimationFrame(tick);
	};

	raf = requestAnimationFrame(tick);

	return {
		update(next: number | CountUpOptions) {
			const prev = value;
			({ value, format, duration } = resolve(next));
			if (prev === value) {
				render(value);
				return;
			}
			cancelAnimationFrame(raf);
			start = null;
			raf = requestAnimationFrame(tick);
		},
		destroy() {
			cancelAnimationFrame(raf);
		}
	};
}
