// src/routes/(authenticated)/(dock)/chat/global/+page.server.ts
import { liveTopic } from "#lib/config/game/live.config.js";
import { db } from "#lib/server/db.js";
import { publish } from "#lib/server/live/index.js";
import { chatMessages, userProfiles, politicalParties, partyMembers, botProfiles } from "#lib/server/schema.js";
import { eq, and, desc, inArray, notInArray } from "drizzle-orm";
import { fail } from "@sveltejs/kit";
import { getLogoUrl } from "#lib/server/backblaze.js";
import {
	blockUser,
	blockedIdsOf,
	canModerate,
	checkCanSend,
	deleteMessage,
	readContent,
	reportMessage,
	withReactions
} from "../chat.server";
import type { Actions, PageServerLoad } from "./$types";

const PAGE_SIZE = 100;

export const load: PageServerLoad = async ({ locals, depends }) => {
	depends("app:chat");
	const account = locals.account!;

	// Messages from people this user blocked are hidden, as the block sheet promises.
	const blockedIds = await blockedIdsOf(account.id);

	const messages = await db
		.select({
			id: chatMessages.id,
			content: chatMessages.content,
			sentAt: chatMessages.sentAt,
			senderId: chatMessages.senderId,
			senderName: userProfiles.name,
			senderLogo: userProfiles.logo,
			senderLastSeenAt: userProfiles.lastSeenAt,
			/** Set only for bot residents: their persona id. */
			senderPersona: botProfiles.persona
		})
		.from(chatMessages)
		.leftJoin(userProfiles, eq(chatMessages.senderId, userProfiles.accountId))
		.leftJoin(botProfiles, eq(chatMessages.senderId, botProfiles.accountId))
		.where(
			and(
				eq(chatMessages.messageType, "global"),
				eq(chatMessages.isDeleted, false),
				blockedIds.length > 0 ? notInArray(chatMessages.senderId, blockedIds) : undefined
			)
		)
		.orderBy(desc(chatMessages.sentAt))
		.limit(PAGE_SIZE);

	// Current party (abbreviation + color) for each sender, for the party tag next to their name.
	const senderIds = Array.from(new Set(messages.map((m) => m.senderId)));
	const partyBySenderId = new Map<string, { abbreviation: string | null; color: string }>();

	// Sender parties, logos and the current player's handle are independent, so fetch them in parallel
	const [, senderLogoUrls, selfProfile] = await Promise.all([
		(async () => {
			if (senderIds.length === 0) return;
			const membershipRows = await db
				.select({
					userId: partyMembers.userId,
					abbreviation: politicalParties.abbreviation,
					color: politicalParties.color
				})
				.from(partyMembers)
				.innerJoin(politicalParties, eq(partyMembers.partyId, politicalParties.id))
				.where(inArray(partyMembers.userId, senderIds));

			for (const row of membershipRows) {
				partyBySenderId.set(row.userId, { abbreviation: row.abbreviation, color: row.color });
			}
		})(),
		Promise.all(messages.map((msg) => getLogoUrl(msg.senderLogo))),
		db.query.userProfiles.findFirst({ where: eq(userProfiles.accountId, account.id) })
	]);

	const processedMessages = messages.map((msg, i) => ({
		id: msg.id,
		content: msg.content,
		sentAt: msg.sentAt.toISOString(),
		senderId: msg.senderId,
		senderName: msg.senderName || "Anonymous",
		senderLogo: senderLogoUrls[i],
		senderPartyAbbreviation: partyBySenderId.get(msg.senderId)?.abbreviation ?? null,
		senderPartyColor: partyBySenderId.get(msg.senderId)?.color ?? null,
		senderPersona: msg.senderPersona,
		isFromCurrentUser: msg.senderId === account.id
	}));

	// Everyone who spoke in the loaded window, newest first (messages are still
	// newest first here). lastSeenAt is the profile's last-seen time - the only
	// presence signal the app stores.
	const voices = new Map<
		string,
		{
			id: string;
			name: string;
			logo: string | null;
			partyAbbreviation: string | null;
			partyColor: string | null;
			lastSeenAt: string | null;
			isSelf: boolean;
		}
	>();
	messages.forEach((msg, i) => {
		if (voices.has(msg.senderId)) return;
		voices.set(msg.senderId, {
			id: msg.senderId,
			name: msg.senderName || "Anonymous",
			logo: senderLogoUrls[i],
			partyAbbreviation: partyBySenderId.get(msg.senderId)?.abbreviation ?? null,
			partyColor: partyBySenderId.get(msg.senderId)?.color ?? null,
			lastSeenAt: msg.senderLastSeenAt?.toISOString() ?? null,
			isSelf: msg.senderId === account.id
		});
	});
	const participants = [...voices.values()];

	return {
		messages: await withReactions(processedMessages.reverse(), account.id),
		participants: participants.slice(0, 16),
		participantCount: participants.length,
		selfName: selfProfile?.name ?? null,
		currentUserId: account.id,
		canModerate: canModerate(account)
	};
};

export const actions: Actions = {
	send: async ({ request, locals }) => {
		const account = locals.account;
		if (!account) return fail(401, { error: "Not authenticated" });

		const { content, error } = readContent(await request.formData());
		if (error) return error;

		const blocked = await checkCanSend(account, "global");
		if (blocked) return blocked;

		const [inserted] = await db
			.insert(chatMessages)
			.values({ senderId: account.id, messageType: "global", content })
			.returning({ id: chatMessages.id });

		await publish(db, { topic: liveTopic.globalChat, kind: "chat.message", actorId: account.id });

		return { success: true, id: inserted.id };
	},

	deleteMessage: async ({ request, locals }) => {
		const account = locals.account;
		if (!account) return fail(401, { error: "Not authenticated" });

		const { error } = await deleteMessage(account, await request.formData(), { type: "global" });
		if (error) return error;

		await publish(db, { topic: liveTopic.globalChat, kind: "chat.deleted", actorId: account.id });
		return { success: true };
	},

	reportMessage: async ({ request, locals }) => {
		const account = locals.account;
		if (!account) return fail(401, { error: "Not authenticated" });
		return reportMessage(account, await request.formData(), { type: "global" });
	},

	blockUser: async ({ request, locals }) => {
		const account = locals.account;
		if (!account) return fail(401, { error: "Not authenticated" });
		const formData = await request.formData();
		return blockUser(account, (formData.get("blockedUserId") as string) || null);
	}
};
