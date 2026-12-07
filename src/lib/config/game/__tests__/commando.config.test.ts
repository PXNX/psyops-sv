import { describe, expect, it } from "@rstest/core";
import {
	COMMANDO,
	commandoEventKind,
	commandoOdds,
	commandoRangeOk,
	isCommandoMission,
	raidLoot,
	rollCommandoMission
} from "../commando.config.js";

const base = {
	garrison: 0,
	radar: 0,
	fortifications: 0,
	experience: 0,
	health: 100,
	unitType: "commando",
	atWar: false
};

const seq =
	(...xs: number[]) =>
	() =>
		xs.shift() ?? 0.5;

describe("commando odds", () => {
	it("improves with experience and worsens with a garrison, radar and forts", () => {
		const green = commandoOdds("sabotage", base);
		const veteran = commandoOdds("sabotage", { ...base, experience: 100 });
		expect(veteran.success).toBeGreaterThan(green.success);
		expect(veteran.detection).toBeLessThan(green.detection);
		expect(veteran.loss).toBeLessThan(green.loss);

		const defended = commandoOdds("sabotage", { ...base, garrison: 10, radar: 3, fortifications: 5 });
		expect(defended.success).toBeLessThan(green.success);
		expect(defended.detection).toBeGreaterThan(green.detection);
		expect(defended.loss).toBeGreaterThan(green.loss);
		expect(defended.factors.length).toBeGreaterThan(green.factors.length);
	});

	it("keeps every chance inside its band", () => {
		const hopeless = commandoOdds("decapitation", {
			...base,
			garrison: 999,
			radar: 99,
			fortifications: 99,
			health: 1,
			unitType: "paratrooper"
		});
		expect(hopeless.success).toBeGreaterThanOrEqual(COMMANDO.SUCCESS_MIN);
		expect(hopeless.success).toBeLessThanOrEqual(COMMANDO.SUCCESS_MAX);
		expect(hopeless.detection).toBeLessThanOrEqual(COMMANDO.DETECTION_MAX);
		expect(hopeless.loss).toBeLessThanOrEqual(COMMANDO.LOSS_MAX);

		const easy = commandoOdds("supply_raid", { ...base, experience: 100, atWar: true });
		expect(easy.success).toBeLessThanOrEqual(COMMANDO.SUCCESS_MAX);
		expect(easy.detection).toBeGreaterThanOrEqual(COMMANDO.DETECTION_MIN);
	});

	it("charges a paratrooper team more than a Kommandoeinheit", () => {
		const commando = commandoOdds("sabotage", base);
		const para = commandoOdds("sabotage", { ...base, unitType: "paratrooper" });
		expect(para.success).toBeLessThan(commando.success);
	});

	it("adds peacetime attribution on top of wartime odds", () => {
		const peace = commandoOdds("sabotage", base);
		const war = commandoOdds("sabotage", { ...base, atWar: true });
		expect(peace.attribution).toBeGreaterThan(war.attribution);
	});
});

describe("mission rules", () => {
	it("keeps raids inside their hop limit", () => {
		expect(commandoRangeOk(1, "decapitation")).toBe(true);
		expect(commandoRangeOk(2, "decapitation")).toBe(false);
		expect(commandoRangeOk(2, "sabotage")).toBe(true);
		expect(commandoRangeOk(3, "sabotage")).toBe(false);
		expect(commandoRangeOk(0, "sabotage")).toBe(false);
		expect(commandoRangeOk(null, "sabotage")).toBe(false);
	});

	it("names and recognises its log kinds", () => {
		expect(commandoEventKind("sabotage")).toBe("commando_sabotage");
		expect(isCommandoMission("sabotage")).toBe(true);
		expect(isCommandoMission("nonsense")).toBe(false);
	});

	it("caps the ammunition a supply raid carries off", () => {
		expect(raidLoot(120)).toBe(120);
		expect(raidLoot(COMMANDO.LOOT_AMMUNITION + 100)).toBe(COMMANDO.LOOT_AMMUNITION);
		expect(raidLoot(-5)).toBe(0);
	});
});

describe("mission roll", () => {
	const odds = { success: 0.5, detection: 0.5, attribution: 0.5, loss: 0.5 };

	it("resolves a success unnoticed", () => {
		const roll = rollCommandoMission(odds, seq(0.1, 0.9, 0.9, 0.9, 0.9));
		expect(roll).toEqual({ success: true, detected: false, attributed: false, lost: false, mauled: false });
	});

	it("loses the team on a failed, detected raid", () => {
		const roll = rollCommandoMission(odds, seq(0.9, 0.1, 0.1, 0.1, 0.9));
		expect(roll).toMatchObject({ success: false, detected: true, attributed: true, lost: true, mauled: false });
	});

	it("mauls a failed team that is not lost", () => {
		const roll = rollCommandoMission(odds, seq(0.9, 0.9, 0.9, 0.9, 0.1));
		expect(roll).toMatchObject({ success: false, lost: false, mauled: true });
	});
});
