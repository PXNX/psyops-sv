import { browser } from "$app/env";
import { themes } from "#lib/themes.js";
import { isTimeFormat, type TimeFormat } from "#lib/utils/game-time.js";

const ONE_YEAR = 60 * 60 * 24 * 365;

function persistCookie(name: string, value: string) {
	if (!browser) return;
	document.cookie = `${name}=${value}; max-age=${ONE_YEAR}; path=/; SameSite=Lax`;
}

class Settings {
	theme = $state("dark");
	loadImages = $state(true);
	/** Absolute moments read on the real clock or on the game calendar. */
	timeFormat = $state<TimeFormat>("real");
	/** Scenes and tickers that keep moving by themselves. Off for reduced motion. */
	ambient = $state(true);

	setTheme(theme: string) {
		if (!themes.includes(theme)) return;
		this.theme = theme;
		if (browser) {
			window.localStorage.setItem("theme", theme);
			persistCookie("theme", theme);
		}
	}

	setLoadImages(value: boolean) {
		this.loadImages = value;
		if (browser) {
			window.localStorage.setItem("loadImages", value.toString());
			persistCookie("loadImages", value.toString());
		}
	}

	setTimeFormat(value: TimeFormat) {
		if (!isTimeFormat(value)) return;
		this.timeFormat = value;
		if (browser) {
			window.localStorage.setItem("timeFormat", value);
			persistCookie("timeFormat", value);
		}
	}

	setAmbient(value: boolean) {
		this.ambient = value;
		if (browser) window.localStorage.setItem("ambient", value ? "1" : "0");
	}

	/** This choice belongs to the device, so it is never sent to the server. */
	hydrateAmbient() {
		if (!browser) return;
		const stored = window.localStorage.getItem("ambient");
		this.ambient = stored === null ? !matchMedia("(prefers-reduced-motion: reduce)").matches : stored === "1";
	}

	/** Initialise from persisted client storage (used on unauthenticated pages). */
	hydrateFromStorage() {
		if (!browser) return;
		const theme = window.localStorage.getItem("theme");
		if (theme && themes.includes(theme)) {
			this.theme = theme;
		}
		const loadImages = window.localStorage.getItem("loadImages");
		if (loadImages !== null) {
			this.loadImages = loadImages !== "false";
		}
		const timeFormat = window.localStorage.getItem("timeFormat");
		if (isTimeFormat(timeFormat)) {
			this.timeFormat = timeFormat;
		}
	}

	/** Initialise from server-provided profile (source of truth for authenticated users). */
	hydrateFromServer(theme?: string | null, loadImages?: boolean | null, timeFormat?: string | null) {
		if (theme && themes.includes(theme)) {
			this.theme = theme;
			if (browser) window.localStorage.setItem("theme", theme);
		}
		if (typeof loadImages === "boolean") {
			this.loadImages = loadImages;
			if (browser) window.localStorage.setItem("loadImages", loadImages.toString());
		}
		if (isTimeFormat(timeFormat)) {
			this.timeFormat = timeFormat;
			if (browser) window.localStorage.setItem("timeFormat", timeFormat);
		}
	}
}

export const settings = new Settings();
