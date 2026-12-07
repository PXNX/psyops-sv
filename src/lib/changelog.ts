// Shared parser for the Keep-a-Changelog style CHANGELOG.md so both the
// about page sheet and the dedicated /changelog page stay consistent.

export interface ChangelogComponent {
	name: string;
	items: string[];
}

export interface ChangelogGroup {
	title: string;
	type: string;
	components: ChangelogComponent[];
}

export interface ChangelogRelease {
	version: string;
	/** Short human summary of the day, from the heading (`## [2026-12-06] - Supply polish`). */
	title: string;
	groups: ChangelogGroup[];
}

const TYPE_HINTS: Record<string, { type: string; tone: string }> = {
	Added: { type: "feature", tone: "green" },
	Changed: { type: "change", tone: "blue" },
	Fixed: { type: "fix", tone: "amber" },
	Security: { type: "security", tone: "red" },
	Removed: { type: "removal", tone: "neutral" },
	Deprecated: { type: "deprecation", tone: "neutral" }
};

const CONVENTIONAL = /^(feat|fix|chore|docs|refactor|perf|security|test|build|ci)(?:\(([^)]+)\))?:\s*(.+)$/i;

export function parseChangelog(raw: string): ChangelogRelease[] {
	const releases: ChangelogRelease[] = [];
	let release: ChangelogRelease | null = null;
	let group: ChangelogGroup | null = null;
	for (const line of raw.split("\n")) {
		const versionMatch = line.match(/^## \[(.+?)\](?:\s*-\s*(.+))?$/);
		if (versionMatch) {
			if (release) releases.push(release);
			release = { version: versionMatch[1]!, title: (versionMatch[2] ?? "").trim(), groups: [] };
			group = null;
			continue;
		}
		const sectionMatch = line.match(/^### (.+)$/);
		if (sectionMatch && release) {
			const title = sectionMatch[1]!.trim();
			// Only features and fixes belong in the player-facing changelog.
			if (title !== "Added" && title !== "Fixed") {
				group = null;
				continue;
			}
			const hint = TYPE_HINTS[title] ?? { type: title.toLowerCase(), tone: "neutral" };
			group = { title, type: hint.type, components: [] };
			release.groups.push(group);
			continue;
		}
		const itemMatch = line.match(/^- (.+)$/);
		if (itemMatch && group) {
			const text = itemMatch[1]!.trim();
			const conventional = text.match(CONVENTIONAL);
			if (conventional && !["feat", "fix"].includes(conventional[1]!.toLowerCase())) continue;
			const component = conventional?.[2]?.trim() || "General";
			const message = conventional?.[3]?.trim() || text;
			let entry = group.components.find((c) => c.name === component);
			if (!entry) {
				entry = { name: component, items: [] };
				group.components.push(entry);
			}
			entry.items.push(message);
		}
	}
	if (release) releases.push(release);
	return releases;
}
