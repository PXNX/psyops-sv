// src/routes/state/[id]/proposal/+page.server.ts
import { error } from "@sveltejs/kit";
import { EXPLOITATION_POLICIES } from "#lib/config/index.js";
import type { PageServerLoad } from "./$types";
import { db } from "#lib/server/db.js";
import { eq, and, desc } from "drizzle-orm";
import {
	states,
	parliamentaryProposals,
	parliamentaryVotes,
	userProfiles,
	stateTaxes,
	partyMembers,
	politicalParties
} from "#lib/server/schema.js";
import { getLogoUrl } from "#lib/server/backblaze.js";
import { reactionsFor } from "#lib/server/services/content/reactions.js";
import { getRegionName } from "#lib/utils/formatting.js";

export const load = async ({ params, locals }: Parameters<PageServerLoad>[0]) => {
	const account = locals.account!;
	const stateId = parseInt(params.id);

	const [state, allProposals] = await Promise.all([
		// Get state; fail fast if it doesn't exist
		db.query.states
			.findFirst({
				where: eq(states.id, stateId)
			})
			.then((state) => state ?? error(404, "State not found")),
		// Get all proposals (both active and historical) with their type-specific details
		db.query.parliamentaryProposals.findMany({
			where: eq(parliamentaryProposals.stateId, stateId),
			with: {
				taxDetails: true,
				buildingDetails: true,
				borderDetails: true,
				exploitationDetails: true,
				warDetails: { with: { target: true } },
				salaryDetails: true,
				martialLawDetails: true
			},
			orderBy: desc(parliamentaryProposals.createdAt)
		})
	]);

	// Helper function to get proposal change description and affected region
	const getProposalDescription = async (proposal: (typeof allProposals)[number]) => {
		let title = "";
		let description = "";
		let region: { id: number; name: string } | null = null;

		switch (proposal.proposalType) {
			case "tax": {
				if (proposal.taxDetails) {
					const currentTax = await db.query.stateTaxes.findFirst({
						where: and(
							eq(stateTaxes.stateId, stateId),
							eq(stateTaxes.taxType, proposal.taxDetails.taxType),
							eq(stateTaxes.isActive, true)
						)
					});

					const oldRate = currentTax?.taxRate || 0;
					const newRate = proposal.taxDetails.taxRate;
					const taxTypeName = proposal.taxDetails.taxType.replace("_", " ");

					title = `${taxTypeName.charAt(0).toUpperCase() + taxTypeName.slice(1)} Tax`;
					description = `Change from ${oldRate}% to ${newRate}%`;
				} else {
					title = "Tax Policy Change";
					description = "Modify state taxation";
				}
				break;
			}

			case "declare_war": {
				const target = proposal.warDetails?.target;
				title = target ? `Declare War on ${target.name}` : "Declaration of War";
				description = "The state goes to war as soon as this passes";
				break;
			}

			case "exploitation": {
				const policy = proposal.exploitationDetails ? EXPLOITATION_POLICIES[proposal.exploitationDetails.policy] : null;
				title = policy ? `Resource Exploitation: ${policy.label}` : "Resource Exploitation Law";
				description = policy
					? `Mine output ×${policy.outputMultiplier}, deposits drain ×${policy.depletionMultiplier}`
					: "Change how hard mines may work the state's deposits";
				break;
			}

			case "border_control": {
				if (proposal.borderDetails) {
					const isOpening = proposal.borderDetails.borderStatus === "open";
					title = `${isOpening ? "Open" : "Close"} Borders`;
					description = isOpening ? "Enable automatic visa approval" : "Require manual visa approval";
				} else {
					title = "Border Control Policy";
					description = "Modify border access";
				}
				break;
			}

			case "fortifications": {
				title = "Build Fortifications";
				if (proposal.buildingDetails) {
					const qty = proposal.buildingDetails.quantity;
					description = `Construct ${qty} fortification${qty > 1 ? "s" : ""}`;
					region = { id: proposal.buildingDetails.regionId, name: getRegionName(proposal.buildingDetails.regionId) };
				} else {
					description = "Construct defensive fortifications";
				}
				break;
			}

			case "hospital": {
				if (proposal.buildingDetails) {
					const qty = proposal.buildingDetails.quantity;
					title = `Build Hospital${qty > 1 ? "s" : ""}`;
					description = `Construct ${qty} hospital${qty > 1 ? "s" : ""}`;
					region = { id: proposal.buildingDetails.regionId, name: getRegionName(proposal.buildingDetails.regionId) };
				} else {
					title = "Build Hospital";
					description = "Construct hospital";
				}
				break;
			}

			case "school": {
				if (proposal.buildingDetails) {
					const qty = proposal.buildingDetails.quantity;
					title = `Build School${qty > 1 ? "s" : ""}`;
					description = `Construct ${qty} school${qty > 1 ? "s" : ""}`;
					region = { id: proposal.buildingDetails.regionId, name: getRegionName(proposal.buildingDetails.regionId) };
				} else {
					title = "Build School";
					description = "Construct school";
				}
				break;
			}

			case "power_plant": {
				if (proposal.buildingDetails) {
					const qty = proposal.buildingDetails.quantity;
					title = `Build Power Plant${qty > 1 ? "s" : ""}`;
					description = `Construct ${qty} power plant${qty > 1 ? "s" : ""}`;
					region = { id: proposal.buildingDetails.regionId, name: getRegionName(proposal.buildingDetails.regionId) };
				} else {
					title = "Build Power Plant";
					description = "Construct power plant";
				}
				break;
			}

			case "infrastructure": {
				title = "Build Infrastructure";
				if (proposal.buildingDetails) {
					const qty = proposal.buildingDetails.quantity;
					description = `Construct ${qty} infrastructure project${qty > 1 ? "s" : ""}`;
					region = { id: proposal.buildingDetails.regionId, name: getRegionName(proposal.buildingDetails.regionId) };
				} else {
					description = "Construct infrastructure";
				}
				break;
			}

			case "budget": {
				title = "State Budget Allocation";
				description = "Allocate state funds";
				break;
			}

			case "salary": {
				title = "Official salaries";
				description = proposal.salaryDetails
					? `Set the weekly parliament-member salary to ${proposal.salaryDetails.salaryAmount.toLocaleString()} (ministers 3×, president 5×)`
					: "Set official salaries";
				break;
			}

			case "martial_law": {
				title = "Martial law";
				description = `Suspend parliamentary elections for ${proposal.martialLawDetails?.durationDays ?? 7} days`;
				break;
			}
		}

		return { title, description, region };
	};

	// Get vote counts and user votes for each proposal
	const proposalsWithVotes = await Promise.all(
		allProposals.map(async (proposal) => {
			// Votes, proposer info and description are independent per proposal
			const [votes, { proposer, proposerLogo }, proposerPartyRows, { title, description, region }] = await Promise.all([
				db.select().from(parliamentaryVotes).where(eq(parliamentaryVotes.proposalId, proposal.id)),
				(async () => {
					const proposer = await db.query.userProfiles.findFirst({
						where: eq(userProfiles.accountId, proposal.proposedBy)
					});
					return { proposer, proposerLogo: await getLogoUrl(proposer?.logo) };
				})(),
				db
					.select({
						abbreviation: politicalParties.abbreviation,
						name: politicalParties.name,
						color: politicalParties.color
					})
					.from(partyMembers)
					.innerJoin(politicalParties, eq(partyMembers.partyId, politicalParties.id))
					.where(and(eq(partyMembers.userId, proposal.proposedBy), eq(politicalParties.stateId, stateId)))
					.limit(1),
				getProposalDescription(proposal)
			]);

			const voteCounts = {
				for: votes.filter((v) => v.voteType === "for").length,
				against: votes.filter((v) => v.voteType === "against").length,
				abstain: votes.filter((v) => v.voteType === "abstain").length
			};

			const totalVotes = voteCounts.for + voteCounts.against;
			const votesCast = totalVotes + voteCounts.abstain;
			const percentageFor = totalVotes > 0 ? (voteCounts.for / totalVotes) * 100 : 0;
			const percentageAgainst = totalVotes > 0 ? (voteCounts.against / totalVotes) * 100 : 0;

			// Check if proposal passed based on required majority
			const didPass = percentageFor >= (proposal.requiredMajority || 50);

			// Find user's vote
			const userVote = votes.find((v) => v.voterId === account.id);

			// Determine if voting is still active
			const now = new Date();
			const votingEnded = new Date(proposal.votingEndsAt) < now;
			const isActive = proposal.status === "active" && !votingEnded;

			return {
				...proposal,
				voteCounts,
				totalVotes,
				votesCast,
				percentageFor,
				percentageAgainst,
				didPass,
				votingEnded,
				isActive,
				userVote: userVote?.voteType || null,
				proposedBy: {
					id: proposal.proposedBy,
					name: proposer?.name,
					logo: proposerLogo,
					party: proposerPartyRows[0] || null
				},
				changeTitle: title,
				changeDescription: description,
				region
			};
		})
	);

	// Separate into categories - only show completed proposals. Proposals
	// whose voting window closed without reaching the required majority are
	// rejected (there's no separate "expired" state — the cron job just
	// hasn't flipped the status yet).
	const activeProposals = proposalsWithVotes.filter((p) => p.isActive);
	const passedProposals = proposalsWithVotes.filter((p) => p.status === "passed");
	const rejectedProposals = proposalsWithVotes.filter(
		(p) => p.status === "rejected" || p.status === "failed" || (p.status === "active" && p.votingEnded)
	);

	// Only include non-active proposals in the history
	const historicalProposals = proposalsWithVotes.filter((p) => !p.isActive);

	const reactions = await reactionsFor(
		db,
		proposalsWithVotes.map((p) => `proposal:${p.id}`),
		account.id
	);

	return {
		state,
		reactions,
		activeProposals,
		passedProposals,
		rejectedProposals,
		allProposals: historicalProposals,
		// A fixed clock so the deadline countdown renders the same on the server and in the browser.
		now: Date.now()
	};
};
