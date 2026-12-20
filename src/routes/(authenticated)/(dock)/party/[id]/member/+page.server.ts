// src/routes/party/[id]/member/+page.server.ts
import { db } from "#lib/server/db.js";
import {
	politicalParties,
	partyMembers,
	partyMembershipApplications,
	files,
	states,
	regions
} from "#lib/server/schema.js";
import { eq, sql, and, count } from "drizzle-orm";
import { error, fail, redirect } from "@sveltejs/kit";
import type { Actions, PageServerLoad } from "./$types";
import { getSignedDownloadUrl } from "#lib/server/backblaze.js";

class AlreadyMemberError extends Error {}

export const load: PageServerLoad = async ({ params, locals }) => {
	const account = locals.account!;
	const partyId = parseInt(params.id);

	// Get party details
	const party = await db.query.politicalParties.findFirst({
		where: eq(politicalParties.id, partyId),
		with: {
			state: true,
			founder: {
				with: {
					profile: true
				}
			}
		}
	});

	if (!party) {
		throw error(404, "Party not found");
	}

	const [logoUrl, members, allPartiesWithCounts] = await Promise.all([
		// Get party logo URL if exists
		(async () => {
			let logoUrl = null;
			if (party.logo) {
				const logoFile = await db.query.files.findFirst({
					where: eq(files.id, party.logo)
				});
				if (logoFile) {
					logoUrl = await getSignedDownloadUrl(logoFile.key);
				}
			}
			return logoUrl;
		})(),
		// Get all party members
		db.query.partyMembers.findMany({
			where: eq(partyMembers.partyId, partyId),
			with: {
				user: {
					with: {
						profile: true
					}
				},
				acceptedByUser: {
					with: {
						profile: true
					}
				}
			},
			orderBy: (partyMembers, { asc }) => [asc(partyMembers.joinedAt), asc(partyMembers.id)]
		}),
		// Calculate party rank - get all parties with their member counts
		db
			.select({
				id: politicalParties.id,
				memberCount: count(partyMembers.id)
			})
			.from(politicalParties)
			.leftJoin(partyMembers, eq(politicalParties.id, partyMembers.partyId))
			.where(eq(politicalParties.stateId, party.stateId))
			.groupBy(politicalParties.id)
			.orderBy(sql`count(${partyMembers.id}) DESC`)
	]);

	// Calculate member count
	const memberCount = members.length;

	const membership = members.find((m) => m.userId === account.id);
	const canManageMembers = membership && (membership.role === "leader" || membership.role === "deputy");

	const partyRank = allPartiesWithCounts.findIndex((p) => p.id === partyId) + 1;

	// Check if this is the only party in the state
	const isOnlyPartyInState = allPartiesWithCounts.length === 1;

	// Member logos, pending applications, the user's own membership status and
	// state stats are independent of each other, so resolve them in parallel.
	const [membersWithLogos, pendingApplications, joinStatus, stateRegionCount] = await Promise.all([
		// Process member logos
		Promise.all(
			members.map(async (m) => {
				let memberLogoUrl = null;
				if (m.user.profile?.logo) {
					try {
						const logoFile = await db.query.files.findFirst({
							where: eq(files.id, m.user.profile.logo)
						});
						if (logoFile) {
							memberLogoUrl = await getSignedDownloadUrl(logoFile.key);
						}
					} catch (err) {
						console.error("Failed to get member logo:", err);
					}
				}

				return {
					id: m.id,
					userId: m.userId,
					role: m.role,
					joinedAt: m.joinedAt,
					acceptedBy: m.acceptedBy,
					acceptedByName: m.acceptedByUser?.profile?.name || null,
					user: {
						name: m.user.profile?.name || null,
						logo: memberLogoUrl
					}
				};
			})
		),
		// Get pending applications if user is leader or deputy
		(async (): Promise<any[]> => {
			if (!canManageMembers) return [];

			const applications = await db.query.partyMembershipApplications.findMany({
				where: and(eq(partyMembershipApplications.partyId, partyId), eq(partyMembershipApplications.status, "pending")),
				with: {
					user: {
						with: {
							profile: true
						}
					}
				},
				orderBy: (apps, { asc }) => [asc(apps.appliedAt)]
			});

			return Promise.all(
				applications.map(async (app) => {
					let logoUrl = null;
					if (app.user.profile?.logo) {
						try {
							const logoFile = await db.query.files.findFirst({
								where: eq(files.id, app.user.profile.logo)
							});
							if (logoFile) {
								logoUrl = await getSignedDownloadUrl(logoFile.key);
							}
						} catch (err) {
							console.error("Failed to get applicant logo:", err);
						}
					}

					return {
						id: app.id,
						userId: app.userId,
						appliedAt: app.appliedAt,
						user: {
							name: app.user.profile?.name || "Anonymous",
							logo: logoUrl
						}
					};
				})
			);
		})(),
		// Non-members: check existing membership elsewhere / pending application
		membership
			? null
			: Promise.all([
					// Check if user already has a party membership elsewhere
					db.query.partyMembers.findFirst({
						where: eq(partyMembers.userId, account.id)
					}),
					// Check if user has a pending application
					db.query.partyMembershipApplications.findFirst({
						where: and(
							eq(partyMembershipApplications.userId, account.id),
							eq(partyMembershipApplications.partyId, partyId),
							eq(partyMembershipApplications.status, "pending")
						)
					})
				]),
		// Get state statistics for disband warning
		isOnlyPartyInState
			? db
					.select({
						id: regions.id
					})
					.from(regions)
					.where(eq(regions.stateId, party.stateId))
					.then((stateRegions) => stateRegions.length)
			: 0
	]);

	// Check if current user is a member
	let isMember = false;
	let isLeader = false;
	let isDeputy = false;
	let memberSince = null;
	let canJoin = false;
	let hasApplied = false;

	if (membership) {
		isMember = true;
		isLeader = membership.role === "leader";
		isDeputy = membership.role === "deputy";
		memberSince = membership.joinedAt;
	} else if (joinStatus) {
		const [existingMembership, existingApplication] = joinStatus;
		hasApplied = !!existingApplication;
		canJoin = !existingMembership && !hasApplied;
	}

	const statePopulation = isOnlyPartyInState ? party.state.population || 0 : 0;

	return {
		party: {
			id: party.id,
			name: party.name,
			abbreviation: party.abbreviation,
			color: party.color,
			logoUrl,
			ideology: party.ideology,
			description: party.description,
			foundedAt: party.foundedAt.toISOString(),
			memberCount,
			autoAcceptMembers: party.autoAcceptMembers,
			state: {
				id: party.state.id,
				name: party.state.name
			}
		},
		members: membersWithLogos,
		pendingApplications,
		currentUserId: account.id,
		isMember,
		isLeader,
		isDeputy,
		memberSince,
		canJoin,
		hasApplied,
		partyRank,
		isOnlyPartyInState,
		stateRegionCount,
		statePopulation,
		parliamentSeats: 0
	};
};

