// src/routes/(authenticated)/(dock)/chat/+page.server.ts
// Conversation list. unreadCount stays 0: there is no read-receipt table, the
// page marks unread conversations from the last-seen times kept in the browser.
import { db } from "#lib/server/db.js";
import {
	botProfiles,
	chatMessages,
	partyMembers,
	politicalParties,
	userProfiles,
	userBlocks
} from "#lib/server/schema.js";
import { eq, and, desc, or, notInArray, inArray, sql } from "drizzle-orm";
import { redirect } from "@sveltejs/kit";
import { getLogoUrl } from "#lib/server/backblaze.js";
import type { PageServerLoad } from "./$types";

// Current party (abbreviation + color) for a user, for the party tag shown next to their name.
async function getPartyTag(userId: string) {
	const membership = await db.query.partyMembers.findFirst({
		where: eq(partyMembers.userId, userId)
	});
	if (!membership) return { abbreviation: null as string | null, color: null as string | null };

	const party = await db.query.politicalParties.findFirst({
		where: eq(politicalParties.id, membership.partyId)
	});
	return { abbreviation: party?.abbreviation ?? null, color: party?.color ?? null };
}

export const load: PageServerLoad = async ({ locals, depends, url }) => {
	// The party page links to /chat?type=party.
	if (url.searchParams.get("type") === "party") redirect(303, "/chat/party");

	depends("app:chat");
	const account = locals.account!;
	const blockedIds = (await db.query.userBlocks.findMany({ where: eq(userBlocks.userId, account.id) })).map(
		(b) => b.blockedUserId
	);
	const notBlocked = blockedIds.length > 0 ? notInArray(chatMessages.senderId, blockedIds) : undefined;

	// Global, party and direct chat overviews are independent, so build them in parallel
	const [globalChat, partyChat, directChats] = await Promise.all([
		// Global chat: last message → sender profile + party
		(async () => {
			const globalChat = {
				lastMessage: null as {
					content: string;
					senderName: string;
					senderPartyAbbreviation: string | null;
					senderPartyColor: string | null;
					/** Set when the sender is a bot resident. */
					senderPersona: string | null;
					sentAt: string;
					isFromCurrentUser: boolean;
				} | null,
				unreadCount: 0
			};

			// Get last message in global chat
			const globalLastMessage = await db
				.select({
					id: chatMessages.id,
					content: chatMessages.content,
					sentAt: chatMessages.sentAt,
					senderId: chatMessages.senderId,
					senderPersona: botProfiles.persona
				})
				.from(chatMessages)
				.leftJoin(botProfiles, eq(chatMessages.senderId, botProfiles.accountId))
				.where(and(eq(chatMessages.messageType, "global"), eq(chatMessages.isDeleted, false), notBlocked))
				.orderBy(desc(chatMessages.sentAt))
				.limit(1);

			if (globalLastMessage.length > 0) {
				const msg = globalLastMessage[0];
				const [senderProfile, senderParty] = await Promise.all([
					db.query.userProfiles.findFirst({
						where: eq(userProfiles.accountId, msg.senderId)
					}),
					getPartyTag(msg.senderId)
				]);

				globalChat.lastMessage = {
					content: msg.content,
					senderName: senderProfile?.name || "Anonymous",
					senderPartyAbbreviation: senderParty.abbreviation,
					senderPartyColor: senderParty.color,
					senderPersona: msg.senderPersona,
					sentAt: msg.sentAt.toISOString(),
					isFromCurrentUser: msg.senderId === account.id
				};
			}

			return globalChat;
		})(),

		// Party chat: membership → party → last message + logo
		(async () => {
			const partyMembership = await db.query.partyMembers.findFirst({
				where: eq(partyMembers.userId, account.id)
			});
			if (!partyMembership) return null;

			const party = await db.query.politicalParties.findFirst({
				where: eq(politicalParties.id, partyMembership.partyId)
			});
			if (!party) return null;

			const [logoUrl, lastMessageData] = await Promise.all([
				getLogoUrl(party.logo),
				(async () => {
					const lastMessage = await db
						.select({
							id: chatMessages.id,
							content: chatMessages.content,
							sentAt: chatMessages.sentAt,
							senderId: chatMessages.senderId
						})
						.from(chatMessages)
						.where(
							and(
								eq(chatMessages.messageType, "party"),
								eq(chatMessages.partyId, partyMembership.partyId),
								eq(chatMessages.isDeleted, false),
								notBlocked
							)
						)
						.orderBy(desc(chatMessages.sentAt))
						.limit(1);

					if (lastMessage.length === 0) return null;
					const msg = lastMessage[0];
					const senderProfile = await db.query.userProfiles.findFirst({
						where: eq(userProfiles.accountId, msg.senderId)
					});

					return {
						content: msg.content,
						senderName: senderProfile?.name || "Anonymous",
						sentAt: msg.sentAt.toISOString(),
						isFromCurrentUser: msg.senderId === account.id
					};
				})()
			]);

			return {
				partyId: partyMembership.partyId,
				name: party.name,
				logo: logoUrl,
				lastMessage: lastMessageData,
				unreadCount: 0
			};
		})(),

		// Direct chats: the latest message per partner (newest 50 conversations),
		// then profiles and party tags for all partners in two batched queries.
		(async () => {
			const partner = sql<string>`case when ${chatMessages.senderId} = ${account.id} then ${chatMessages.recipientId} else ${chatMessages.senderId} end`;
			// Partner computed once in a subquery, so DISTINCT ON and ORDER BY name the same column.
			const dm = db
				.select({
					otherUserId: partner.as("other_user_id"),
					content: chatMessages.content,
					sentAt: chatMessages.sentAt,
					senderId: chatMessages.senderId
				})
				.from(chatMessages)
				.where(
					and(
						eq(chatMessages.messageType, "direct"),
						eq(chatMessages.isDeleted, false),
						or(eq(chatMessages.senderId, account.id), eq(chatMessages.recipientId, account.id))
					)
				)
				.as("dm");
			const [userBlocksList, latest] = await Promise.all([
				db.query.userBlocks.findMany({
					where: or(eq(userBlocks.userId, account.id), eq(userBlocks.blockedUserId, account.id))
				}),
				db
					.selectDistinctOn([dm.otherUserId], {
						otherUserId: dm.otherUserId,
						content: dm.content,
						sentAt: dm.sentAt,
						senderId: dm.senderId
					})
					.from(dm)
					.orderBy(dm.otherUserId, desc(dm.sentAt))
			]);

			const conversations = latest
				.filter((c) => !!c.otherUserId)
				.sort((a, b) => b.sentAt.getTime() - a.sentAt.getTime())
				.slice(0, 50);
			if (conversations.length === 0) return [];

			const blockedUserIds = new Set(
				userBlocksList.map((block) => (block.userId === account.id ? block.blockedUserId : block.userId))
			);
			const partnerIds = conversations.map((c) => c.otherUserId);
			const [profiles, parties] = await Promise.all([
				db
					.select({ accountId: userProfiles.accountId, name: userProfiles.name, logo: userProfiles.logo })
					.from(userProfiles)
					.where(inArray(userProfiles.accountId, partnerIds)),
				db
					.select({
						userId: partyMembers.userId,
						abbreviation: politicalParties.abbreviation,
						color: politicalParties.color
					})
					.from(partyMembers)
					.innerJoin(politicalParties, eq(politicalParties.id, partyMembers.partyId))
					.where(inArray(partyMembers.userId, partnerIds))
			]);
			const profileById = new Map(profiles.map((p) => [p.accountId, p]));
			const partyById = new Map(parties.map((p) => [p.userId, p]));

			return Promise.all(
				conversations.map(async (conv) => {
					const profile = profileById.get(conv.otherUserId);
					const party = partyById.get(conv.otherUserId);
					return {
						otherUserId: conv.otherUserId,
						otherUserName: profile?.name || "Anonymous",
						otherUserPartyAbbreviation: party?.abbreviation ?? null,
						otherUserPartyColor: party?.color ?? null,
						otherUserLogo: await getLogoUrl(profile?.logo),
						lastMessage: {
							content: conv.content,
							sentAt: conv.sentAt.toISOString(),
							isFromCurrentUser: conv.senderId === account.id
						},
						unreadCount: 0,
						isBlocked: blockedUserIds.has(conv.otherUserId)
					};
				})
			);
		})()
	]);

	return {
		globalChat,
		partyChat,
		directChats
	};
};
