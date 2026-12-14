// src/routes/(authenticated)/moderation/+layout.server.ts
// AUTH DISABLED (Chronicle fork, for now): login redirect and role check
// commented out; the prefilled admin session (hooks.server.ts) is used.
// import { error, redirect } from "@sveltejs/kit";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = async ({ locals }) => {
	const account = locals.account!;

	// if (!account) {
	// 	return redirect(302, "/auth/login");
	// }
	//
	// // Check if user is moderator or admin
	// if (account.role !== "moderator" && account.role !== "admin") {
	// 	return error(403, "Only moderators can access this page");
	// }

	return { account };
};
