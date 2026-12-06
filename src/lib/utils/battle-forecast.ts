// src/lib/utils/battle-forecast.ts
// Pure after-action analysis for a battle: how the last rounds trended, which
// side is winning the exchange, and roughly how many rounds are left. Kept
// framework-free so it can be unit-tested and reused by both server and UI.

export interface ForecastRound {
	number: number;
	attackerDamage: number;
	defenderDamage: number;
}

export type ForecastSide = "attacker" | "defender";

export interface BattleForecast {
	/** How many recent rounds the projection is based on. */
	sampleSize: number;
	avgAttackerDamage: number;
	avgDefenderDamage: number;
	/** Rounds needed to wipe out the opponent at the recent pace. */
	roundsToAttackerWin: number | null;
	roundsToDefenderWin: number | null;
	projectedWinner: ForecastSide | "stalemate";
	roundsRemaining: number | null;
	/** Who is winning the recent damage exchange. */
	lead: ForecastSide | "even";
	confidence: "low" | "medium" | "high";
	/** The most lopsided recent round — the moment the fight turned. */
	turningPoint: { number: number; swing: number; side: ForecastSide } | null;
}

const SAMPLE_ROUNDS = 6;
const TURNING_POINT_WINDOW = 12;

/**
 * Project the remaining fight from the most recent rounds. Damage is read as
 * damage a side *dealt*, so a high attacker number cuts defender strength and
 * vice versa. A null estimate means that side has dealt no damage recently.
 */
export function forecastBattle(
	rounds: ForecastRound[],
	attackerStrength: number,
	defenderStrength: number
): BattleForecast {
	// Server data is newest-first; sort defensively so callers can pass either order.
	const ordered = [...rounds].sort((a, b) => b.number - a.number);
	const sample = ordered.slice(0, SAMPLE_ROUNDS);
	const avg = (key: "attackerDamage" | "defenderDamage") =>
		sample.length ? sample.reduce((sum, r) => sum + (Number(r[key]) || 0), 0) / sample.length : 0;

	const avgAttackerDamage = avg("attackerDamage");
	const avgDefenderDamage = avg("defenderDamage");
	const roundsToAttackerWin = avgAttackerDamage > 0 ? Math.max(0, defenderStrength / avgAttackerDamage) : null;
	const roundsToDefenderWin = avgDefenderDamage > 0 ? Math.max(0, attackerStrength / avgDefenderDamage) : null;

	let projectedWinner: BattleForecast["projectedWinner"] = "stalemate";
	let roundsRemaining: number | null = null;
	if (roundsToAttackerWin != null && roundsToDefenderWin != null) {
		// Within half a round is effectively a coin flip.
		if (Math.abs(roundsToAttackerWin - roundsToDefenderWin) <= 0.5) {
			projectedWinner = "stalemate";
			roundsRemaining = Math.ceil(Math.max(roundsToAttackerWin, roundsToDefenderWin));
		} else if (roundsToAttackerWin < roundsToDefenderWin) {
			projectedWinner = "attacker";
			roundsRemaining = Math.ceil(roundsToAttackerWin);
		} else {
			projectedWinner = "defender";
			roundsRemaining = Math.ceil(roundsToDefenderWin);
		}
	} else if (roundsToAttackerWin != null) {
		projectedWinner = "attacker";
		roundsRemaining = Math.ceil(roundsToAttackerWin);
	} else if (roundsToDefenderWin != null) {
		projectedWinner = "defender";
		roundsRemaining = Math.ceil(roundsToDefenderWin);
	}

	let lead: BattleForecast["lead"] = "even";
	if (avgAttackerDamage > avgDefenderDamage * 1.05) lead = "attacker";
	else if (avgDefenderDamage > avgAttackerDamage * 1.05) lead = "defender";

	const confidence = sample.length >= 5 ? "high" : sample.length >= 3 ? "medium" : "low";

	// Turning point: the recent round with the biggest one-sided damage swing.
	const window = ordered.slice(0, TURNING_POINT_WINDOW);
	let turningPoint: BattleForecast["turningPoint"] = null;
	for (const r of window) {
		const swing = (Number(r.attackerDamage) || 0) - (Number(r.defenderDamage) || 0);
		if (!turningPoint || Math.abs(swing) > Math.abs(turningPoint.swing)) {
			turningPoint = { number: r.number, swing, side: swing >= 0 ? "attacker" : "defender" };
		}
	}

	return {
		sampleSize: sample.length,
		avgAttackerDamage: Math.round(avgAttackerDamage * 10) / 10,
		avgDefenderDamage: Math.round(avgDefenderDamage * 10) / 10,
		roundsToAttackerWin: roundsToAttackerWin == null ? null : Math.round(roundsToAttackerWin * 10) / 10,
		roundsToDefenderWin: roundsToDefenderWin == null ? null : Math.round(roundsToDefenderWin * 10) / 10,
		projectedWinner,
		roundsRemaining,
		lead,
		confidence,
		turningPoint
	};
}
