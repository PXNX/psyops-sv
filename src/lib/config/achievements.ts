// src/lib/config/achievements.ts
// The progression catalogue: what a player has achieved and what to do next.
// Pure data and pure functions over a plain PlayerStats snapshot - the server
// collector (services/progress.ts) fills the snapshot, the UI renders it.
// Nothing here touches the database, SvelteKit, the clock or randomness.

/** Component-agnostic icon ids; the UI maps each one to a Fluent icon. */
export type AchievementIcon =
	| "home"
	| "people"
	| "flag"
	| "edit"
	| "news"
	| "chat"
	| "star"
	| "money"
	| "trophy"
	| "shield"
	| "target"
	| "factory"
	| "certificate"
	| "vote"
	| "medal"
	| "government";

/**
 * One snapshot of everything the achievement catalogue scores. Every field is
 * a total for the player, never a row: the collector only runs aggregates.
 */
export interface PlayerStats {
	profileComplete: boolean;
	hasResidence: boolean;
	partyMember: boolean;
	partyFounded: boolean;
	newspaperMember: boolean;
	posts: number;
	chatMessages: number;
	karma: number;
	balance: number;
	bondsHeld: number;
	unitsOwned: number;
	battlesFought: number;
	factoriesOwned: number;
	officesHeld: number;
	electionVotes: number;
	medals: number;
}

export interface AchievementDefinition {
	id: string;
	name: string;
	/** One line, shown under the name on the card. */
	description: string;
	icon: AchievementIcon;
	target: number;
	/** Current value from a stats snapshot; the evaluator caps it at target. */
	progress: (stats: PlayerStats) => number;
}

export const ACHIEVEMENTS = [
	// --- Community ---
	{
		id: "settled",
		name: "Settled In",
		description: "Make a region your home.",
		icon: "home",
		target: 1,
		progress: (s) => (s.hasResidence ? 1 : 0)
	},
	{
		id: "party-member",
		name: "Card Carrying",
		description: "Join a political party.",
		icon: "people",
		target: 1,
		progress: (s) => (s.partyMember ? 1 : 0)
	},
	{
		id: "party-founder",
		name: "Founder's Chair",
		description: "Found a political party.",
		icon: "flag",
		target: 1,
		progress: (s) => (s.partyFounded ? 1 : 0)
	},
	{
		id: "press-card",
		name: "Press Card",
		description: "Join a newspaper's staff.",
		icon: "news",
		target: 1,
		progress: (s) => (s.newspaperMember ? 1 : 0)
	},

	// --- Writing & chat ---
	{
		id: "first-post",
		name: "First Dispatch",
		description: "Publish your first post.",
		icon: "edit",
		target: 1,
		progress: (s) => s.posts
	},
	{
		id: "ten-posts",
		name: "Field Correspondent",
		description: "Publish 10 posts.",
		icon: "news",
		target: 10,
		progress: (s) => s.posts
	},
	{
		id: "hundred-posts",
		name: "Press Baron",
		description: "Publish 100 posts.",
		icon: "news",
		target: 100,
		progress: (s) => s.posts
	},
	{
		id: "chat-starter",
		name: "Radio Check",
		description: "Send your first chat message.",
		icon: "chat",
		target: 1,
		progress: (s) => s.chatMessages
	},
	{
		id: "chat-veteran",
		name: "Switchboard",
		description: "Send 100 chat messages.",
		icon: "chat",
		target: 100,
		progress: (s) => s.chatMessages
	},
	{
		id: "karma-10",
		name: "Respected",
		description: "Earn 10 community karma.",
		icon: "star",
		target: 10,
		progress: (s) => s.karma
	},
	{
		id: "karma-100",
		name: "Household Name",
		description: "Earn 100 community karma.",
		icon: "star",
		target: 100,
		progress: (s) => s.karma
	},

	// --- Economy ---
	{
		id: "war-chest",
		name: "War Chest",
		description: "Hold 50,000 currency.",
		icon: "money",
		target: 50_000,
		progress: (s) => s.balance
	},
	{
		id: "deep-pockets",
		name: "Deep Pockets",
		description: "Hold 1,000,000 currency.",
		icon: "trophy",
		target: 1_000_000,
		progress: (s) => s.balance
	},
	{
		id: "industrialist",
		name: "Industrialist",
		description: "Own a factory.",
		icon: "factory",
		target: 1,
		progress: (s) => s.factoriesOwned
	},
	{
		id: "creditor",
		name: "Creditor",
		description: "Hold a state bond.",
		icon: "certificate",
		target: 1,
		progress: (s) => s.bondsHeld
	},

	// --- Military ---
	{
		id: "first-unit",
		name: "Raise the Colors",
		description: "Own a military unit.",
		icon: "shield",
		target: 1,
		progress: (s) => s.unitsOwned
	},
	{
		id: "officer-corps",
		name: "Officer Corps",
		description: "Own 5 military units.",
		icon: "shield",
		target: 5,
		progress: (s) => s.unitsOwned
	},
	{
		id: "first-battle",
		name: "Baptism of Fire",
		description: "Fight in a battle.",
		icon: "target",
		target: 1,
		progress: (s) => s.battlesFought
	},
	{
		id: "veteran",
		name: "Veteran",
		description: "Fight in 10 battles.",
		icon: "target",
		target: 10,
		progress: (s) => s.battlesFought
	},

	// --- Politics ---
	{
		id: "ballot-cast",
		name: "Ballot Cast",
		description: "Vote in an election.",
		icon: "vote",
		target: 1,
		progress: (s) => s.electionVotes
	},
	{
		id: "public-servant",
		name: "Public Servant",
		description: "Hold a state office.",
		icon: "government",
		target: 1,
		progress: (s) => s.officesHeld
	},
	{
		id: "decorated",
		name: "Decorated",
		description: "Earn a state medal.",
		icon: "medal",
		target: 1,
		progress: (s) => s.medals
	}
] as const satisfies readonly AchievementDefinition[];

