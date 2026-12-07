import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { collectDependencyData } from "#lib/server/meta/dependencies.js";
import { parseChangelog } from "#lib/changelog.js";
import { docs, groupedDocs } from "#lib/docs/index.js";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async () => {
	const { licenses, iconSets, version } = collectDependencyData();

	let changelog = "";
	try {
		changelog = readFileSync(resolve("CHANGELOG.md"), "utf-8");
	} catch {
		changelog = "";
	}
	const [latest] = parseChangelog(changelog).filter((release) => release.groups.length > 0);
	const latestItems = latest
		? latest.groups.flatMap((group) => group.components.flatMap((component) => component.items))
		: [];

	return {
		version,
		latest:
			latest && latestItems.length > 0
				? {
						version: latest.version,
						title: latest.title,
						items: latestItems.slice(0, 4),
						total: latestItems.length
					}
				: null,
		licenses,
		iconSets,
		docsCount: docs.length,
		docsCategories: groupedDocs(docs).length
	};
};
