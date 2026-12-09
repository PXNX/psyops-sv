// src/routes/(authenticated)/(dock)/giftcode/+page.server.ts
import { db } from "#lib/server/db.js";
import {
	giftCodes,
	giftCodeResources,
	giftCodeRedemptions,
	userWallets,
	resourceInventory,
	productInventory
} from "#lib/server/schema.js";
import { fail } from "@sveltejs/kit";
import { eq, and, sql, or, isNull, lt, inArray } from "drizzle-orm";
import { grantPremium } from "#lib/server/service/premium.js";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ locals }) => {
	const account = locals.account!;

	// Get user's redemption history
	const redemptions = await db
		.select({
			redemptionId: giftCodeRedemptions.id,
			currencyReceived: giftCodeRedemptions.currencyReceived,
			premiumDaysReceived: giftCodeRedemptions.premiumDaysReceived,
			redeemedAt: giftCodeRedemptions.redeemedAt,
			giftCodeId: giftCodeRedemptions.giftCodeId,
			code: giftCodes.code,
			description: giftCodes.description
		})
		.from(giftCodeRedemptions)
		.innerJoin(giftCodes, eq(giftCodeRedemptions.giftCodeId, giftCodes.id))
		.where(eq(giftCodeRedemptions.userId, account.id))
		.orderBy(sql`${giftCodeRedemptions.redeemedAt} DESC`);

	// Resources of every redeemed code in one query.
	const codeIds = [...new Set(redemptions.map((r) => r.giftCodeId))];
	const resourceRows = codeIds.length
		? await db
				.select({
					giftCodeId: giftCodeResources.giftCodeId,
					type: giftCodeResources.resourceType,
					quantity: giftCodeResources.quantity
				})
				.from(giftCodeResources)
				.where(inArray(giftCodeResources.giftCodeId, codeIds))
		: [];
	const formattedRedemptions = redemptions.map((redemption) => ({
		id: redemption.redemptionId,
		code: redemption.code,
		description: redemption.description,
		currencyReceived: redemption.currencyReceived,
		premiumDaysReceived: redemption.premiumDaysReceived,
		redeemedAt: redemption.redeemedAt,
		resources: resourceRows
			.filter((row) => row.giftCodeId === redemption.giftCodeId)
			.map(({ type, quantity }) => ({ type, quantity }))
	}));

	return {
		redemptions: formattedRedemptions
	};
};

