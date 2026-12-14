// src/routes/moderators/actions/[id]/+page.server.ts
import { db } from "#lib/server/db.js";
import {
	accounts,
	chatMessages,
	userWarnings,
	chatRestrictions,
	generalReports,
	contentFlags,
	politicalParties
} from "#lib/server/schema.js";
import { eq, and, desc } from "drizzle-orm";
import { error } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";
import { getLogoUrl } from "#lib/server/backblaze.js";

type AccountWithProfile = {
	id: string;
	role: string;
	// profile.logo and party.logo are file ids (integers), see schema.ts.
	profile: { name: string | null; logo: number | null } | null;
};

type PartyRow = {
	id: number;
	name: string;
	logo: number | null;
};

type ActionActor = {
	kind: "account" | "party";
	id: string;
	name: string;
	role: string;
	logoUrl: string | null;
};

const REPORT_TARGET_TYPES = ["message", "account", "party", "comment", "article"] as const;
type ReportTargetType = (typeof REPORT_TARGET_TYPES)[number];

function isReportTargetType(value: string): value is ReportTargetType {
	return (REPORT_TARGET_TYPES as readonly string[]).includes(value);
}

export const load: PageServerLoad = async ({ params, url, locals }) => {
	const actionId = parseInt(params.id);

	if (isNaN(actionId)) {
		throw error(400, "Invalid action ID");
	}

	// Look the id up in every action table in parallel, then pick the first match in priority order.
	const [deletedMessage, warning, restriction, report, flag] = await Promise.all([
		db.query.chatMessages.findFirst({
			where: and(eq(chatMessages.id, actionId), eq(chatMessages.isDeleted, true)),
			with: {
				sender: { with: { profile: true } },
				deletedByUser: { with: { profile: true } }
			}
		}),
		db.query.userWarnings.findFirst({
			where: eq(userWarnings.id, actionId),
			with: {
				user: { with: { profile: true } },
				issuer: { with: { profile: true } }
			}
		}),
		db.query.chatRestrictions.findFirst({
			where: eq(chatRestrictions.id, actionId),
			with: {
				user: { with: { profile: true } },
				restrictor: { with: { profile: true } }
			}
		}),
		db.query.generalReports.findFirst({
			where: eq(generalReports.id, actionId),
			with: {
				reporter: { with: { profile: true } },
				reviewer: { with: { profile: true } }
			}
		}),
		db.query.contentFlags.findFirst({
			where: eq(contentFlags.id, actionId),
			with: {
				flagger: { with: { profile: true } }
			}
		})
	]);

	// Ids are per table, so links carry ?type=; without it (old links) fall
	// back to the first table that has the id.
	const wanted = url.searchParams.get("type");
	const candidates = [
		["message_delete", deletedMessage?.deletedBy ? deletedMessage : null],
		["warning", warning],
		["restriction", restriction],
		["report_action", report?.reviewedBy ? report : null],
		["content_flag", flag]
	] as const;
	const match = candidates.find(([type, row]) => row && (!wanted || wanted === type));

	if (!match) {
		throw error(404, "Action not found");
	}

	const actionType = match[0];

	// Who reported or flagged someone is only for staff (and the reporter).
	const viewer = locals.account;
	const viewerId = viewer?.id;
	const isStaff = viewer?.role === "admin" || viewer?.role === "moderator";

	async function getUserWithLogo(user: AccountWithProfile | null | undefined): Promise<ActionActor | null> {
		if (!user) return null;
		const logoUrl = await getLogoUrl(user.profile?.logo).catch((err) => {
			console.error("Failed to get user logo:", err);
			return null;
		});

		return {
			kind: "account",
			id: user.id,
			name: user.profile?.name ?? "Unknown",
			role: user.role,
			logoUrl
		};
	}

	async function getPartyTarget(party: PartyRow): Promise<ActionActor> {
		const logoUrl = await getLogoUrl(party.logo).catch(() => null);
		return {
			kind: "party",
			id: String(party.id),
			name: party.name,
			role: "user",
			logoUrl
		};
	}

	async function resolveTarget(targetType: string, targetId: string): Promise<ActionActor | null> {
		if (targetType === "account") {
			const target = await db.query.accounts.findFirst({
				where: eq(accounts.id, targetId),
				with: { profile: true }
			});
			return getUserWithLogo(target);
		}
		if (targetType === "party") {
			const partyId = Number(targetId);
			if (Number.isNaN(partyId)) return null;
			const party = await db.query.politicalParties.findFirst({ where: eq(politicalParties.id, partyId) });
			return party ? getPartyTarget(party) : null;
		}
		if (targetType === "message") {
			const messageId = Number(targetId);
			if (Number.isNaN(messageId)) return null;
			const message = await db.query.chatMessages.findFirst({
				where: eq(chatMessages.id, messageId),
				with: { sender: { with: { profile: true } } }
			});
			return getUserWithLogo(message?.sender);
		}
		return null;
	}

	const formattedAction = await (async () => {
		switch (actionType) {
			case "message_delete": {
				const row = deletedMessage!;
				const [target, moderator] = await Promise.all([
					getUserWithLogo(row.sender),
					getUserWithLogo(row.deletedByUser)
				]);
				return {
					id: actionId,
					type: actionType,
					target,
					moderator,
					messageContent: row.content,
					messageType: row.messageType,
					deletionReason: row.deletionReason,
					deletionNote: row.deletionNote,
					sentAt: row.sentAt,
					deletedAt: row.deletedAt
				};
			}

			case "warning": {
				const row = warning!;
				const [target, moderator] = await Promise.all([getUserWithLogo(row.user), getUserWithLogo(row.issuer)]);
				return {
					id: actionId,
					type: actionType,
					target,
					moderator,
					reason: row.reason,
					description: row.description,
					issuedAt: row.issuedAt
				};
			}

			case "restriction": {
				const row = restriction!;
				const [target, moderator] = await Promise.all([getUserWithLogo(row.user), getUserWithLogo(row.restrictor)]);
				return {
					id: actionId,
					type: actionType,
					target,
					moderator,
					reason: row.reason,
					isPermanent: row.isPermanent,
					expiresAt: row.expiresAt,
					restrictedAt: row.restrictedAt
				};
			}

			case "report_action": {
				const row = report!;
				const [target, reporter, moderator] = await Promise.all([
					resolveTarget(row.targetType, row.targetId),
					isStaff || row.reporterId === viewerId ? getUserWithLogo(row.reporter) : Promise.resolve(null),
					row.reviewer ? getUserWithLogo(row.reviewer) : Promise.resolve(null)
				]);

				return {
					id: actionId,
					type: actionType,
					reporter,
					moderator,
					target,
					targetType: row.targetType,
					targetId: row.targetId,
					reportReason: row.reason,
					violationType: row.violationType,
					status: row.status,
					actionTaken: row.actionTaken,
					reviewNote: row.reviewNote,
					reportedAt: row.reportedAt,
					reviewedAt: row.reviewedAt
				};
			}

			case "content_flag": {
				const row = flag!;
				const [target, moderator] = await Promise.all([
					resolveTarget(row.targetType, row.targetId),
					isStaff ? getUserWithLogo(row.flagger) : Promise.resolve(null)
				]);
				return {
					id: actionId,
					type: actionType,
					moderator,
					target,
					targetType: row.targetType,
					targetId: row.targetId,
					flagType: row.flagType,
					reason: row.reason,
					isResolved: row.isResolved,
					flaggedAt: row.flaggedAt,
					resolvedAt: row.resolvedAt
				};
			}

			default:
				throw error(404, "Action not found");
		}
	})();

	// Related reports share the target of this action. Report ids stay
	// clickable only for staff (the report record itself is private).
	let relatedTarget: { type: string; id: string } | null = null;
	if (actionType === "message_delete" && deletedMessage) {
		relatedTarget = { type: "message", id: String(deletedMessage.id) };
	} else if (actionType === "warning" && warning) {
		relatedTarget = { type: "account", id: warning.userId };
	} else if (actionType === "restriction" && restriction) {
		relatedTarget = { type: "account", id: restriction.userId };
	} else if (actionType === "report_action" && report) {
		relatedTarget = { type: report.targetType, id: report.targetId };
	} else if (actionType === "content_flag" && flag) {
		relatedTarget = { type: flag.targetType, id: flag.targetId };
	}

	const relatedReports: {
		id: number;
		status: string;
		violationType: string | null;
		actionTaken: string | null;
		reportedAt: Date;
		reviewedAt: Date | null;
	}[] = [];

	if (relatedTarget && isReportTargetType(relatedTarget.type)) {
		const targetType = relatedTarget.type;
		const rows = await db.query.generalReports.findMany({
			where: and(eq(generalReports.targetType, targetType), eq(generalReports.targetId, relatedTarget.id)),
			orderBy: [desc(generalReports.reportedAt)],
			limit: 6,
			columns: {
				id: true,
				status: true,
				violationType: true,
				actionTaken: true,
				reportedAt: true,
				reviewedAt: true
			}
		});

		for (const row of rows) {
			if (actionType === "report_action" && row.id === actionId) continue;
			if (relatedReports.length >= 5) break;
			relatedReports.push(row);
		}
	}

	return {
		action: formattedAction,
		relatedReports,
		canViewReportDetails: isStaff
	};
};
