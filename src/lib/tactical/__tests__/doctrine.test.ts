import { describe, expect, it } from "@rstest/core";
import {
	APP6_ECHELON_CODES,
	ATP_ROUTE_STATUS,
	BRIDGE_MLC_THRESHOLDS,
	DEFAULT_SOP,
	MARCH_SPEEDS_KPH,
	MOVEMENT_CREDIT_UNIT_MIN,
	PASS_TIME_GAP_MIN,
	WEGO_ORDERS,
	analyzeAfterAction,
	assessGapCrossing,
	buildSidc,
	commandCycleMinutes,
	defaultVehicleCount,
	mlcRouteStatus,
	orderEffects,
	passTimeMinutes,
	planMarch,
	roadSpaceKm,
	sopFromStance,
	unitSymbology,
	type AarInput,
	type AarUnitInput,
	type SymbologyFields,
	type WeGoOrder
} from "../doctrine";

describe("doctrine symbology (APP-6 / MIL-STD-2525 shaped)", () => {
	const baseFields: SymbologyFields = {
		affiliation: "hostile",
		symbolSet: "land_unit",
		echelon: "battalion",
		status: "present",
		functionId: "INF",
		modifiers: ["ATK", "ADV"]
	};

	it("builds deterministic 30-character alphanumeric SIDCs", () => {
		const a = buildSidc(baseFields);
		const b = buildSidc({ ...baseFields, modifiers: [...(baseFields.modifiers ?? [])] });
		expect(a).toBe(b);
		expect(a).toHaveLength(30);
		expect(a).toMatch(/^[A-Z0-9]{30}$/);
	});

	it("encodes fields in the documented positions", () => {
		const sidc = buildSidc(baseFields);
		expect(sidc.slice(0, 5)).toBe("10HLP");
		expect(sidc.slice(5, 13)).toBe("INFXXXXX");
		expect(sidc[13]).toBe("E");
		expect(sidc.slice(14)).toBe("ATK0ADV" + "X".repeat(9));
		expect(APP6_ECHELON_CODES).toEqual({
			team: "A",
			squad: "B",
			platoon: "C",
			company: "D",
			battalion: "E",
			regiment: "F",
			brigade: "G",
			division: "H",
			corps: "I",
			army: "J"
		});
	});

	it("sanitizes function ids and modifiers and truncates fixed fields", () => {
		const friend = buildSidc({
			...baseFields,
			affiliation: "friend",
			status: "destroyed",
			echelon: "army",
			functionId: "air-defence!",
			modifiers: ["a b", "x/y", ""]
		});
		expect(friend.slice(2, 5)).toBe("FLD");
		expect(friend[13]).toBe("J");
		expect(friend.slice(5, 13)).toBe("AIRDEFEN");
		expect(friend.slice(14)).toBe("AB0XY" + "X".repeat(11));
		expect(friend).toMatch(/^[A-Z0-9]{30}$/);

		const truncated = buildSidc({
			...baseFields,
			functionId: "LongFunctionId123",
			modifiers: ["ABCDEFGHIJKLMNOPQRSTUV"]
		});
		expect(truncated.slice(5, 13)).toBe("LONGFUNC");
		expect(truncated.slice(14)).toBe("ABCDEFGHIJKLMNOP");
		expect(truncated).toHaveLength(30);

		const empty = buildSidc({ ...baseFields, functionId: "", modifiers: [] });
		expect(empty.slice(5, 13)).toBe("XXXXXXXX");
		expect(empty.slice(14)).toBe("X".repeat(16));
	});

	it("maps battle-unit fields into symbology fields", () => {
		const armor = unitSymbology({
			side: "attacker",
			unitType: "armor",
			meta: { symbol: "armor", short: "ARM" },
			echelon: "II",
			destroyed: false,
			posture: "attack",
			tags: ["ADV"],
			strengthPct: 100
		});
		expect(armor).toMatchObject({
			affiliation: "hostile",
			symbolSet: "land_unit",
			echelon: "battalion",
			status: "present_fully",
			functionId: "ARM"
		});
		expect(armor.modifiers).toEqual(["ATK", "ADV"]);
		expect(buildSidc(armor)).toHaveLength(30);

		const dead = unitSymbology({
			side: "defender",
			meta: { symbol: "infantry" },
			echelon: "I",
			destroyed: true,
			posture: "defend",
			tags: ["DEST"],
			strengthPct: 0
		});
		expect(dead).toMatchObject({
			affiliation: "friend",
			echelon: "company",
			status: "destroyed",
			functionId: "INF"
		});
		expect(buildSidc(dead)[4]).toBe("D");

		const air = unitSymbology({
			side: "defender",
			kind: "airgroup",
			unitType: "fighter_squadron",
			meta: { symbol: "air" },
			echelon: "X",
			posture: "screen",
			strengthPct: 70
		});
		expect(air).toMatchObject({
			affiliation: "friend",
			symbolSet: "air",
			echelon: "brigade",
			status: "present",
			functionId: "AIR"
		});
		expect(air.modifiers).toContain("SCR");

		const fallback = unitSymbology({ side: "attacker", unitType: "engineer", posture: "march", strengthPct: 50 });
		expect(fallback.functionId).toBe("ENG");
		expect(fallback.modifiers).toContain("MAR");
	});
});

