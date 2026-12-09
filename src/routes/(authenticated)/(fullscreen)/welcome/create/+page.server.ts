// src/routes/(authenticated)/(fullscreen)/welcome/create/+page.server.ts
import { db } from "#lib/server/db.js";
import { userProfiles, userWallets, files, residences } from "#lib/server/schema.js";
import { redirect, error } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import type { Actions, PageServerLoad } from "./$types";
import { uploadFileFromForm } from "#lib/server/backblaze.js";
import { superValidate, message } from "sveltekit-superforms";
import { valibot } from "sveltekit-superforms/adapters/valibot";
import { createProfileSchema } from "./schema";

import { STARTING_BALANCE } from "#lib/config/game/economy.config.js";

export const load: PageServerLoad = async ({ locals }) => {
	const account = locals.account!;

	// Check if user already has a profile set up
	const existingProfile = await db.query.userProfiles.findFirst({
		where: eq(userProfiles.accountId, account.id)
	});

	// If profile already has a name, check residence status
	if (existingProfile?.name) {
		// Check if user has a residence
		const existingResidence = await db.query.residences.findFirst({
			where: eq(residences.userId, account.id)
		});

		// If they have both profile and residence, go to dashboard
		if (existingResidence) {
			throw redirect(302, "/");
		}

		// If they have profile but no residence, go to region selection
		throw redirect(302, "/welcome/region");
	}

	const form = await superValidate(valibot(createProfileSchema));

	return {
		form
	};
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const account = locals.account!;
		const form = await superValidate(request, valibot(createProfileSchema));

		if (!form.valid) {
			return message(form, "Please fix the validation errors", { status: 400 });
		}

		const { name, bio, logo, politicalViews } = form.data;

		// Check if profile already exists
		const existingProfile = await db.query.userProfiles.findFirst({
			where: eq(userProfiles.accountId, account.id)
		});

		if (existingProfile?.name) {
			return message(form, "Profile already completed", { status: 400 });
		}

		try {
			// Use transaction for everything
			await db.transaction(async (tx) => {
				let logoFileId: number | null = null;

				// Upload logo if provided
				if (logo) {
					const logoUploadResult = await uploadFileFromForm(logo);

					if (!logoUploadResult.success) {
						tx.rollback();
						throw new Error("Failed to upload logo");
					}

					// Create file record in database
					const [fileResult] = await tx
						.insert(files)
						.values({
							key: logoUploadResult.key,
							fileName: logo.name,
							contentType: "image/webp",
							sizeBytes: logo.size,
							uploadedBy: account.id
						})
						.returning();
					logoFileId = fileResult.id;
				}

				// Build bio with political views if provided
				let fullBio = bio || "";
				if (politicalViews && politicalViews.trim()) {
					const viewsCapitalized = politicalViews.charAt(0).toUpperCase() + politicalViews.slice(1);
					fullBio = fullBio
						? `Political Views: ${viewsCapitalized}\n\n${fullBio}`
						: `Political Views: ${viewsCapitalized}`;
				}

				// Update or create user profile
				if (existingProfile) {
					await tx
						.update(userProfiles)
						.set({
							name,
							bio: fullBio || null,
							logo: logoFileId,
							updatedAt: new Date()
						})
						.where(eq(userProfiles.accountId, account.id));
				} else {
					await tx.insert(userProfiles).values({
						accountId: account.id,
						name,
						bio: fullBio || null,
						logo: logoFileId
					});
				}

				// Don't create profile edit history for first-time setup
				// This will be created on subsequent edits

				// Check if user already has a wallet
				const existingWallet = await tx.query.userWallets.findFirst({
					where: eq(userWallets.userId, account.id)
				});

				// Create wallet with starting balance if it doesn't exist
				if (!existingWallet) {
					await tx.insert(userWallets).values({
						userId: account.id,
						balance: STARTING_BALANCE,
						updatedAt: new Date()
					});
				}
			});

			// Redirect to region selection or main app
		} catch (err) {
			console.error("Error creating profile:", err);
			return message(form, "Failed to create profile. Please try again.", { status: 500 });
		}

		redirect(303, "/welcome/region");
	}
};
