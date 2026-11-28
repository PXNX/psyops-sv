// One icon per armament good, shared by cards, the trade tape and the licence desk.
import type { Component } from "svelte";
import type { ArmamentGood } from "#lib/config/game/armaments.config.js";
import IconTarget from "~icons/fluent/target-20-regular";
import IconBox from "~icons/fluent/box-20-regular";
import IconFire from "~icons/fluent/fire-20-regular";
import IconFlash from "~icons/fluent/flash-20-regular";
import IconTruck from "~icons/fluent/vehicle-truck-20-regular";

export const GOOD_ICON: Record<ArmamentGood, Component> = {
	rifles: IconTarget,
	ammunition: IconBox,
	artillery: IconFire,
	explosives: IconFlash,
	vehicles: IconTruck
};