describe("doctrine march planning (ATP 4-16 inspired)", () => {
	it("matches the ATP 4-16 road space and pass time example", () => {
		expect(roadSpaceKm(126)).toBeCloseTo(10.5, 6);
		expect(roadSpaceKm(126, 12, [{ count: 6, gapMin: PASS_TIME_GAP_MIN, speedKph: 24 }])).toBeCloseTo(14.5, 6);
		expect(roadSpaceKm(126, 12, [{ count: 1, gapMin: 2, speedKph: 24 }])).toBeCloseTo(10.5, 6);
		expect(roadSpaceKm(-5)).toBe(0);
		expect(passTimeMinutes(14.5, 24)).toBeCloseTo(36.25, 6);
		expect(passTimeMinutes(0, 24)).toBe(0);
		expect(passTimeMinutes(14.5, 0)).toBe(0);
	});

	it("exposes planning constants and MLC thresholds", () => {
		expect(MARCH_SPEEDS_KPH.motorway).toEqual({ day: 48, night: 32 });
		expect(MARCH_SPEEDS_KPH.trunk).toEqual({ day: 40, night: 26 });
		expect(MARCH_SPEEDS_KPH.primary).toEqual({ day: 32, night: 22 });
		expect(MARCH_SPEEDS_KPH.secondary).toEqual({ day: 24, night: 16 });
		expect(MARCH_SPEEDS_KPH.crossCountry).toEqual({ day: 12, night: 8 });
		expect(PASS_TIME_GAP_MIN).toBe(2);
		expect(MOVEMENT_CREDIT_UNIT_MIN).toBe(60);
		expect(BRIDGE_MLC_THRESHOLDS).toMatchObject({
			greenOver: 100,
			amberMin: 25,
			amberMax: 100,
			redMin: 4,
			redMax: 24,
			blackUnder: 4
		});
		expect(mlcRouteStatus(101)).toBe("green");
		expect(mlcRouteStatus(100)).toBe("amber");
		expect(mlcRouteStatus(25)).toBe("amber");
		expect(mlcRouteStatus(24)).toBe("red");
		expect(mlcRouteStatus(4)).toBe("red");
		expect(mlcRouteStatus(3.9)).toBe("black");
		for (const status of ["green", "amber", "red", "black"] as const) {
			expect(ATP_ROUTE_STATUS[status].label).toBe(status.toUpperCase());
		}
	});

	it("derives default vehicle counts from combat width", () => {
		expect(defaultVehicleCount(4)).toBe(16);
		expect(defaultVehicleCount(0)).toBe(2);
		expect(defaultVehicleCount(100)).toBe(200);
		const light = planMarch({
			routeKm: 30,
			roadClass: "motorway",
			combatWidth: 4,
			weather: "clear",
			threatLevel: "low"
		});
		const heavy = planMarch({
			routeKm: 30,
			roadClass: "motorway",
			combatWidth: 8,
			weather: "clear",
			threatLevel: "low"
		});
		expect(heavy.roadSpaceKm).toBeGreaterThan(light.roadSpaceKm);
		expect(light.roadSpaceKm).toBeCloseTo(16 / 12, 2);
		const explicit = planMarch({
			routeKm: 30,
			roadClass: "motorway",
			combatWidth: 4,
			vehicleCount: 12,
			weather: "clear"
		});
		expect(explicit.roadSpaceKm).toBeCloseTo(1, 2);
	});

	it("classifies clear routes as green or amber", () => {
		const green = planMarch({ routeKm: 30, roadClass: "motorway", weather: "clear", night: false, threatLevel: "low" });
		expect(green.routeStatus).toBe("green");
		expect(green.speedKph).toBe(48);
		expect(green.statusReasons.length).toBeGreaterThan(0);

		const rain = planMarch({ routeKm: 30, roadClass: "motorway", weather: "rain", threatLevel: "low" });
		expect(rain.routeStatus).toBe("amber");
		expect(rain.speedKph).toBeLessThan(green.speedKph);
		expect(rain.statusReasons.join(" ").toLowerCase()).toContain("weather");

		const night = planMarch({ routeKm: 30, roadClass: "motorway", weather: "clear", night: true });
		expect(night.routeStatus).toBe("amber");
		expect(night.speedKph).toBe(32);

		const fog = planMarch({ routeKm: 30, roadClass: "trunk", weather: "fog" });
		expect(fog.routeStatus).toBe("amber");
		const snow = planMarch({ routeKm: 30, roadClass: "trunk", weather: "snow" });
		expect(snow.routeStatus).toBe("red");
	});

	it("escalates high threat and combined factors", () => {
		const red = planMarch({ routeKm: 20, roadClass: "motorway", weather: "clear", threatLevel: "high" });
		expect(red.routeStatus).toBe("red");
		const black = planMarch({
			routeKm: 20,
			roadClass: "motorway",
			weather: "clear",
			night: true,
			threatLevel: "high"
		});
		expect(black.routeStatus).toBe("black");
		const medium = planMarch({ routeKm: 20, roadClass: "motorway", weather: "clear", threatLevel: "medium" });
		expect(medium.routeStatus).toBe("amber");
	});

	it("applies bridge MLC thresholds to route status", () => {
		const base = {
			routeKm: 20,
			roadClass: "motorway" as const,
			weather: "clear" as const,
			threatLevel: "low" as const
		};
		expect(planMarch({ ...base, bridgeCapacityMlc: 101 }).routeStatus).toBe("green");
		expect(planMarch({ ...base, bridgeCapacityMlc: 100 }).routeStatus).toBe("amber");
		expect(planMarch({ ...base, bridgeCapacityMlc: 25 }).routeStatus).toBe("amber");
		expect(planMarch({ ...base, bridgeCapacityMlc: 24 }).routeStatus).toBe("red");
		expect(planMarch({ ...base, bridgeCapacityMlc: 4 }).routeStatus).toBe("red");
		const black = planMarch({ ...base, bridgeCapacityMlc: 3 });
		expect(black.routeStatus).toBe("black");
		expect(black.statusReasons.join(" ").toLowerCase()).toContain("mlc");
	});

	it("handles river crossings, engineers and terrain effects", () => {
		const base = { routeKm: 20, roadClass: "primary" as const, weather: "clear" as const, threatLevel: "low" as const };
		const uncrossable = planMarch({ ...base, riverCrossings: 1 });
		expect(uncrossable.routeStatus).toBe("black");
		expect(uncrossable.crossings).toBe(1);
		expect(uncrossable.statusReasons.join(" ").toLowerCase()).toContain("river");

		const withEngineer = planMarch({ ...base, riverCrossings: 1, engineerSupport: true });
		expect(withEngineer.routeStatus).toBe("amber");
		expect(withEngineer.etaMinutes).toBeGreaterThan(planMarch(base).etaMinutes);

		const bridged = planMarch({ ...base, riverCrossings: 1, bridgeCapacityMlc: 120 });
		expect(bridged.routeStatus).toBe("green");
		const bridgedAmber = planMarch({ ...base, riverCrossings: 1, bridgeCapacityMlc: 60 });
		expect(bridgedAmber.routeStatus).toBe("amber");
		const twoCrossings = planMarch({ ...base, riverCrossings: 2, bridgeCapacityMlc: 120 });
		expect(twoCrossings.routeStatus).toBe("amber");

		const water = planMarch({ ...base, terrainClass: "water" });
		expect(water.routeStatus).toBe("red");
		const waterWithEngineer = planMarch({ ...base, terrainClass: "water", engineerSupport: true });
		expect(waterWithEngineer.routeStatus).toBe("amber");
		const slow = planMarch({ ...base, terrainClass: "slow" });
		expect(slow.routeStatus).toBe("amber");
		expect(slow.speedKph).toBeLessThan(planMarch(base).speedKph);
	});

	it("handles route edge cases, checkpoints and movement credit", () => {
		for (const routeKm of [0, -5, Number.NaN]) {
			const zero = planMarch({ routeKm });
			expect(zero).toEqual({
				roadSpaceKm: 0,
				passTimeMin: 0,
				movementCreditMin: 0,
				etaMinutes: 0,
				routeStatus: "amber",
				statusReasons: ["Route length is zero; no march can be planned."],
				checkpoints: [],
				speedKph: 0,
				crossings: 0
			});
		}

		const short = planMarch({ routeKm: 12, roadClass: "secondary", weather: "clear" });
		expect(short.routeStatus).toBe("green");
		expect(short.checkpoints[0]).toMatchObject({ atKm: 0, kind: "start" });
		expect(short.checkpoints[short.checkpoints.length - 1]).toMatchObject({ atKm: 12, kind: "release" });
		expect(short.checkpoints.some((point) => point.kind === "halt")).toBe(false);
		expect(short.checkpoints.some((point) => point.kind === "checkpoint")).toBe(true);
		expect(short.checkpoints.length).toBeLessThanOrEqual(6);
		for (let i = 1; i < short.checkpoints.length; i++) {
			expect(short.checkpoints[i]!.atKm).toBeGreaterThanOrEqual(short.checkpoints[i - 1]!.atKm);
		}

		const long = planMarch({ routeKm: 25, roadClass: "trunk", weather: "clear" });
		const halt = long.checkpoints.find((point) => point.kind === "halt");
		expect(halt).toBeDefined();
		expect(halt!.atKm).toBeCloseTo(12.5, 1);
		expect(long.checkpoints.length).toBeLessThanOrEqual(6);
		expect(long.checkpoints[long.checkpoints.length - 1]!.atKm).toBe(25);

		const veryLong = planMarch({ routeKm: 100, roadClass: "trunk", weather: "clear" });
		expect(veryLong.checkpoints.length).toBeLessThanOrEqual(6);
		expect(veryLong.checkpoints.some((point) => point.kind === "halt")).toBe(true);
		expect(veryLong.checkpoints[veryLong.checkpoints.length - 1]!.kind).toBe("release");
		const sortedPositions = [...veryLong.checkpoints.map((point) => point.atKm)].sort((a, b) => a - b);
		expect(veryLong.checkpoints.map((point) => point.atKm)).toEqual(sortedPositions);

		const slowColumn = planMarch({
			routeKm: 40,
			roadClass: "secondary",
			weather: "snow",
			night: true,
			threatLevel: "low",
			vehicleCount: 200,
			combatWidth: 8,
			riverCrossings: 1,
			engineerSupport: true
		});
		expect(slowColumn.movementCreditMin % MOVEMENT_CREDIT_UNIT_MIN).toBe(0);
		expect(slowColumn.movementCreditMin).toBeGreaterThanOrEqual(MOVEMENT_CREDIT_UNIT_MIN);
		expect(slowColumn.movementCreditMin).toBeGreaterThanOrEqual(slowColumn.passTimeMin);
		expect(Number.isFinite(slowColumn.etaMinutes)).toBe(true);
		expect(Number.isFinite(slowColumn.passTimeMin)).toBe(true);
	});
});

