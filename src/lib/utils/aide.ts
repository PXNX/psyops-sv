// Shared copy for the aide-de-camp. Safe to import in the browser.
export function awayHeading(total: number): string {
	if (total === 0) return "Nothing happened while you were away — suspiciously quiet.";
	if (total === 1) return "One thing happened while you were away.";
	return `${total} things happened while you were away.`;
}

/** Short relative label for an activity-log timestamp. */
export function awayTimeLabel(iso: string, now = Date.now()): string {
	const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
	if (minutes < 2) return "just now";
	if (minutes < 60) return `${minutes} min ago`;
	const hours = Math.round(minutes / 60);
	if (hours < 24) return `${hours}h ago`;
	return `${Math.round(hours / 24)}d ago`;
}
