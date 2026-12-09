import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { collectDependencyData } from "#lib/server/meta/dependencies.js";
import { parseChangelog } from "#lib/changelog.js";
import { docs } from "#lib/docs/index.js";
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

	return {
		version,
		latest: latest ? { version: latest.version } : null,
		packageCount: licenses.length,
		iconSetCount: iconSets.length,
		docsCount: docs.length
	};
};
