import { db } from "#lib/server/db.js";
import { broadcasts, partyMembers, presidents, blocLeaders, residences, regions, states } from "#lib/server/schema.js";
import { eq, and, or, desc, notInArray } from "drizzle-orm";
import { fail } from "@sveltejs/kit";
import {
	buildInboxCounts,
	groupInboxByDay,
	inboxTarget,
	loadInboxMessages,
	markAllInboxRead,
	markInboxRead,
	parseInboxFilter,
	parseUnreadOnly
} from "#lib/server/services/messaging/inbox-center.js";
import type { Actions, PageServerLoad } from "./$types";

/**
 * Orders from the player's chain of command: system, home state, party and bloc broadcasts.
 * Broadcasts already shown on the telegraph wire are left out so each one renders once.
 */
async function ordersFor(userId: string, onWire: number[] = []) {
	const [[home], membership] = await Promise.all([
		db
			.select({ stateId: regions.stateId, blocId: states.blocId })
			.from(residences)
			.innerJoin(regions, eq(regions.id, residences.regionId))
			.leftJoin(states, eq(states.id, regions.stateId))
			.where(eq(residences.userId, userId))
			.limit(1),
		db.query.partyMembers.findFirst({ where: eq(partyMembers.userId, userId), columns: { partyId: true } })
	]);

	const conditions = [eq(broadcasts.broadcastType, "system")];
	if (home?.stateId) conditions.push(and(eq(broadcasts.broadcastType, "state"), eq(broadcasts.stateId, home.stateId))!);
	if (membership)
		conditions.push(and(eq(broadcasts.broadcastType, "party"), eq(broadcasts.partyId, membership.partyId))!);
	if (home?.blocId) conditions.push(and(eq(broadcasts.broadcastType, "bloc"), eq(broadcasts.blocId, home.blocId))!);

	const scope = or(...conditions);
	const rows = await db.query.broadcasts.findMany({
		where: onWire.length ? and(scope, notInArray(broadcasts.id, onWire)) : scope,
		orderBy: [desc(broadcasts.createdAt)],
		limit: 30,
		with: {
			issuer: { columns: { id: true }, with: { profile: { columns: { name: true } } } },
			state: { columns: { name: true } },
			party: { columns: { name: true } },
			bloc: { columns: { name: true } }
		}
	});
	return rows.map((b) => ({
		id: b.id,
		broadcastType: b.broadcastType,
		title: b.title,
		content: b.content,
		isActive: b.isActive,
		createdAt: b.createdAt,
		issuerName: b.issuer?.profile?.name ?? null,
		scopeName: b.state?.name ?? b.party?.name ?? b.bloc?.name ?? null
	}));
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const account = locals.account;
	const filter = parseInboxFilter(url.searchParams.get("filter"));
	const unreadOnly = parseUnreadOnly(url.searchParams.get("unread"));
	if (!account) {
		return {
			filter,
			unreadOnly,
			messages: [],
			groups: [],
			counts: buildInboxCounts([]),
			truncated: false,
			orders: Promise.resolve([] as Awaited<ReturnType<typeof ordersFor>>),
			canBroadcastState: false,
			canBroadcastParty: false,
			canBroadcastBloc: false
		};
	}

	const inboxPromise = loadInboxMessages(db, account.id, filter, unreadOnly);

	// State (presidency → broadcast), party (leadership → broadcast) and bloc
	// (leadership → broadcast) chains are independent
	const [
		[presidency, activeStateBroadcast],
		[partyLeadership, activePartyBroadcast],
		[blocLeadership, activeBlocBroadcast]
	] = await Promise.all([
		(async () => {
			const presidency = await db.query.presidents.findFirst({
				where: eq(presidents.userId, account.id)
			});
			if (!presidency) return [presidency, null] as const;
			const broadcast = await db.query.broadcasts.findFirst({
				where: and(
					eq(broadcasts.broadcastType, "state"),
					eq(broadcasts.stateId, presidency.stateId),
					eq(broadcasts.isActive, true)
				),
				orderBy: [desc(broadcasts.createdAt)],
				with: { issuer: { with: { profile: true } } }
			});
			return [presidency, broadcast] as const;
		})(),
		(async () => {
			const partyLeadership = await db.query.partyMembers.findFirst({
				where: and(eq(partyMembers.userId, account.id), eq(partyMembers.role, "leader"))
			});
			if (!partyLeadership) return [partyLeadership, null] as const;
			const broadcast = await db.query.broadcasts.findFirst({
				where: and(
					eq(broadcasts.broadcastType, "party"),
					eq(broadcasts.partyId, partyLeadership.partyId),
					eq(broadcasts.isActive, true)
				),
				orderBy: [desc(broadcasts.createdAt)],
				with: { issuer: { with: { profile: true } } }
			});
			return [partyLeadership, broadcast] as const;
		})(),
		(async () => {
			const blocLeadership = await db.query.blocLeaders.findFirst({
				where: eq(blocLeaders.userId, account.id)
			});
			if (!blocLeadership) return [blocLeadership, null] as const;
			const broadcast = await db.query.broadcasts.findFirst({
				where: and(
					eq(broadcasts.broadcastType, "bloc"),
					eq(broadcasts.blocId, blocLeadership.blocId),
					eq(broadcasts.isActive, true)
				),
				orderBy: [desc(broadcasts.createdAt)],
				with: { issuer: { with: { profile: true } } }
			});
			return [blocLeadership, broadcast] as const;
		})()
	]);

	const inbox = await inboxPromise;
	// Deep links only exist where the message carries a page reference.
	const messages = inbox.messages.map((message) => ({ ...message, href: inboxTarget(message) }));
	// Broadcasts rendered as telegrams on the wire; the orders log is the archive for the rest.
	const onWire = [activeStateBroadcast?.id, activePartyBroadcast?.id, activeBlocBroadcast?.id].filter(
		(id): id is number => id != null
	);

	return {
		filter,
		unreadOnly,
		messages,
		// Day buckets are computed here (UTC) so server and client render the same labels.
		groups: groupInboxByDay(messages, new Date()),
		counts: inbox.counts,
		truncated: inbox.truncated,
		// Streamed: the orders log sits below the fold.
		orders: ordersFor(account.id, onWire),
		canBroadcastState: !!presidency,
		canBroadcastParty: !!partyLeadership,
		canBroadcastBloc: !!blocLeadership,
		stateId: presidency?.stateId,
		partyId: partyLeadership?.partyId,
		blocId: blocLeadership?.blocId,
		activeStateBroadcast,
		activePartyBroadcast,
		activeBlocBroadcast
	};
};

