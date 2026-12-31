// Fluent icon table for navigation entries. Kept in one module so the sidebar,
// phone sheet, palette and directory render the same icon for a destination.
import FluentArrowSwap from "~icons/fluent/arrow-swap-24-regular";
import FluentArrowTrending from "~icons/fluent/arrow-trending-24-regular";
import FluentBox from "~icons/fluent/box-24-regular";
import FluentBookOpen from "~icons/fluent/book-open-24-regular";
import FluentBuilding from "~icons/fluent/building-24-regular";
import FluentBuildingBank from "~icons/fluent/building-bank-24-regular";
import FluentBuildingFactory from "~icons/fluent/building-factory-24-regular";
import FluentCalendar from "~icons/fluent/calendar-24-regular";
import FluentChartMultiple from "~icons/fluent/chart-multiple-24-regular";
import FluentChat from "~icons/fluent/chat-24-regular";
import FluentContactCard from "~icons/fluent/contact-card-24-regular";
import FluentDocument from "~icons/fluent/document-24-regular";
import FluentDocumentText from "~icons/fluent/document-text-24-regular";
import FluentEye from "~icons/fluent/eye-24-regular";
import FluentFlag from "~icons/fluent/flag-24-regular";
import FluentFlash from "~icons/fluent/flash-24-regular";
import FluentGames from "~icons/fluent/games-24-regular";
import FluentGavel from "~icons/fluent/gavel-24-regular";
import FluentGift from "~icons/fluent/gift-24-regular";
import FluentGlobe from "~icons/fluent/globe-24-regular";
import FluentHandshake from "~icons/fluent/handshake-24-regular";
import FluentHistory from "~icons/fluent/history-24-regular";
import FluentLibrary from "~icons/fluent/library-24-regular";
import FluentLocation from "~icons/fluent/location-24-regular";
import FluentMail from "~icons/fluent/mail-24-regular";
import FluentMap from "~icons/fluent/map-24-regular";
import FluentNews from "~icons/fluent/news-24-regular";
import FluentPeopleTeam from "~icons/fluent/people-team-24-regular";
import FluentPremium from "~icons/fluent/premium-24-regular";
import FluentReceipt from "~icons/fluent/receipt-24-regular";
import FluentRibbon from "~icons/fluent/ribbon-24-regular";
import FluentSettings from "~icons/fluent/settings-24-regular";
import FluentShield from "~icons/fluent/shield-24-regular";
import FluentTarget from "~icons/fluent/target-24-regular";
import FluentWrench from "~icons/fluent/wrench-24-regular";
import FluentWindowDevTools from "~icons/fluent/window-dev-tools-24-regular";
import FluentBookContacts from "~icons/fluent/book-contacts-24-regular";
import type { NavIcon } from "#lib/config/sections.js";

export const NAV_ICONS = {
	overview: FluentChartMultiple,
	map: FluentMap,
	chronicle: FluentLibrary,
	intel: FluentEye,
	ops: FluentTarget,
	comms: FluentChat,
	inbox: FluentMail,
	forces: FluentShield,
	war: FluentFlag,
	armaments: FluentWrench,
	supply: FluentBox,
	drills: FluentFlash,
	duels: FluentGames,
	production: FluentBuildingFactory,
	market: FluentArrowTrending,
	company: FluentBuilding,
	bonds: FluentReceipt,
	transactions: FluentArrowSwap,
	state: FluentBuildingBank,
	region: FluentLocation,
	party: FluentPeopleTeam,
	bloc: FluentFlag,
	civic: FluentHandshake,
	domains: FluentGlobe,
	seasons: FluentCalendar,
	visas: FluentBookContacts,
	fallen: FluentRibbon,
	posts: FluentNews,
	newspaper: FluentDocumentText,
	glossary: FluentBookOpen,
	docs: FluentDocument,
	changelog: FluentHistory,
	profile: FluentContactCard,
	settings: FluentSettings,
	premium: FluentPremium,
	giftcode: FluentGift,
	moderation: FluentGavel,
	admin: FluentWindowDevTools
} satisfies Record<NavIcon, unknown>;

export function navIcon(icon: NavIcon) {
	return NAV_ICONS[icon];
}
