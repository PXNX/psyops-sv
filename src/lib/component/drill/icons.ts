import type { Component } from "svelte";
import FluentKey from "~icons/fluent/key-20-filled";
import FluentTarget from "~icons/fluent/target-arrow-20-filled";
import FluentFire from "~icons/fluent/fire-20-filled";
import FluentPulse from "~icons/fluent/pulse-20-filled";
import FluentTruck from "~icons/fluent/vehicle-truck-20-filled";
import FluentCamera from "~icons/fluent/camera-20-filled";
import FluentKeyboard from "~icons/fluent/keyboard-20-filled";
import type { DrillId } from "#lib/config/index.js";

export const DRILL_ICONS: Record<DrillId, Component> = {
	cipher: FluentKey,
	range: FluentTarget,
	press: FluentFire,
	signal: FluentPulse,
	convoy: FluentTruck,
	recon: FluentCamera,
	wire: FluentKeyboard
};