describe("doctrine gap crossing assessment (FM 3-34 inspired)", () => {
	it("uses an existing bridge with no engineer requirement", () => {
		const result = assessGapCrossing({
			riverWidthKm: 0.5,
			bridgeAvailable: true,
			terrain: "clear",
			threatLevel: "low"
		});
		expect(result.method).toBe("bridge");
		expect(result.engineerNeeded).toBe(false);
		expect(result.risk).toBe("low");
		expect(result.crossingTimeMin).toBeGreaterThan(0);
		expect(result.bridgeheadRadiusKm).toBeGreaterThan(0);
		expect(result.notes.join(" ")).toMatch(/FM 3-34/);
		expect(result.notes.join(" ").toLowerCase()).toContain("bridgehead");
	});

	it("selects deliberate, hasty, ford, assault boat, bypass and not_crossable deterministically", () => {
		const deliberate = assessGapCrossing({ riverWidthKm: 0.8, bridgingAssets: "deliberate" });
		expect(deliberate.method).toBe("bridge");
		expect(deliberate.engineerNeeded).toBe(true);
		expect(assessGapCrossing({ riverWidthKm: 2, bridgingAssets: "deliberate" }).method).toBe("not_crossable");

		expect(assessGapCrossing({ riverWidthKm: 0.2, bridgingAssets: "hasty", terrain: "clear" }).method).toBe("bridge");
		expect(assessGapCrossing({ riverWidthKm: 0.6, bridgingAssets: "hasty", terrain: "clear" }).method).toBe(
			"assault_boat"
		);
		expect(assessGapCrossing({ riverWidthKm: 0.9, bridgingAssets: "hasty", terrain: "clear" }).method).toBe("bypass");
		expect(assessGapCrossing({ riverWidthKm: 1.4, bridgingAssets: "hasty", terrain: "clear" }).method).toBe(
			"not_crossable"
		);

		const ford = assessGapCrossing({ riverWidthKm: 0.1, terrain: "clear" });
		expect(ford.method).toBe("ford");
		expect(ford.engineerNeeded).toBe(false);
		expect(ford.risk).toBe("low");
		expect(ford.bridgeheadRadiusKm).toBeGreaterThan(0);
		expect(ford.crossingTimeMin).toBeGreaterThan(0);
		expect(ford.notes.join(" ")).toMatch(/FM 3-34/);
		expect(assessGapCrossing({ riverWidthKm: 0.1, terrain: "urban" }).method).toBe("bypass");

		const boat = assessGapCrossing({ riverWidthKm: 0.5, terrain: "clear", engineerSupport: true });
		expect(boat.method).toBe("assault_boat");
		expect(boat.engineerNeeded).toBe(true);
		expect(boat.risk).toBe("medium");

		const bypass = assessGapCrossing({ riverWidthKm: 0.6, terrain: "clear" });
		expect(bypass.method).toBe("bypass");
		expect(bypass.bridgeheadRadiusKm).toBe(0);
		expect(bypass.risk).toBe("low");
		expect(bypass.crossingTimeMin).toBeGreaterThan(0);
		expect(bypass.notes.join(" ")).toMatch(/FM 3-34/);

		const notCrossable = assessGapCrossing({ riverWidthKm: 1.5, terrain: "clear" });
		expect(notCrossable.method).toBe("not_crossable");
		expect(notCrossable.risk).toBe("high");
		expect(notCrossable.crossingTimeMin).toBe(0);
		expect(notCrossable.bridgeheadRadiusKm).toBe(0);
		expect(notCrossable.engineerNeeded).toBe(true);
		expect(notCrossable.notes.join(" ")).toMatch(/FM 3-34/);
	});

	it("scales bridgehead radius with width and threat, and handles dry gaps", () => {
		const narrowLow = assessGapCrossing({ riverWidthKm: 0.3, bridgeAvailable: true, threatLevel: "low" });
		const wideLow = assessGapCrossing({ riverWidthKm: 0.8, bridgeAvailable: true, threatLevel: "low" });
		const wideHigh = assessGapCrossing({ riverWidthKm: 0.8, bridgeAvailable: true, threatLevel: "high" });
		expect(wideLow.bridgeheadRadiusKm).toBeGreaterThan(narrowLow.bridgeheadRadiusKm);
		expect(wideHigh.bridgeheadRadiusKm).toBeGreaterThan(wideLow.bridgeheadRadiusKm);
		expect(wideHigh.risk).toBe("medium");
		expect(wideHigh.crossingTimeMin).toBeGreaterThan(wideLow.crossingTimeMin);

		const dry = assessGapCrossing({ riverWidthKm: 0 });
		expect(dry).toMatchObject({
			method: "ford",
			crossingTimeMin: 0,
			bridgeheadRadiusKm: 0,
			engineerNeeded: false,
			risk: "low"
		});

		const highBoat = assessGapCrossing({ riverWidthKm: 0.5, engineerSupport: true, threatLevel: "high" });
		expect(highBoat.risk).toBe("high");
	});
});

