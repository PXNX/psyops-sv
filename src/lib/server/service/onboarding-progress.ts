// src/lib/server/service/onboarding-progress.ts
// The in-app tutorial advances on real progress, not just page visits.
import { eq } from "drizzle-orm";
import type { Database } from "#lib/server/db.js";
import {
	articles,
	factoryWorkers,
	militaryUnits,
	productInventory,
	productionQueue
} from "#lib/server/schema.js";

export interface OnboardingProgress {
	hasJob: boolean;
	hasShift: boolean;
	hasProduction: boolean;
	hasUnit: boolean;
	hasArticle: boolean;
}

export async function getOnboardingProgress(userId: string, database: Database): Promise<OnboardingProgress> {
	const [job] = await database
		.select({ lastWorked: factoryWorkers.lastWorked })
		.from(factoryWorkers)
		.where(eq(factoryWorkers.userId, userId))
		.limit(1);
	const [queue] = await database
		.select({ id: productionQueue.id })
		.from(productionQueue)
		.where(eq(productionQueue.userId, userId))
		.limit(1);
	const [product] = await database
		.select({ id: productInventory.id })
		.from(productInventory)
		.where(eq(productInventory.userId, userId))
		.limit(1);
	const [unit] = await database
		.select({ id: militaryUnits.id })
		.from(militaryUnits)
		.where(eq(militaryUnits.ownerId, userId))
		.limit(1);
	const [article] = await database
		.select({ id: articles.id })
		.from(articles)
		.where(eq(articles.authorId, userId))
		.limit(1);

	return {
		hasJob: !!job,
		hasShift: !!job?.lastWorked,
		hasProduction: !!queue || !!product,
		hasUnit: !!unit,
		hasArticle: !!article
	};
}
