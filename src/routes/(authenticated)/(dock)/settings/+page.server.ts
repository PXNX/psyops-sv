// src/routes/(authenticated)/(dock)/settings/+page.server.ts
import { invalidateSession } from "#lib/server/auth.js";
import { db } from "#lib/server/db.js";
import { userProfiles, accounts } from "#lib/server/schema.js";
import { themes } from "#lib/themes.js";
import { isTimeFormat } from "#lib/utils/game-time.js";
import { redirect, fail } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals }) => {
	const account = locals.account!;

	const profile = await db.query.userProfiles.findFirst({
		where: eq(userProfiles.accountId, account.id)
	});

	return {
		accountId: account.id,
		profile: {
			email: account.email,
			name: profile?.name,
			notifyNewspaperPosts: account.notifyNewspaperPosts,
			notifyDirectMessages: account.notifyDirectMessages,
			notifyWarDeclarations: account.notifyWarDeclarations,
			notifyBattleResults: account.notifyBattleResults,
			notifyElections: account.notifyElections,
			notifyTravelComplete: account.notifyTravelComplete,
			notifyShiftComplete: account.notifyShiftComplete,
			notifyMarketSales: account.notifyMarketSales,
			notifyNewProposals: account.notifyNewProposals,
			theme: profile?.theme ?? "dark",
			loadImages: profile?.loadImages ?? true,
			timeFormat: profile?.timeFormat ?? "real",
			telegramUsername: profile?.telegramUsername,
			telegramId: profile?.telegramId
		}
	};
};

export const actions: Actions = {
	// Ending the session happens here, behind SvelteKit's POST origin check,
	// so a third-party page can't sign players out with a plain link.
	logout: async ({ locals, cookies }) => {
		if (locals.session) await invalidateSession(locals.session.id);
		cookies.delete("session", { path: "/" });
		redirect(303, "/");
	},
	disconnectTelegram: async ({ locals }) => {
		const account = locals.account!;

		try {
			await db
				.update(userProfiles)
				.set({
					telegramId: null,
					telegramUsername: null,
					updatedAt: new Date()
				})
				.where(eq(userProfiles.accountId, account.id));

			return { success: true };
		} catch (err) {
			console.error("Telegram disconnect error:", err);
			return fail(500, { error: "Failed to disconnect Telegram account" });
		}
	},
	updateNotifications: async ({ request, locals }) => {
		const account = locals.account!;
		const formData = await request.formData();

		const updates: Record<string, any> = { updatedAt: new Date() };

		const notificationFields = [
			"notifyNewspaperPosts",
			"notifyDirectMessages",
			"notifyWarDeclarations",
			"notifyBattleResults",
			"notifyElections",
			"notifyTravelComplete",
			"notifyShiftComplete",
			"notifyMarketSales",
			"notifyNewProposals"
		];

		for (const field of notificationFields) {
			const value = formData.get(field);
			if (value !== null) {
				updates[field] = value === "true";
			}
		}

		try {
			await db.update(accounts).set(updates).where(eq(accounts.id, account.id));

			return { success: true };
		} catch (err) {
			console.error("Update notifications error:", err);
			return fail(500, { error: "Failed to update notification settings" });
		}
	},
	updateSettings: async ({ request, locals }) => {
		const account = locals.account!;
		const formData = await request.formData();
		const requestedTheme = formData.get("theme") as string;
		const theme = themes.includes(requestedTheme) ? requestedTheme : "dark";
		const loadImages = formData.get("loadImages") === "true";
		const requestedTimeFormat = formData.get("timeFormat");
		const timeFormat = isTimeFormat(requestedTimeFormat) ? requestedTimeFormat : "real";

		try {
			await db
				.update(userProfiles)
				.set({
					theme,
					loadImages,
					timeFormat,
					updatedAt: new Date()
				})
				.where(eq(userProfiles.accountId, account.id));

			return { success: true };
		} catch (err) {
			console.error("Update settings error:", err);
			return fail(500, { error: "Failed to update settings" });
		}
	},
	deleteAccount: async ({ request, locals, cookies }) => {
		const account = locals.account;

		// The session may already be gone (e.g. the account was deleted on a
		// previous attempt). Treat that as success and send the user home instead
		// of dereferencing a null account.
		if (!account) {
			cookies.delete("session", { path: "/" });
			return redirect(302, "/");
		}

		const formData = await request.formData();
		const confirmation = formData.get("confirmation");

		if (confirmation !== "DELETE") {
			return fail(400, { deleteError: "Please type DELETE to confirm account deletion." });
		}

		try {
			await db.delete(accounts).where(eq(accounts.id, account.id));
			cookies.delete("session", { path: "/" });
		} catch (err) {
			console.error("Delete account error:", err);
			return fail(500, { deleteError: "Failed to delete account. Please try again." });
		}

		// redirect() signals via a thrown control-flow object, so it must live
		// outside the try/catch above — otherwise the successful redirect is caught
		// and logged as an error instead of redirecting the user.
		return redirect(302, "/");
	}
};
