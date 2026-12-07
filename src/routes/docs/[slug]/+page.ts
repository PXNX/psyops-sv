import { error } from "@sveltejs/kit";

import { loadDoc } from "#lib/docs/index.js";

import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ params }) => {
	const doc = await loadDoc(params.slug);
	if (!doc) {
		error(404, `Documentation for "${params.slug}" was not found.`);
	}

	return {
		component: doc.component,
		meta: doc.meta,
		stats: doc.stats
	};
};
