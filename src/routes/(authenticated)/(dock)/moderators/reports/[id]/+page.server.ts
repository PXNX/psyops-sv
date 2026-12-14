// src/routes/moderators/reports/[id]/+page.server.ts
import { db } from "#lib/server/db.js";
import { accounts, generalReports, chatMessages, politicalParties } from "#lib/server/schema.js";
import { eq, and, desc } from "drizzle-orm";
import { error, redirect } from "@sveltejs/kit";
import type { PageServerLoad } from "./$types";
import { getLogoUrl } from "#lib/server/backblaze.js";
import { listModerationActions } from "#lib/server/moderation/actions.js";

type AccountWithProfile = {
	id: string;
	role: string;
	// profile.logo is a file id (integer), see schema.ts.
	profile: { name: string | null; logo: number | null } | null;
};

type UserActor = {
	kind: "account";
	id: string;
	name: string;
	role: string;
	logoUrl: string | null;
};

type PartyTarget = {
	kind: "party";
	id: number;
	name: string;
	color: string | null;
	logoUrl: string | null;
};

type MessageTarget = {
	kind: "message";
	id: number;
	content: string;
	isDeleted: boolean;
	messageType: string | null;
	sentAt: Date | null;
	sender: UserActor | null;
};

type ReportTarget = UserActor | PartyTarget | MessageTarget;

export const load: PageServerLoad = async ({ params, locals }) => {
	const account = locals.account;

	if (!account) {
		throw redirect(303, "/auth/login");
	}

	const reportId = parseInt(params.id);

	if (isNaN(reportId)) {
		throw error(400, "Invalid report ID");
	}

	const report = await db.query.generalReports.findFirst({
		where: eq(generalReports.id, reportId),
		with: {
			reporter: { with: { profile: true } },
			reviewer: { with: { profile: true } }
		}
	});

	if (!report) {
		throw error(404, "Report not found");
	}
	// Captured after the guard so the resolveTarget closure below keeps the
	// narrowed (non-undefined) type.
	const existingReport = report;

	const isStaff = account.role === "admin" || account.role === "moderator";

	// The report record is private: its filer and staff can open it.
	if (report.reporterId !== account.id && !isStaff) {
		throw error(403, "You can only view your own reports");
	}

	async function getUserWithLogo(user: AccountWithProfile | null | undefined): Promise<UserActor | null> {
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

	async function resolveTarget(): Promise<ReportTarget | null> {
		if (existingReport.targetType === "account") {
			const targetUser = await db.query.accounts.findFirst({
				where: eq(accounts.id, existingReport.targetId),
				with: { profile: true }
			});
			return getUserWithLogo(targetUser);
		}

		if (existingReport.targetType === "party") {
			const partyId = parseInt(existingReport.targetId);
			if (isNaN(partyId)) return null;
			const party = await db.query.politicalParties.findFirst({ where: eq(politicalParties.id, partyId) });
			if (!party) return null;
			const logoUrl = await getLogoUrl(party.logo).catch(() => null);
			return { kind: "party", id: party.id, name: party.name, color: party.color, logoUrl };
		}

		if (existingReport.targetType === "message") {
			const messageId = parseInt(existingReport.targetId);
			if (isNaN(messageId)) return null;
			const message = await db.query.chatMessages.findFirst({
				where: eq(chatMessages.id, messageId),
				with: { sender: { with: { profile: true } } }
			});
			return {
				kind: "message",
				id: messageId,
				content: message?.content ?? "[Message deleted or unavailable]",
				isDeleted: message?.isDeleted ?? true,
				messageType: message?.messageType ?? null,
				sentAt: message?.sentAt ?? null,
				sender: await getUserWithLogo(message?.sender)
			};
		}

		return null;
	}

	const [target, reporter, reviewer] = await Promise.all([
		resolveTarget(),
		getUserWithLogo(report.reporter),
		report.reviewer ? getUserWithLogo(report.reviewer) : Promise.resolve(null)
	]);

	const formattedReport = {
		id: report.id,
		targetType: report.targetType,
		target,
		reason: report.reason,
		violationType: report.violationType,
		status: report.status,
		actionTaken: report.actionTaken,
		reviewNote: report.reviewNote,
		reporter,
		reviewer,
		reportedAt: report.reportedAt,
		reviewedAt: report.reviewedAt
	};

	// Other reports about the same target, plus the target's moderation
	// record, so this page reads as one case rather than a single row.
	const relatedRows = await db.query.generalReports.findMany({
		where: and(eq(generalReports.targetType, report.targetType), eq(generalReports.targetId, report.targetId)),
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
	const relatedReports = relatedRows.filter((row) => row.id !== report.id).slice(0, 5);

	let relatedUserId: string | null = null;
	if (report.targetType === "account") relatedUserId = report.targetId;
	else if (target?.kind === "message") relatedUserId = target.sender?.id ?? null;

	const relatedActions = relatedUserId
		? (await listModerationActions({ targetUserId: relatedUserId, limit: 5 })).actions
		: [];

	return {
		report: formattedReport,
		relatedReports,
		relatedActions,
		isStaff
	};
};