export const actions: Actions = {
	// Opening a message clears it from the unread badge.
	markRead: async ({ request, locals }) => {
		const account = locals.account;
		if (!account) return fail(401, { error: "Not authenticated" });
		const formData = await request.formData();
		const ids = formData
			.getAll("id")
			.map(Number)
			.filter((id) => Number.isSafeInteger(id) && id > 0);
		if (ids.length === 0) return fail(400, { error: "No message selected" });
		const marked = await markInboxRead(db, account.id, ids);
		return { success: true, marked };
	},

	// "Mark all read": every unread message of the caller, nobody else's.
	markAllRead: async ({ locals }) => {
		const account = locals.account;
		if (!account) return fail(401, { error: "Not authenticated" });
		const marked = await markAllInboxRead(db, account.id);
		return { success: true, marked };
	},

	broadcastState: async ({ request, locals }) => {
		const account = locals.account;
		if (!account) {
			return fail(401, { error: "Not authenticated" });
		}

		const presidency = await db.query.presidents.findFirst({
			where: eq(presidents.userId, account.id)
		});

		if (!presidency) {
			return fail(403, { error: "Only presidents can send state broadcasts" });
		}

		const formData = await request.formData();
		const subject = formData.get("subject") as string;
		const content = formData.get("content") as string;

		if (!subject || !content) {
			return fail(400, { error: "Subject and content are required" });
		}
		if (subject.length > 200) {
			return fail(400, { error: "Subject too long (max 200 characters)" });
		}
		if (content.length > 2000) {
			return fail(400, { error: "Content too long (max 2000 characters)" });
		}

		try {
			// Deactivate existing active state broadcast for this state
			await db
				.update(broadcasts)
				.set({ isActive: false })
				.where(
					and(
						eq(broadcasts.broadcastType, "state"),
						eq(broadcasts.stateId, presidency.stateId),
						eq(broadcasts.isActive, true)
					)
				);

			await db.insert(broadcasts).values({
				broadcastType: "state",
				title: subject,
				content,
				issuedBy: account.id,
				stateId: presidency.stateId,
				isActive: true
			});

			return { success: true };
		} catch (err) {
			console.error("Error sending state broadcast:", err);
			return fail(500, { error: "Failed to send broadcast" });
		}
	},

	broadcastParty: async ({ request, locals }) => {
		const account = locals.account;
		if (!account) {
			return fail(401, { error: "Not authenticated" });
		}

		const membership = await db.query.partyMembers.findFirst({
			where: and(eq(partyMembers.userId, account.id), eq(partyMembers.role, "leader"))
		});

		if (!membership) {
			return fail(403, { error: "Only party leaders can send party broadcasts" });
		}

		const formData = await request.formData();
		const subject = formData.get("subject") as string;
		const content = formData.get("content") as string;

		if (!subject || !content) {
			return fail(400, { error: "Subject and content are required" });
		}
		if (subject.length > 200) {
			return fail(400, { error: "Subject too long (max 200 characters)" });
		}
		if (content.length > 2000) {
			return fail(400, { error: "Content too long (max 2000 characters)" });
		}

		try {
			// Deactivate existing active party broadcast for this party
			await db
				.update(broadcasts)
				.set({ isActive: false })
				.where(
					and(
						eq(broadcasts.broadcastType, "party"),
						eq(broadcasts.partyId, membership.partyId),
						eq(broadcasts.isActive, true)
					)
				);

			await db.insert(broadcasts).values({
				broadcastType: "party",
				title: subject,
				content,
				issuedBy: account.id,
				partyId: membership.partyId,
				isActive: true
			});

			return { success: true };
		} catch (err) {
			console.error("Error sending party broadcast:", err);
			return fail(500, { error: "Failed to send broadcast" });
		}
	},

	broadcastBloc: async ({ request, locals }) => {
		const account = locals.account;
		if (!account) {
			return fail(401, { error: "Not authenticated" });
		}

		const blocLeadership = await db.query.blocLeaders.findFirst({
			where: eq(blocLeaders.userId, account.id)
		});

		if (!blocLeadership) {
			return fail(403, { error: "Only bloc leaders can send bloc broadcasts" });
		}

		const formData = await request.formData();
		const subject = formData.get("subject") as string;
		const content = formData.get("content") as string;

		if (!subject || !content) {
			return fail(400, { error: "Subject and content are required" });
		}
		if (subject.length > 200) {
			return fail(400, { error: "Subject too long (max 200 characters)" });
		}
		if (content.length > 2000) {
			return fail(400, { error: "Content too long (max 2000 characters)" });
		}

		try {
			// Deactivate existing active bloc broadcast for this bloc
			await db
				.update(broadcasts)
				.set({ isActive: false })
				.where(
					and(
						eq(broadcasts.broadcastType, "bloc"),
						eq(broadcasts.blocId, blocLeadership.blocId),
						eq(broadcasts.isActive, true)
					)
				);

			await db.insert(broadcasts).values({
				broadcastType: "bloc",
				title: subject,
				content,
				issuedBy: account.id,
				blocId: blocLeadership.blocId,
				isActive: true
			});

			return { success: true };
		} catch (err) {
			console.error("Error sending bloc broadcast:", err);
			return fail(500, { error: "Failed to send broadcast" });
		}
	},

	revokeStateBroadcast: async ({ request, locals }) => {
		const account = locals.account;
		if (!account) return fail(401, { error: "Not authenticated" });

		const presidency = await db.query.presidents.findFirst({
			where: eq(presidents.userId, account.id)
		});
		if (!presidency) return fail(403, { error: "Only presidents can revoke state broadcasts" });

		const formData = await request.formData();
		const broadcastId = Number(formData.get("broadcastId"));
		if (!broadcastId) return fail(400, { error: "Broadcast ID required" });

		// Only broadcasts of the caller's own state/party/bloc.
		const revoked = await db
			.update(broadcasts)
			.set({ isActive: false })
			.where(and(eq(broadcasts.id, broadcastId), eq(broadcasts.stateId, presidency.stateId)))
			.returning({ id: broadcasts.id });
		if (revoked.length === 0) return fail(404, { error: "Broadcast not found" });
		return { success: true, message: "Broadcast revoked." };
	},

	revokePartyBroadcast: async ({ request, locals }) => {
		const account = locals.account;
		if (!account) return fail(401, { error: "Not authenticated" });

		const membership = await db.query.partyMembers.findFirst({
			where: and(eq(partyMembers.userId, account.id), eq(partyMembers.role, "leader"))
		});
		if (!membership) return fail(403, { error: "Only party leaders can revoke party broadcasts" });

		const formData = await request.formData();
		const broadcastId = Number(formData.get("broadcastId"));
		if (!broadcastId) return fail(400, { error: "Broadcast ID required" });

		// Only broadcasts of the caller's own state/party/bloc.
		const revoked = await db
			.update(broadcasts)
			.set({ isActive: false })
			.where(and(eq(broadcasts.id, broadcastId), eq(broadcasts.partyId, membership.partyId)))
			.returning({ id: broadcasts.id });
		if (revoked.length === 0) return fail(404, { error: "Broadcast not found" });
		return { success: true, message: "Broadcast revoked." };
	},

	revokeBlocBroadcast: async ({ request, locals }) => {
		const account = locals.account;
		if (!account) return fail(401, { error: "Not authenticated" });

		const blocLeadership = await db.query.blocLeaders.findFirst({
			where: eq(blocLeaders.userId, account.id)
		});
		if (!blocLeadership) return fail(403, { error: "Only bloc leaders can revoke bloc broadcasts" });

		const formData = await request.formData();
		const broadcastId = Number(formData.get("broadcastId"));
		if (!broadcastId) return fail(400, { error: "Broadcast ID required" });

		// Only broadcasts of the caller's own state/party/bloc.
		const revoked = await db
			.update(broadcasts)
			.set({ isActive: false })
			.where(and(eq(broadcasts.id, broadcastId), eq(broadcasts.blocId, blocLeadership.blocId)))
			.returning({ id: broadcasts.id });
		if (revoked.length === 0) return fail(404, { error: "Broadcast not found" });
		return { success: true, message: "Broadcast revoked." };
	}
};