export type AchievementId = (typeof ACHIEVEMENTS)[number]["id"];

/** What the collector and the UI pass around for one achievement. */
export interface AchievementProgress {
	id: AchievementId;
	progress: number;
	target: number;
	unlocked: boolean;
}

export function achievementById(id: string): AchievementDefinition | undefined {
	return ACHIEVEMENTS.find((achievement) => achievement.id === id);
}

/** How full an achievement's meter is, 0-1. Shared by every "closest" sort. */
export function achievementRatio(entry: AchievementProgress): number {
	return entry.target > 0 ? entry.progress / entry.target : 0;
}

/**
 * Score the whole catalogue against one snapshot. Progress is clamped to
 * [0, target] so a meter never overflows and a negative counter (karma) never
 * renders below empty.
 */
export function evaluateAchievements(stats: PlayerStats): AchievementProgress[] {
	return ACHIEVEMENTS.map((achievement) => {
		const raw = Number(achievement.progress(stats));
		const target = achievement.target;
		const progress = Math.min(target, Math.max(0, Number.isFinite(raw) ? raw : 0));
		return { id: achievement.id, progress, target, unlocked: progress >= target };
	});
}

export interface RankedAchievement extends AchievementProgress {
	achievement: AchievementDefinition;
}

/** The locked achievements nearest to unlocking, fullest meter first. */
export function closestToUnlock(achievements: readonly AchievementProgress[], limit = 3): RankedAchievement[] {
	const ranked = achievements
		.filter((entry) => !entry.unlocked)
		.slice()
		.sort((a, b) => achievementRatio(b) - achievementRatio(a) || a.id.localeCompare(b.id))
		.slice(0, limit);

	return ranked.flatMap((entry) => {
		const achievement = achievementById(entry.id);
		return achievement ? [{ ...entry, achievement }] : [];
	});
}

export interface CompletionSummary {
	unlocked: number;
	total: number;
	percent: number;
}

export function completionSummary(achievements: readonly AchievementProgress[]): CompletionSummary {
	const total = achievements.length;
	const unlocked = achievements.filter((entry) => entry.unlocked).length;
	return { unlocked, total, percent: total === 0 ? 0 : Math.round((unlocked / total) * 100) };
}

// --- Next steps -------------------------------------------------------------
// A short checklist of concrete moves for a new player. It reads the same
// stats as the achievements, so the two can never disagree about what is done.

export interface NextStepDefinition {
	id: string;
	label: string;
	href: string;
	done: (stats: PlayerStats) => boolean;
}

export interface NextStep {
	id: string;
	label: string;
	href: string;
	done: boolean;
}

export const NEXT_STEPS = [
	{ id: "profile", label: "Complete your profile", href: "/settings", done: (s) => s.profileComplete },
	{ id: "residence", label: "Settle in a region", href: "/map", done: (s) => s.hasResidence },
	{ id: "party", label: "Join a political party", href: "/party", done: (s) => s.partyMember },
	{ id: "post", label: "Write your first post", href: "/posts/new", done: (s) => s.posts > 0 },
	{ id: "chat", label: "Say hello in chat", href: "/chat", done: (s) => s.chatMessages > 0 },
	{ id: "vote", label: "Cast a vote in an election", href: "/state", done: (s) => s.electionVotes > 0 },
	{ id: "building", label: "Own a building", href: "/production", done: (s) => s.factoriesOwned > 0 },
	{ id: "unit", label: "Raise a military unit", href: "/training", done: (s) => s.unitsOwned > 0 },
	{ id: "bond", label: "Buy a state bond", href: "/bonds", done: (s) => s.bondsHeld > 0 },
	{ id: "battle", label: "Fight in a battle", href: "/war", done: (s) => s.battlesFought > 0 }
] as const satisfies readonly NextStepDefinition[];

export function nextSteps(stats: PlayerStats): NextStep[] {
	return NEXT_STEPS.map((step) => ({ id: step.id, label: step.label, href: step.href, done: step.done(stats) }));
}
