import { json, type RequestHandler } from "@sveltejs/kit";
import {
	brokerPeace,
	commissionMonument,
	decreeEdict,
	holdFestival,
	patronizeResearch,
	sendRelief,
	seatByAccount,
	TECH_ORDER,
	type Edict,
	type TechId
} from "#lib/sim";
import { db } from "#lib/server/db.js";
import { reportWorldChange } from "#lib/server/live/news.js";
import { databaseConfigured, MAX_SEED_LENGTH, mutateWorld } from "#lib/server/worlds";

const EDICTS: Edict[] = [
	"balanced",
	"release_grain",
	"raise_taxes",
	"cut_taxes",
	"levy_militia",
	"fortify",
	"invest",
	"amnesty"
];

type Intervention =
	| { kind: "edict"; polityId: string; edict: Edict }
	| { kind: "patronize"; polityId: string; tech: TechId }
	| { kind: "peace"; warId: string }
	| { kind: "relief"; settlementId: string }
	| { kind: "festival"; settlementId: string }
	| { kind: "monument"; settlementId: string };

/**
 * Spend the chronicler's influence in a shared world. Influence belongs to
 * the world, so the hand is pooled between its seated players - and only
 * seated players may spend it, which keeps passers-by from burning it.
 */
export const POST: RequestHandler = async ({ params, request, locals }) => {
	const account = locals.account;
	if (!account) return json({ error: "sign in first" }, { status: 401 });
	if (!databaseConfigured()) return json({ error: "no database configured" }, { status: 503 });
	const seed = params.seed ?? "";
	if (seed === "" || seed.length > MAX_SEED_LENGTH) return json({ error: "seed is required" }, { status: 400 });
	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return json({ error: "invalid json" }, { status: 400 });
	}
	const raw = ((body ?? {}) as { intervention?: unknown }).intervention;
	if (!raw || typeof raw !== "object" || typeof (raw as { kind?: unknown }).kind !== "string") {
		return json({ error: "intervention must be an object with a kind" }, { status: 400 });
	}
	const intervention = raw as Intervention;
	const outcome = await mutateWorld(db, seed, (world) => {
		if (!seatByAccount(world, account.id))
			return { ok: false as const, message: "take a seat before spending influence" };
		let applied: boolean;
		switch (intervention.kind) {
			case "edict":
				applied =
					EDICTS.includes(intervention.edict) && decreeEdict(world, String(intervention.polityId), intervention.edict);
				break;
			case "patronize":
				applied =
					TECH_ORDER.includes(intervention.tech) &&
					patronizeResearch(world, String(intervention.polityId), intervention.tech);
				break;
			case "peace":
				applied = brokerPeace(world, String(intervention.warId));
				break;
			case "relief":
				applied = sendRelief(world, String(intervention.settlementId));
				break;
			case "festival":
				applied = holdFestival(world, String(intervention.settlementId));
				break;
			case "monument":
				applied = commissionMonument(world, String(intervention.settlementId));
				break;
			default:
				applied = false;
		}
		return applied
			? { ok: true as const, message: "The hand of the chronicler moves." }
			: { ok: false as const, message: "That intervention could not be made (no influence, or nothing to act on)." };
	});
	if (!outcome.ok) {
		return json(
			{ error: outcome.reason === "missing" ? "world not found" : "the world is busy; try again" },
			{ status: outcome.reason === "missing" ? 404 : 409 }
		);
	}
	if (!outcome.result.ok) return json({ error: outcome.result.message }, { status: 400 });
	await reportWorldChange(db, seed, { what: "influence" }, account.id);
	return json({ ok: true, message: outcome.result.message, tick: outcome.world.tick });
};