describe("doctrine WEGO command cycle, SOP and orders", () => {
	it("exposes metadata for every order and deterministic effects", () => {
		const orders: WeGoOrder[] = [
			"assault",
			"move_deliberate",
			"move_hasty",
			"screen",
			"hold",
			"rest_resupply",
			"hunt",
			"withdraw",
			"fallback"
		];
		for (const id of orders) {
			const meta = WEGO_ORDERS[id];
			expect(meta.id).toBe(id);
			expect(meta.label.length).toBeGreaterThan(0);
			expect(meta.short.length).toBeGreaterThan(0);
			expect(meta.description.length).toBeGreaterThan(0);
			expect(meta.postureHint.length).toBeGreaterThan(0);
			const effects = orderEffects(id);
			expect(effects.speedFactor).toBe(meta.speedFactor);
			for (const value of Object.values(effects)) expect(Number.isFinite(value)).toBe(true);
		}
		expect(orderEffects("hold").speedFactor).toBe(0);
		expect(orderEffects("rest_resupply").speedFactor).toBe(0);
		expect(orderEffects("rest_resupply").fatigueRisk).toBe(0);
		expect(orderEffects("assault").fireFactor).toBeGreaterThan(orderEffects("hold").fireFactor);
		expect(orderEffects("hold").defenseFactor).toBeGreaterThan(orderEffects("move_hasty").defenseFactor);
	});

	it("computes deterministic 20..60 minute command cycles with side variation", () => {
		const a = commandCycleMinutes("attacker", 3, 42);
		const b = commandCycleMinutes("attacker", 3, 42);
		expect(a).toBe(b);
		expect(Number.isInteger(a)).toBe(true);
		expect(a).toBeGreaterThanOrEqual(20);
		expect(a).toBeLessThanOrEqual(60);
		for (let seed = 0; seed < 40; seed++) {
			for (let turn = 0; turn < 12; turn++) {
				for (const side of ["attacker", "defender"] as const) {
					const cycle = commandCycleMinutes(side, turn, seed);
					expect(Number.isInteger(cycle)).toBe(true);
					expect(cycle).toBeGreaterThanOrEqual(20);
					expect(cycle).toBeLessThanOrEqual(60);
				}
			}
		}
		expect(commandCycleMinutes("attacker", 3, 42, 1000)).toBe(60);
		expect(commandCycleMinutes("attacker", 3, 42, 0)).toBe(20);
		let sideDifferences = 0;
		for (let seed = 0; seed < 20; seed++) {
			if (commandCycleMinutes("attacker", 2, seed) !== commandCycleMinutes("defender", 2, seed)) sideDifferences++;
		}
		expect(sideDifferences).toBeGreaterThan(0);
		const attackerCycles = new Set<number>();
		const defenderCycles = new Set<number>();
		for (let seed = 0; seed < 20; seed++) {
			attackerCycles.add(commandCycleMinutes("attacker", 2, seed));
			defenderCycles.add(commandCycleMinutes("defender", 2, seed));
		}
		expect(attackerCycles.size).toBeGreaterThan(1);
		expect(defenderCycles.size).toBeGreaterThan(1);
	});

	it("derives SOP profiles from stances and provides defaults", () => {
		for (const stance of ["do_or_die", "substantial", "moderate", "minimal"] as const) {
			const profile = sopFromStance(stance);
			expect(profile.stance).toBe(stance);
			expect(profile.fireDisciplineKm).toBeGreaterThan(0);
			expect(["low", "medium", "high"]).toContain(profile.acceptLosses);
		}
		const aggressive = sopFromStance("do_or_die");
		const moderate = sopFromStance("moderate");
		const minimal = sopFromStance("minimal");
		expect(aggressive.acceptLosses).toBe("high");
		expect(moderate.acceptLosses).toBe("medium");
		expect(minimal.acceptLosses).toBe("low");
		expect(aggressive.relocateAfterFire).toBe(false);
		expect(moderate.relocateAfterFire).toBe(true);
		expect(minimal.avoidNbc).toBe(true);
		expect(aggressive.avoidNbc).toBe(false);
		expect(minimal.fireDisciplineKm).toBeGreaterThan(aggressive.fireDisciplineKm);
		expect(DEFAULT_SOP.attacker.stance).toBe("substantial");
		expect(DEFAULT_SOP.defender.stance).toBe("moderate");
		const copy = sopFromStance("moderate");
		copy.avoidNbc = false;
		expect(sopFromStance("moderate").avoidNbc).toBe(true);
	});
});