export const actions: Actions = {
	toggleAutoAccept: async ({ params, locals }) => {
		const account = locals.account!;
		const partyId = parseInt(params.id);

		// Check if user is the leader
		const membership = await db.query.partyMembers.findFirst({
			where: and(eq(partyMembers.partyId, partyId), eq(partyMembers.userId, account.id))
		});

		if (!membership || membership.role !== "leader") {
			return fail(403, { error: "Only the party leader can change this setting" });
		}

		// Get current setting
		const party = await db.query.politicalParties.findFirst({
			where: eq(politicalParties.id, partyId)
		});

		if (!party) {
			return fail(404, { error: "Party not found" });
		}

		// Toggle the setting
		await db
			.update(politicalParties)
			.set({ autoAcceptMembers: !party.autoAcceptMembers })
			.where(eq(politicalParties.id, partyId));

		return { success: true, message: `Auto-accept ${!party.autoAcceptMembers ? "enabled" : "disabled"}` };
	},

	acceptApplication: async ({ request, params, locals }) => {
		const account = locals.account!;
		const partyId = parseInt(params.id);
		const formData = await request.formData();
		const applicationId = parseInt(formData.get("applicationId") as string);

		// Check if requester is leader or deputy
		const requesterMembership = await db.query.partyMembers.findFirst({
			where: and(eq(partyMembers.partyId, partyId), eq(partyMembers.userId, account.id))
		});

		if (!requesterMembership || (requesterMembership.role !== "leader" && requesterMembership.role !== "deputy")) {
			return fail(403, { error: "You don't have permission to accept applications" });
		}

		// Get the application
		const application = await db.query.partyMembershipApplications.findFirst({
			where: eq(partyMembershipApplications.id, applicationId)
		});

		if (!application || application.partyId !== partyId) {
			return fail(404, { error: "Application not found" });
		}

		// A player belongs to one party: claim the application, make sure the
		// applicant hasn't joined somewhere else meanwhile, and close their
		// other pending applications.
		const problem = await db
			.transaction(async (tx) => {
				const [claimed] = await tx
					.update(partyMembershipApplications)
					.set({ status: "accepted", reviewedBy: account.id, reviewedAt: new Date() })
					.where(
						and(eq(partyMembershipApplications.id, applicationId), eq(partyMembershipApplications.status, "pending"))
					)
					.returning({ id: partyMembershipApplications.id });
				if (!claimed) return "This application has already been decided.";

				const [existing] = await tx
					.select({ id: partyMembers.id })
					.from(partyMembers)
					.where(eq(partyMembers.userId, application.userId))
					.for("update");
				if (existing) throw new AlreadyMemberError();

				await tx.insert(partyMembers).values({
					userId: application.userId,
					partyId,
					role: "member",
					acceptedBy: account.id
				});
				await tx
					.update(partyMembershipApplications)
					.set({ status: "rejected", reviewedAt: new Date() })
					.where(
						and(
							eq(partyMembershipApplications.userId, application.userId),
							eq(partyMembershipApplications.status, "pending")
						)
					);
				return null;
			})
			.catch((err) => {
				if (err instanceof AlreadyMemberError) return "They have already joined another party.";
				throw err;
			});
		if (problem) return fail(409, { error: problem });

		return { success: true, message: "Application accepted" };
	},

	rejectApplication: async ({ request, params, locals }) => {
		const account = locals.account!;
		const partyId = parseInt(params.id);
		const formData = await request.formData();
		const applicationId = parseInt(formData.get("applicationId") as string);

		// Check if requester is leader or deputy
		const requesterMembership = await db.query.partyMembers.findFirst({
			where: and(eq(partyMembers.partyId, partyId), eq(partyMembers.userId, account.id))
		});

		if (!requesterMembership || (requesterMembership.role !== "leader" && requesterMembership.role !== "deputy")) {
			return fail(403, { error: "You don't have permission to reject applications" });
		}

		// Get the application
		const application = await db.query.partyMembershipApplications.findFirst({
			where: eq(partyMembershipApplications.id, applicationId)
		});

		if (!application || application.partyId !== partyId) {
			return fail(404, { error: "Application not found" });
		}

		// Update application status
		await db
			.update(partyMembershipApplications)
			.set({
				status: "rejected",
				reviewedBy: account.id,
				reviewedAt: new Date()
			})
			.where(eq(partyMembershipApplications.id, applicationId));

		return { success: true, message: "Application rejected" };
	},

	kick: async ({ request, params, locals }) => {
		const account = locals.account!;
		const partyId = parseInt(params.id);
		const formData = await request.formData();
		const targetUserId = formData.get("userId") as string;

		if (!targetUserId) {
			return fail(400, { error: "Missing user ID" });
		}

		// Check if requester is leader or deputy
		const requesterMembership = await db.query.partyMembers.findFirst({
			where: and(eq(partyMembers.partyId, partyId), eq(partyMembers.userId, account.id))
		});

		if (!requesterMembership || (requesterMembership.role !== "leader" && requesterMembership.role !== "deputy")) {
			return fail(403, { error: "You don't have permission to kick members" });
		}

		// Get target member
		const targetMembership = await db.query.partyMembers.findFirst({
			where: and(eq(partyMembers.partyId, partyId), eq(partyMembers.userId, targetUserId))
		});

		if (!targetMembership) {
			return fail(404, { error: "Member not found" });
		}

		// Leader cannot kick themselves
		if (targetMembership.role === "leader") {
			return fail(403, { error: "Cannot kick the party leader" });
		}

		// Deputy can only kick regular members
		if (requesterMembership.role === "deputy" && targetMembership.role !== "member") {
			return fail(403, { error: "Deputies can only kick regular members" });
		}

		// Delete the membership
		await db.delete(partyMembers).where(eq(partyMembers.id, targetMembership.id));

		return { success: true, message: "Member kicked successfully" };
	},

	promote: async ({ request, params, locals }) => {
		const account = locals.account!;
		const partyId = parseInt(params.id);
		const formData = await request.formData();
		const targetUserId = formData.get("userId") as string;

		if (!targetUserId) {
			return fail(400, { error: "Missing user ID" });
		}

		// Check if requester is leader
		const requesterMembership = await db.query.partyMembers.findFirst({
			where: and(eq(partyMembers.partyId, partyId), eq(partyMembers.userId, account.id))
		});

		if (!requesterMembership || requesterMembership.role !== "leader") {
			return fail(403, { error: "Only the party leader can promote members" });
		}

		// Get target member
		const targetMembership = await db.query.partyMembers.findFirst({
			where: and(eq(partyMembers.partyId, partyId), eq(partyMembers.userId, targetUserId))
		});

		if (!targetMembership) {
			return fail(404, { error: "Member not found" });
		}

		if (targetMembership.role !== "member") {
			return fail(400, { error: "Can only promote regular members" });
		}

		// Check if there's already a deputy
		const existingDeputy = await db.query.partyMembers.findFirst({
			where: and(eq(partyMembers.partyId, partyId), eq(partyMembers.role, "deputy"))
		});

		if (existingDeputy) {
			return fail(400, { error: "There is already a deputy leader. Demote them first." });
		}

		// Promote to deputy
		await db.update(partyMembers).set({ role: "deputy" }).where(eq(partyMembers.id, targetMembership.id));

		return { success: true, message: "Member promoted to deputy leader" };
	},

	demote: async ({ request, params, locals }) => {
		const account = locals.account!;
		const partyId = parseInt(params.id);
		const formData = await request.formData();
		const targetUserId = formData.get("userId") as string;

		if (!targetUserId) {
			return fail(400, { error: "Missing user ID" });
		}

		// Check if requester is leader
		const requesterMembership = await db.query.partyMembers.findFirst({
			where: and(eq(partyMembers.partyId, partyId), eq(partyMembers.userId, account.id))
		});

		if (!requesterMembership || requesterMembership.role !== "leader") {
			return fail(403, { error: "Only the party leader can demote members" });
		}

		// Get target member
		const targetMembership = await db.query.partyMembers.findFirst({
			where: and(eq(partyMembers.partyId, partyId), eq(partyMembers.userId, targetUserId))
		});

		if (!targetMembership) {
			return fail(404, { error: "Member not found" });
		}

		if (targetMembership.role !== "deputy") {
			return fail(400, { error: "Can only demote deputy leaders" });
		}

		// Demote to regular member
		await db.update(partyMembers).set({ role: "member" }).where(eq(partyMembers.id, targetMembership.id));

		return { success: true, message: "Deputy leader demoted to member" };
	},

	disband: async ({ params, locals, request }) => {
		const account = locals.account!;
		const partyId = parseInt(params.id);
		const confirmName = String((await request.formData()).get("confirmName") ?? "").trim();

		try {
			// Get party details with state info
			const party = await db.query.politicalParties.findFirst({
				where: eq(politicalParties.id, partyId),
				with: {
					members: true,
					state: true
				}
			});

			if (!party) {
				return fail(404, { error: "Party not found" });
			}

			// Check if user is the leader
			const membership = party.members.find((m) => m.userId === account.id);
			if (!membership || membership.role !== "leader") {
				return fail(403, { error: "Only the party leader can disband the party" });
			}

			// Disbanding can abolish a whole state, so the leader must have typed
			// the party name; the UI checks this too, but the server decides.
			if (confirmName !== party.name) {
				return fail(400, { error: "Type the party name exactly to confirm." });
			}

			// Check if leader is the only member
			if (party.members.length > 1) {
				return fail(400, { error: "Cannot disband party with other members. All members must leave first." });
			}

			// Check if this is the only party in the state
			const partiesInState = await db
				.select({ id: politicalParties.id })
				.from(politicalParties)
				.where(eq(politicalParties.stateId, party.stateId));

			const isOnlyParty = partiesInState.length === 1;

			if (isOnlyParty) {
				// Abolish the state - make all regions independent
				await db.update(regions).set({ stateId: null }).where(eq(regions.stateId, party.stateId));

				// Delete the state (this will cascade delete related data)
				await db.delete(states).where(eq(states.id, party.stateId));
			}

			// Delete party (cascade will handle party members)
			await db.delete(politicalParties).where(eq(politicalParties.id, partyId));
		} catch (err) {
			console.error("Disband party error:", err);
			return fail(500, { error: "Failed to disband party" });
		}

		// Outside the try: SvelteKit's redirect is thrown, and the catch above
		// would turn it into "Failed to disband party".
		redirect(303, "/party");
	}
};
