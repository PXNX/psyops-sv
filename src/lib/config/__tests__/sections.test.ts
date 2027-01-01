import { describe, expect, it } from "@rstest/core";
import { APP_NAV_GROUPS, APP_SECTIONS, DOCK_HREFS, findNavItem, sectionLabelFor, type AppNavItem } from "../sections";

describe("navigation sections", () => {
	it("has unique hrefs and one dock entry for every primary destination", () => {
		const hrefs = APP_SECTIONS.map((section) => section.href);
		expect(new Set(hrefs).size).toBe(hrefs.length);
		expect(
			APP_SECTIONS.filter((section) => section.dock)
				.map((section) => section.href)
				.sort()
		).toEqual([...DOCK_HREFS].sort());
		expect(APP_NAV_GROUPS.every((group) => group.items.length > 0)).toBe(true);
	});

	it("matches the deepest nav entry, including aliases and dynamic subpaths", () => {
		const items: AppNavItem[] = APP_SECTIONS;
		expect(findNavItem("/", items)?.href).toBe("/");
		expect(findNavItem("/training", items)?.href).toBe("/training");
		expect(findNavItem("/battle/2", items)?.href).toBe("/training");
		expect(findNavItem("/factory/4", items)?.href).toBe("/production");
		expect(findNavItem("/state/1/parliament", items)?.href).toBe("/state");
		expect(findNavItem("/unknown", items)).toBeNull();
	});

	it("gives a readable breadcrumb label for every section", () => {
		expect(sectionLabelFor("/", APP_SECTIONS)).toBe("Overview");
		expect(sectionLabelFor("/training", APP_SECTIONS)).toBe("Forces");
		expect(sectionLabelFor("/battle/2", APP_SECTIONS)).toBe("Forces");
		expect(sectionLabelFor("/market/iron", APP_SECTIONS)).toBe("Market");
		expect(sectionLabelFor("/moderators/actions/1", APP_SECTIONS)).toBe("Moderation record");
		expect(sectionLabelFor("/something-else", APP_SECTIONS)).toBe("something else");
	});
});