describe("doctrine after-action learning points", () => {
	const unit = (overrides: Partial<AarUnitInput> = {}): AarUnitInput => ({
		name: "1st Battalion",
		side: "attacker",
		posture: "attack",
		strengthPct: 100,
		organization: 85,
		supply: 80,
		stackCount: 1,
		crowded: false,
		terrain: "clear",
		clippedByRiver: false,
		attack: 40,
		defense: 30,
		...overrides
	});

	const emptyAar = (): AarInput => ({
		units: [],
		objectives: [],
		casualtyCounts: { attacker: 0, defender: 0 },
		ground: { attacker: 0, defender: 0, neutral: 0 },
		rounds: []
	});

	it("returns an info observation for empty input and no-friction input", () => {
		const empty = analyzeAfterAction(emptyAar());
		expect(empty).toHaveLength(1);
		expect(empty[0]!.severity).toBe("info");
		expect(empty[0]!.id).toBe("no_data");

		const quiet = analyzeAfterAction({ ...emptyAar(), units: [unit()] });
		expect(quiet.length).toBeGreaterThanOrEqual(1);
		expect(quiet.every((observation) => observation.severity === "info")).toBe(true);
		expect(quiet[0]!.id).toBe("steady_state");
	});

	it("flags crowding, low organization, low supply and river-clipped positions", () => {
		const input: AarInput = {
			...emptyAar(),
			units: [
				unit({ name: "Stack Alpha", crowded: true, stackCount: 3, organization: 15, supply: 10, clippedByRiver: true }),
				unit({ name: "Stack Beta", crowded: true, stackCount: 2 })
			]
		};
		const observations = analyzeAfterAction(input);
		const byId = new Map(observations.map((observation) => [observation.id, observation]));
		expect(byId.get("crowding")?.severity).toBe("critical");
		expect(byId.get("low_organization")?.severity).toBe("critical");
		expect(byId.get("low_supply")?.severity).toBe("critical");
		expect(byId.get("river_clipped")?.severity).toBe("warn");
		expect(byId.get("river_clipped")?.detail.toLowerCase()).toContain("gap crossing");
		expect(byId.get("recommendations")?.detail.toLowerCase()).toContain("mutual support");
		expect(byId.get("recommendations")?.detail.toLowerCase()).toContain("reconstitute");
		expect(byId.get("recommendations")?.detail.toLowerCase()).toContain("river crossing");
		expect(observations.length).toBeLessThanOrEqual(8);
	});

	it("flags undefended objectives, engagement imbalance and the most one-sided round", () => {
		const input: AarInput = {
			...emptyAar(),
			objectives: [
				{ name: "Bridge City", owner: "neutral", points: 60 },
				{ name: "Old Mill", owner: "neutral", points: 20 },
				{ name: "Hill Radar", owner: "defender", points: 15 }
			],
			rounds: [
				{ number: 2, attackerDamage: 5, defenderDamage: 5, attackersEngaged: 2, defendersEngaged: 1 },
				{ number: 1, attackerDamage: 40, defenderDamage: 2, attackersEngaged: 4, defendersEngaged: 1 }
			]
		};
		const observations = analyzeAfterAction(input);
		const byId = new Map(observations.map((observation) => [observation.id, observation]));
		expect(byId.get("undefended_objectives")?.severity).toBe("critical");
		expect(byId.get("undefended_objectives")?.detail).toContain("Bridge City");
		expect(byId.get("engagement_imbalance")?.severity).toBe("critical");
		expect(byId.get("one_sided_round")?.detail).toContain("Round 1");
		expect(byId.get("one_sided_round")?.severity).toBe("warn");
		expect(byId.get("ground_share")).toBeUndefined();
	});

	it("summarises casualties and ground share and sorts/caps observations", () => {
		const input: AarInput = {
			units: [
				unit({ name: "Crowded A", crowded: true, stackCount: 3, organization: 10, supply: 10, clippedByRiver: true }),
				unit({ name: "Crowded B", crowded: true, stackCount: 3, clippedByRiver: true }),
				unit({ name: "Crowded C", crowded: true, stackCount: 3, clippedByRiver: true })
			],
			objectives: [
				{ name: "City", owner: "neutral", points: 60 },
				{ name: "Town", owner: "neutral", points: 35 }
			],
			casualtyCounts: { attacker: 1, defender: 9 },
			ground: { attacker: 10, defender: 15, neutral: 75 },
			rounds: [
				{ number: 1, attackerDamage: 50, defenderDamage: 2, attackersEngaged: 5, defendersEngaged: 1 },
				{ number: 2, attackerDamage: 40, defenderDamage: 3, attackersEngaged: 4, defendersEngaged: 0 }
			]
		};
		const first = analyzeAfterAction(input);
		const second = analyzeAfterAction(input);
		expect(first).toEqual(second);
		expect(first.length).toBeLessThanOrEqual(8);
		const rank: Record<string, number> = { critical: 0, warn: 1, info: 2 };
		for (let i = 1; i < first.length; i++) {
			const prev = first[i - 1]!;
			const current = first[i]!;
			const ordered =
				rank[prev.severity]! < rank[current.severity]! || (prev.severity === current.severity && prev.id <= current.id);
			expect(ordered).toBe(true);
		}
		const byId = new Map(first.map((observation) => [observation.id, observation]));
		expect(byId.get("casualty_ratio")?.severity).toBe("critical");
		expect(byId.get("ground_share")?.severity).toBe("warn");
		expect(byId.get("ground_share")?.detail.toLowerCase()).toContain("75%");
	});
});
