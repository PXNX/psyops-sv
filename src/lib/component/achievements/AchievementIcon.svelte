<script lang="ts">
	// Maps the component-agnostic icon ids from the achievement catalogue to
	// Fluent icons, so the config stays pure and importable outside Svelte.
	import type { Component } from "svelte";
	import type { AchievementIcon } from "#lib/config/achievements.js";
	import FluentHome20Filled from "~icons/fluent/home-20-filled";
	import FluentPeople20Filled from "~icons/fluent/people-20-filled";
	import FluentFlag20Filled from "~icons/fluent/flag-20-filled";
	import FluentEdit20Filled from "~icons/fluent/edit-20-filled";
	import FluentNews20Filled from "~icons/fluent/news-20-filled";
	import FluentChat20Filled from "~icons/fluent/chat-20-filled";
	import FluentStar20Filled from "~icons/fluent/star-20-filled";
	import FluentMoney20Filled from "~icons/fluent/money-20-filled";
	import FluentTrophy20Filled from "~icons/fluent/trophy-20-filled";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentTarget20Filled from "~icons/fluent/target-20-filled";
	import FluentBuildingFactory20Filled from "~icons/fluent/building-factory-20-filled";
	import FluentCertificate20Filled from "~icons/fluent/certificate-20-filled";
	import FluentVote20Filled from "~icons/fluent/vote-20-filled";
	import FluentMedal20Filled from "~icons/fluent/medal-20-filled";
	import FluentBuildingGovernment20Filled from "~icons/fluent/building-government-20-filled";

	interface Props {
		name: AchievementIcon;
		class?: string;
	}

	let { name, class: className = "" }: Props = $props();

	const ICONS: Record<AchievementIcon, Component> = {
		home: FluentHome20Filled,
		people: FluentPeople20Filled,
		flag: FluentFlag20Filled,
		edit: FluentEdit20Filled,
		news: FluentNews20Filled,
		chat: FluentChat20Filled,
		star: FluentStar20Filled,
		money: FluentMoney20Filled,
		trophy: FluentTrophy20Filled,
		shield: FluentShield20Filled,
		target: FluentTarget20Filled,
		factory: FluentBuildingFactory20Filled,
		certificate: FluentCertificate20Filled,
		vote: FluentVote20Filled,
		medal: FluentMedal20Filled,
		government: FluentBuildingGovernment20Filled
	};

	const Icon = $derived(ICONS[name]);
</script>

<Icon class={className} />