export const actions: Actions = {
	redeem: async ({ request, locals }) => {
		const account = locals.account!;
		const formData = await request.formData();
		const code = formData.get("code")?.toString()?.trim().toUpperCase();

		if (!code) {
			return fail(400, { error: "Please enter a gift code" });
		}

		try {
			// Find the gift code
			const giftCode = await db.query.giftCodes.findFirst({
				where: eq(giftCodes.code, code),
				with: {
					resources: true
				}
			});

			if (!giftCode) {
				return fail(400, { error: "Invalid gift code" });
			}

			// Check if code is active
			if (!giftCode.isActive) {
				return fail(400, { error: "This gift code is no longer active" });
			}

			// Check if expired - only if expiresAt is set
			if (giftCode.expiresAt !== null && new Date(giftCode.expiresAt) < new Date()) {
				return fail(400, { error: "This gift code has expired" });
			}

			// Check if max redemptions reached
			if (giftCode.maxRedemptions !== null && giftCode.currentRedemptions >= giftCode.maxRedemptions) {
				return fail(400, { error: "This gift code has reached its redemption limit" });
			}

			// Check if user already redeemed this code
			const existingRedemption = await db.query.giftCodeRedemptions.findFirst({
				where: and(eq(giftCodeRedemptions.giftCodeId, giftCode.id), eq(giftCodeRedemptions.userId, account.id))
			});

			if (existingRedemption) {
				return fail(400, { error: "You have already redeemed this gift code" });
			}

			// Redeem the code in a transaction
			const redeemed = await db.transaction(async (tx) => {
				// Claim a slot first: the WHERE keeps simultaneous redemptions under the cap.
				const [claimed] = await tx
					.update(giftCodes)
					.set({ currentRedemptions: sql`${giftCodes.currentRedemptions} + 1` })
					.where(
						and(
							eq(giftCodes.id, giftCode.id),
							or(isNull(giftCodes.maxRedemptions), lt(giftCodes.currentRedemptions, giftCodes.maxRedemptions))
						)
					)
					.returning({ id: giftCodes.id });
				if (!claimed) return false;

				// Create redemption record
				await tx.insert(giftCodeRedemptions).values({
					giftCodeId: giftCode.id,
					userId: account.id,
					currencyReceived: giftCode.currencyAmount,
					premiumDaysReceived: giftCode.premiumDays
				});

				// Grant premium membership if applicable
				if (giftCode.premiumDays > 0) {
					await grantPremium(account.id, giftCode.premiumDays, tx);
				}

				// Add currency to wallet if applicable
				if (giftCode.currencyAmount > 0) {
					const existingWallet = await tx.query.userWallets.findFirst({
						where: eq(userWallets.userId, account.id)
					});

					if (existingWallet) {
						await tx
							.update(userWallets)
							.set({
								balance: sql`${userWallets.balance} + ${giftCode.currencyAmount}`,
								updatedAt: new Date()
							})
							.where(eq(userWallets.userId, account.id));
					} else {
						await tx.insert(userWallets).values({
							userId: account.id,
							balance: 10000 + giftCode.currencyAmount // Default + gift
						});
					}
				}

				// Add resources to inventory ("currency" entries are money, not items)
				for (const resource of giftCode.resources) {
					if (resource.resourceType === "currency") {
						await tx
							.insert(userWallets)
							.values({ userId: account.id, balance: 10000 + resource.quantity })
							.onConflictDoUpdate({
								target: userWallets.userId,
								set: { balance: sql`${userWallets.balance} + ${resource.quantity}`, updatedAt: new Date() }
							});
						continue;
					}
					// Determine if it's a resource or product based on type
					const isProduct = ["rifles", "ammunition", "artillery", "vehicles", "explosives"].includes(
						resource.resourceType
					);

					if (isProduct) {
						// Add to product inventory
						const existing = await tx.query.productInventory.findFirst({
							where: and(
								eq(productInventory.userId, account.id),
								eq(productInventory.productType, resource.resourceType as any)
							)
						});

						if (existing) {
							await tx
								.update(productInventory)
								.set({
									quantity: sql`${productInventory.quantity} + ${resource.quantity}`,
									updatedAt: new Date()
								})
								.where(
									and(
										eq(productInventory.userId, account.id),
										eq(productInventory.productType, resource.resourceType as any)
									)
								);
						} else {
							await tx.insert(productInventory).values({
								userId: account.id,
								productType: resource.resourceType as any,
								quantity: resource.quantity
							});
						}
					} else {
						// Add to resource inventory
						const existing = await tx.query.resourceInventory.findFirst({
							where: and(
								eq(resourceInventory.userId, account.id),
								eq(resourceInventory.resourceType, resource.resourceType as any)
							)
						});

						if (existing) {
							await tx
								.update(resourceInventory)
								.set({
									quantity: sql`${resourceInventory.quantity} + ${resource.quantity}`,
									updatedAt: new Date()
								})
								.where(
									and(
										eq(resourceInventory.userId, account.id),
										eq(resourceInventory.resourceType, resource.resourceType as any)
									)
								);
						} else {
							await tx.insert(resourceInventory).values({
								userId: account.id,
								resourceType: resource.resourceType as any,
								quantity: resource.quantity
							});
						}
					}
				}
				return true;
			});
			if (!redeemed) return fail(400, { error: "This gift code has reached its redemption limit" });

			return {
				success: true,
				rewards: {
					currency: giftCode.currencyAmount,
					premiumDays: giftCode.premiumDays,
					resources: giftCode.resources.map((r) => ({
						type: r.resourceType,
						quantity: r.quantity
					}))
				}
			};
		} catch (error) {
			console.error("Gift code redemption error:", error);
			return fail(500, { error: "Failed to redeem gift code" });
		}
	}
};
