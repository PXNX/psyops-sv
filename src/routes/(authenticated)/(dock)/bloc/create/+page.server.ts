// src/routes/(authenticated)/(dock)/bloc/create/+page.server.ts
import { db } from "#lib/server/db.js";
import { blocs, states, presidents, blocActionCooldowns, files, blocLeaders } from "#lib/server/schema.js";
import { error, redirect } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import type { PageServerLoad, Actions } from "./$types";
import { superValidate, message } from "sveltekit-superforms";
import { valibot } from "sveltekit-superforms/adapters/valibot";
import { createBlocSchema } from "./schema";
import { uploadFileFromForm, getLogoUrl } from "#lib/server/backblaze.js";

export const load: PageServerLoad = async ({ locals }) => {
	const account = locals.account!;

	// Presidency and cooldown lookups run in parallel; presidency checks fail fast
	const [presidency, [cooldown], form] = await Promise.all([
		// Check if user is a president
		db
			.select({
				stateId: presidents.stateId,
				stateName: states.name,
				stateLogo: states.logo,
				currentBlocId: states.blocId
			})
			.from(presidents)
			.innerJoin(states, eq(presidents.stateId, states.id))
			.where(eq(presidents.userId, account.id))
			.limit(1)
			.then(([presidency]) => {
				if (!presidency) {
					error(403, "Only state presidents can create blocs");
				}
				if (presidency.currentBlocId) {
					error(400, "Your state is already in a bloc. Leave it first to create a new one.");
				}
				return presidency;
			}),
		// Check cooldown (24 hours)
		db.select().from(blocActionCooldowns).where(eq(blocActionCooldowns.userId, account.id)).limit(1),
		superValidate(valibot(createBlocSchema))
	]);

	const now = new Date();
	const cooldownEndTime = cooldown ? new Date(cooldown.lastActionAt.getTime() + 24 * 60 * 60 * 1000) : null;
	const onCooldown = cooldownEndTime && now < cooldownEndTime;
	const timeRemaining = onCooldown ? Math.ceil((cooldownEndTime!.getTime() - now.getTime()) / (1000 * 60 * 60)) : 0;

	return {
		form,
		state: {
			id: presidency.stateId,
			name: presidency.stateName,
			logo: await getLogoUrl(presidency.stateLogo)
		},
		onCooldown,
		timeRemaining
	};
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const account = locals.account!;
		const form = await superValidate(request, valibot(createBlocSchema));

		if (!form.valid) {
			return message(form, "Please fix the validation errors", { status: 400 });
		}

		// Verify user is president
		const [presidency] = await db
			.select({ stateId: presidents.stateId })
			.from(presidents)
			.innerJoin(states, eq(presidents.stateId, states.id))
			.where(eq(presidents.userId, account.id))
			.limit(1);

		if (!presidency) {
			return message(form, "Only state presidents can create blocs", { status: 403 });
		}

		// Check cooldown
		const [cooldown] = await db
			.select()
			.from(blocActionCooldowns)
			.where(eq(blocActionCooldowns.userId, account.id))
			.limit(1);

		const now = new Date();
		if (cooldown) {
			const cooldownEnd = new Date(cooldown.lastActionAt.getTime() + 24 * 60 * 60 * 1000);
			if (now < cooldownEnd) {
				const hoursLeft = Math.ceil((cooldownEnd.getTime() - now.getTime()) / (1000 * 60 * 60));
				return message(form, `Please wait ${hoursLeft} hours before creating/joining/leaving a bloc`, {
					status: 429
				});
			}
		}

		const { name, color, description, logo } = form.data;

		// Check if name already exists
		const [existing] = await db.select().from(blocs).where(eq(blocs.name, name)).limit(1);
		if (existing) {
			return message(form, "A bloc with this name already exists", { status: 400 });
		}

		let result: { id: number };
		try {
			result = await db.transaction(async (tx) => {
				let logoFileId: number | null = null;

				// Upload logo if provided
				if (logo) {
					const logoUploadResult = await uploadFileFromForm(logo);

					if (!logoUploadResult.success) {
						throw new Error("Failed to upload logo");
					}

					// Create file record in database
					const [fileRecord] = await tx
						.insert(files)
						.values({
							key: logoUploadResult.key,
							fileName: logo.name,
							contentType: "image/webp",
							sizeBytes: logo.size,
							uploadedBy: account.id
						})
						.returning();
					logoFileId = fileRecord.id;
				}

				// Create the bloc
				const [newBloc] = await tx
					.insert(blocs)
					.values({
						name,
						color,
						description: description || null,
						logo: logoFileId
					})
					.returning();

				// Add state to bloc
				await tx.update(states).set({ blocId: newBloc.id }).where(eq(states.id, presidency.stateId));

				// The founding state leads the bloc: its president is the first bloc
				// leader until the member states elect someone (30-day cycles).
				await tx.insert(blocLeaders).values({ userId: account.id, blocId: newBloc.id });

				// Update cooldown
				await tx
					.insert(blocActionCooldowns)
					.values({
						userId: account.id,
						lastActionAt: now
					})
					.onConflictDoUpdate({
						target: blocActionCooldowns.userId,
						set: { lastActionAt: now }
					});

				return newBloc;
			});
		} catch (e) {
			console.error("Error creating bloc:", e);
			if (e instanceof Error && e.message === "Failed to upload logo") {
				return message(form, "Failed to upload logo", { status: 500 });
			}
			return message(form, "Failed to create bloc", { status: 500 });
		}

		// Outside the try: a redirect is thrown, and catching it reported a
		// successful creation as "Failed to create bloc".
		throw redirect(303, `/bloc/${result.id}`);
	}
};
