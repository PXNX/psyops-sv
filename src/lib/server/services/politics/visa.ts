// Buying (or applying for) a visa to a foreign state. One implementation for
// every page that offers it: the state page and the region travel panel.
import { and, eq, gt, or } from "drizzle-orm";
import { db } from "#lib/server/db.js";
import { creditTreasury, debitWallet, InsufficientFundsError } from "#lib/server/money.js";
import {
	parliamentaryElections,
	residences,
	stateSanctions,
	stateVisaSettings,
	userVisas,
	userWallets,
	visaApplications,
	wars
} from "#lib/server/schema.js";

/** A refusal the player should see as a form error. */
export class VisaError extends Error {}

const VISA_DAYS = 14;

function visaExpiry() {
	const expiresAt = new Date();
	expiresAt.setDate(expiresAt.getDate() + VISA_DAYS);
	return expiresAt;
}

/** Grants, sells or files a visa for `stateId`; returns the message to show. */
export async function purchaseVisa(userId: string, stateId: number): Promise<string> {
	const inauguration = await db.query.parliamentaryElections.findFirst({
		where: and(eq(parliamentaryElections.stateId, stateId), eq(parliamentaryElections.isInaugural, true)),
		columns: { id: true }
	});
	if (!inauguration) {
		throw new VisaError("This state has not held its inaugural election yet. Visas are not required.");
	}

	const residence = await db.query.residences.findFirst({
		where: eq(residences.userId, userId),
		with: {
			region: { with: { state: { columns: { blocId: true } } } },
			homeRegion: { with: { state: { columns: { blocId: true } } } }
		}
	});

	// Citizenship is the home region's state, not wherever the player stands now.
	const citizenshipStateId = residence?.homeRegion?.stateId ?? residence?.region.stateId ?? null;
	if (citizenshipStateId === stateId) throw new VisaError("You are already a citizen of this state");

	if (citizenshipStateId) {
		const userBlocId = residence?.homeRegion?.state?.blocId ?? residence?.region.state?.blocId ?? null;
		const [warBlock, sanctionBlock] = await Promise.all([
			db.query.wars.findFirst({
				columns: { id: true },
				where: and(
					eq(wars.status, "active"),
					or(
						and(eq(wars.attackerId, citizenshipStateId), eq(wars.defenderId, stateId)),
						and(eq(wars.attackerId, stateId), eq(wars.defenderId, citizenshipStateId)),
						...(userBlocId
							? [
									and(eq(wars.attackerBlocId, userBlocId), eq(wars.defenderId, stateId)),
									and(eq(wars.attackerId, stateId), eq(wars.defenderBlocId, userBlocId))
								]
							: [])
					)
				)
			}),
			db.query.stateSanctions.findFirst({
				columns: { id: true },
				where: and(
					eq(stateSanctions.sanctioningStateId, stateId),
					eq(stateSanctions.targetStateId, citizenshipStateId),
					eq(stateSanctions.isActive, true)
				)
			})
		]);
		if (warBlock) throw new VisaError("Cannot apply for visa — your state is at war with this state");
		if (sanctionBlock) throw new VisaError("Cannot apply for visa — this state has sanctioned your state");
	}

	// Checked before the open-borders branch too, or every click minted a new visa.
	const existingVisa = await db.query.userVisas.findFirst({
		columns: { id: true },
		where: and(
			eq(userVisas.userId, userId),
			eq(userVisas.stateId, stateId),
			eq(userVisas.status, "active"),
			gt(userVisas.expiresAt, new Date())
		)
	});
	if (existingVisa) throw new VisaError("You already have an active visa for this state");

	await db
		.insert(stateVisaSettings)
		.values({ stateId, visaRequired: false, visaCost: 5000, visaTaxRate: 20, autoApprove: true })
		.onConflictDoNothing({ target: stateVisaSettings.stateId });
	const settings = (await db.query.stateVisaSettings.findFirst({ where: eq(stateVisaSettings.stateId, stateId) }))!;

	if (!settings.visaRequired) {
		await db.insert(userVisas).values({
			userId,
			stateId,
			status: "active",
			expiresAt: visaExpiry(),
			cost: 0,
			taxPaid: 0,
			approvedAt: new Date()
		});
		return "Free visa granted for open borders state";
	}

	const pending = await db.query.visaApplications.findFirst({
		columns: { id: true },
		where: and(
			eq(visaApplications.userId, userId),
			eq(visaApplications.stateId, stateId),
			eq(visaApplications.status, "pending")
		)
	});
	if (pending) throw new VisaError("You already have a pending visa application");

	if (!settings.autoApprove) {
		await db.insert(visaApplications).values({ userId, stateId, status: "pending", purpose: "Visit and work" });
		return "Visa application submitted for review by Foreign Minister";
	}

	const visaCost = Number(settings.visaCost);
	const taxAmount = Math.floor(visaCost * (settings.visaTaxRate / 100));

	// Starter wallet for accounts that never had one.
	await db.insert(userWallets).values({ userId, balance: 10000 }).onConflictDoNothing({ target: userWallets.userId });

	try {
		await db.transaction(async (tx) => {
			await debitWallet(tx, userId, visaCost);
			await creditTreasury(tx, stateId, taxAmount);
			await tx.insert(userVisas).values({
				userId,
				stateId,
				status: "active",
				expiresAt: visaExpiry(),
				cost: visaCost,
				taxPaid: taxAmount,
				approvedAt: new Date()
			});
		});
	} catch (err) {
		if (err instanceof InsufficientFundsError) {
			throw new VisaError(`Insufficient funds. You need $${visaCost.toLocaleString()}.`);
		}
		throw err;
	}

	return `Visa purchased for $${visaCost.toLocaleString()} (tax: $${taxAmount.toLocaleString()})`;
}
