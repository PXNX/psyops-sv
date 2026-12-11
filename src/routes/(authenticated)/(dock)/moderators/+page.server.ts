// src/routes/moderators/+page.server.ts
import { db } from "#lib/server/db.js";
import { contentFlags, generalReports } from "#lib/server/schema.js";
import { listModerationActions } from "#lib/server/moderation/actions.js";
import { eq, sql } from "drizzle-orm";
import type { PageServerLoad } from "./$types";
import { getLogoUrl } from "#lib/server/backblaze.js";

export const load: PageServerLoad = async ({ locals }) => {
	const viewer = locals.account;

	// Get all moderators and admins
	const moderators = await db.query.accounts.findMany({
		where: (accounts, { or, eq }) => or(eq(accounts.role, "moderator"), eq(accounts.role, "admin")),
		with: {
			profile: true
		},
		orderBy: (accounts, { asc }) => [asc(accounts.createdAt)]
	});

	// Process moderator logos
	const moderatorsWithLogos = await Promise.all(
		moderators.map(async (mod) => {
			const logoUrl = await getLogoUrl(mod.profile?.logo).catch((err) => {
				console.error("Failed to get moderator logo:", err);
				return null;
			});

			return {
				id: mod.id,
				name: mod.profile?.name || "Unknown",
				role: mod.role,
				logoUrl,
				memberSince: mod.createdAt
			};
		})
	);

	const [
		[pendingReports],
		[pendingFlags],
		actionLog,
		reportStatusRows,
		pendingViolationRows,
		openFlagRows,
		[myReports]
	] = await Promise.all([
		db
			.select({ count: sql<number>`count(*)::int` })
			.from(generalReports)
			.where(eq(generalReports.status, "pending")),
		db
			.select({ count: sql<number>`count(*)::int` })
			.from(contentFlags)
			.where(eq(contentFlags.isResolved, false)),
		listModerationActions({ limit: 5 }),
		db
			.select({ status: generalReports.status, count: sql<number>`count(*)::int` })
			.from(generalReports)
			.groupBy(generalReports.status),
		db
			.select({ violation: generalReports.violationType, count: sql<number>`count(*)::int` })
			.from(generalReports)
			.where(eq(generalReports.status, "pending"))
			.groupBy(generalReports.violationType),
		db
			.select({ targetType: contentFlags.targetType, count: sql<number>`count(*)::int` })
			.from(contentFlags)
			.where(eq(contentFlags.isResolved, false))
			.groupBy(contentFlags.targetType),
		viewer
			? db
					.select({ count: sql<number>`count(*)::int` })
					.from(generalReports)
					.where(eq(generalReports.reporterId, viewer.id))
			: Promise.resolve([{ count: 0 }])
	]);

	const reportsByStatus = {
		pending: 0,
		resolved: 0,
		dismissed: 0
	};
	for (const row of reportStatusRows) {
		if (row.status in reportsByStatus) {
			reportsByStatus[row.status] = row.count;
		}
	}

	const openFlagsByTarget = { account: 0, party: 0, other: 0 };
	for (const row of openFlagRows) {
		if (row.targetType === "account" || row.targetType === "party") {
			openFlagsByTarget[row.targetType] = row.count;
		} else {
			openFlagsByTarget.other += row.count;
		}
	}

	const pendingByViolation = pendingViolationRows
		.map((row) => ({ violation: row.violation ?? "unspecified", count: row.count }))
		.sort((a, b) => b.count - a.count);

	return {
		moderators: moderatorsWithLogos,
		stats: {
			pendingReports: pendingReports?.count ?? 0,
			pendingFlags: pendingFlags?.count ?? 0,
			actions: actionLog.total,
			moderators: moderatorsWithLogos.length,
			myReports: myReports?.count ?? 0
		},
		reportsByStatus,
		openFlagsByTarget,
		pendingByViolation,
		actionCounts: actionLog.counts,
		recentActions: actionLog.actions
	};
};
