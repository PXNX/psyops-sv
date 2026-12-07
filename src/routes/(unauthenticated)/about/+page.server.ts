import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { collectDependencyData } from "#lib/server/meta/dependencies.js";
import { parseChangelog } from "#lib/changelog.js";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async () => {
	const { licenses, iconSets } = collectDependencyData();

	let changelog = "";
	try {
		changelog = readFileSync(resolve("CHANGELOG.md"), "utf-8");
	} catch {
		changelog = "";
	}
	const [latest] = parseChangelog(changelog).filter((r) => r.groups.length > 0);

	return {
		latest: latest ? { version: latest.version, title: latest.title } : null,
		licenses,
		iconSets
	};
};
