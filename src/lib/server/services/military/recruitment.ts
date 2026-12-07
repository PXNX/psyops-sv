// src/lib/server/services/military/recruitment.ts
// Which templates the drill yard may raise into military units. Sea units are
// hulls, not battalions: they are ordered at a dock from the Navy console
// (fleet.ts, orderShip), so both the training action and premium automation
// share this gate instead of each re-implementing it.
import type { MilitaryUnitTemplate } from "#lib/config/index.js";

/** Shown when someone tries to raise a sea unit through the drill yard. */
export const SEA_UNIT_ORDER_HINT =
	"Sea units are built by the navy: order ships at a dock in a coastal port from the Navy tab of this page.";

/** Whether the drill yard may raise this template. Ships come from docks, not recruits. */
export function isDrillYardUnit(template: Pick<MilitaryUnitTemplate, "domain">): boolean {
	return template.domain !== "sea";
}
