// The changelog is bundled at build time (?raw), not read from disk at
// runtime: serverless deployments only ship traced files, and CHANGELOG.md
// was never traced into the function - which is why the page used to claim
// no changelog was available. A bundled import cannot go missing.
import raw from "../../../CHANGELOG.md?raw";
import { parseChangelog } from "#lib/changelog.js";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async () => {
	return { releases: parseChangelog(raw) };
};
