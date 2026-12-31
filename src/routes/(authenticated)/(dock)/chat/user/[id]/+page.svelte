<!-- src/routes/(authenticated)/chat/user/[id]/+page.svelte -->
<script lang="ts">
	import { enhance } from "$app/forms";
	import FluentPerson20Filled from "~icons/fluent/person-20-filled";
	import FluentPersonProhibited20Filled from "~icons/fluent/person-prohibited-20-filled";
	import FluentMoreVertical20Filled from "~icons/fluent/more-vertical-20-filled";
	import ChatRoom from "#lib/component/chat/ChatRoom.svelte";
	import BlockUserModal from "#lib/component/BlockUserModal.svelte";
	import BottomSheet from "#lib/component/BottomSheet.svelte";
	import UserLink from "#lib/component/UserLink.svelte";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import EmptyState from "#lib/component/EmptyState.svelte";
	import { ActionListItem, Button, IconButton } from "#lib/component/ui/index.js";
	import { settings } from "#lib/settings.svelte.js";
	import { toastResult } from "#lib/ui/toast.svelte.js";

	const { data } = $props();

	let menuOpen = $state(false);
	let blockOpen = $state(false);
	let unblocking = $state(false);

	// Both ends of a direct line, for the details rail.
	const participants = $derived(
		data.otherUser
			? [
					{
						id: data.otherUser.id,
						name: data.otherUser.name,
						logo: data.otherUser.logo,
						partyAbbreviation: data.otherUser.partyAbbreviation,
						partyColor: data.otherUser.partyColor,
						lastSeenAt: data.otherUser.lastSeenAt
					},
					{ id: data.currentUserId, name: data.selfName ?? "You", logo: data.selfLogo, isSelf: true }
				]
			: []
	);
</script>

<svelte:head>
	<title>{`${data.otherUser?.name || "Direct message"} · PsyOps`}</title>
</svelte:head>

<h1 class="sr-only">
	{data.otherUser ? `Direct message with ${data.otherUser.name}` : "Direct messages"}
</h1>
{#if !data.otherUser}
	<PageContainer maxWidth="3xl">
		<EmptyState icon={FluentPerson20Filled} title="User not found">
			{#snippet actions()}
				<Button variant="primary" href="/chat">Back to messages</Button>
			{/snippet}
		</EmptyState>
	</PageContainer>
{:else}
	{const other = $derived(data.otherUser)}

	<BlockUserModal bind:open={blockOpen} userId={other.id} userName={other.name} onClose={() => {}} />

	<BottomSheet bind:open={menuOpen} title={other.name}>
		<ActionListItem
			icon={FluentPersonProhibited20Filled}
			tone="red"
			danger
			title="Block {other.name}"
			onclick={() => {
				menuOpen = false;
				blockOpen = true;
			}}
		/>
	</BottomSheet>

	{#snippet blockedBar()}
		{#if data.isBlocked}
			<div class="panel flex items-center gap-3 rounded-sm px-3 py-2">
				<FluentPersonProhibited20Filled class="size-5 shrink-0 text-red-400" />
				<p class="min-w-0 flex-1 text-sm text-fg-soft">
					{data.blockedByCurrentUser ? "You blocked this user." : "You can't message this user."}
				</p>
				{#if data.blockedByCurrentUser}
					<form
						method="POST"
						action="?/unblockUser"
						use:enhance={() => {
							unblocking = true;
							return async ({ result, update }) => {
								await update();
								toastResult(result);
								unblocking = false;
							};
						}}
					>
						<input type="hidden" name="blockedUserId" value={other.id} />
						<Button type="submit" variant="secondary" size="sm" loading={unblocking}>Unblock</Button>
					</form>
				{/if}
			</div>
		{/if}
	{/snippet}

	<ChatRoom
		conversation="user:{other.id}"
		messages={data.messages}
		currentUserId={data.currentUserId}
		canModerate={data.canModerate}
		sendAction="?/postMessage"
		showSenders={false}
		placeholder="Message {other.name}"
		emptyIcon={FluentPerson20Filled}
		emptyText="No messages yet"
		topic="Private line with {other.name}. Only the two of you can read it."
		{participants}
		peopleCount={2}
		peopleLabel="participants"
		selfName={data.selfName}
		links={[
			{ label: `${other.name}'s profile`, href: `/user/${other.id}` },
			{ label: "All conversations", href: "/chat" }
		]}
		locked={data.isBlocked ? blockedBar : undefined}
	>
		{#snippet header()}
			<div class="contents">
				<UserLink
					id={other.id}
					name={other.name}
					avatar={settings.loadImages ? other.logo : null}
					party={{ abbreviation: other.partyAbbreviation, color: other.partyColor }}
					subtitle={data.isBlocked ? "Blocked" : "One-to-one"}
					size="md"
					class="min-w-0"
				/>
			</div>
		{/snippet}

		{#snippet headerActions()}
			{#if !data.isBlocked}
				<IconButton
					icon={FluentMoreVertical20Filled}
					label="Conversation options"
					size="sm"
					onclick={() => (menuOpen = true)}
				/>
			{/if}
		{/snippet}
	</ChatRoom>
{/if}
