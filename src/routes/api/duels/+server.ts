// src/routes/api/duels/+server.ts
// Set a table, sit down, play, and ask for the result of an expired clock.
import { json } from "@sveltejs/kit";
import type { DuelCommand } from "#lib/config/index.js";
import { db } from "#lib/server/db.js";
import {
	cancelDuel,
	commandDuel,
	DuelError,
	joinDuel,
	openDuel,
	rematchDuel,
	settleClock
} from "#lib/server/services/duels.js";
import type { RequestHandler } from "./$types";

function readCommand(body: Record<string, unknown>): DuelCommand | { do: "resign" } | null {
	const unitId = String(body.unitId ?? "");
	switch (body.do) {
		case "move": {
			const [q, r] = [Number(body.q), Number(body.r)];
			return Number.isInteger(q) && Number.isInteger(r) ? { do: "move", unitId, q, r } : null;
		}
		case "attack":
			return { do: "attack", unitId, targetId: String(body.targetId ?? "") };
		case "end":
		case "resign":
			return { do: body.do };
		default:
			return null;
	}
}

export const POST: RequestHandler = async ({ locals, request }) => {
	const account = locals.account;
	if (!account) return json({ error: "Not signed in" }, { status: 401 });
	const body = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>;
	try {
		if (body.do === "open") {
			const { scenarioId, side, turnSeconds, invitedId } = body;
			return json({ id: await openDuel(db, account.id, { scenarioId, side, turnSeconds, invitedId }) });
		}
		const id = Number(body.id);
		if (!Number.isSafeInteger(id) || id <= 0) return json({ error: "There is no such match" }, { status: 400 });
		if (body.do === "join") return json({ id: (await joinDuel(db, account.id, id), id) });
		if (body.do === "cancel") return json({ id: (await cancelDuel(db, account.id, id), id) });
		if (body.do === "rematch") return json({ id: await rematchDuel(db, account.id, id) });
		if (body.do === "clock") return json({ id: (await settleClock(db, id), id) });
		const command = readCommand(body);
		if (!command) return json({ error: "Unknown order" }, { status: 400 });
		return json({ board: await commandDuel(db, account.id, id, command) });
	} catch (err) {
		if (err instanceof DuelError) return json({ error: err.message }, { status: 409 });
		throw err;
	}
};
