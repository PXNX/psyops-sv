<!-- src/lib/component/ChatRulesModal.svelte -->
<script lang="ts">
	import { enhance } from "$app/forms";
	import FluentShield20Filled from "~icons/fluent/shield-20-filled";
	import FluentCheckmark20Filled from "~icons/fluent/checkmark-20-filled";
	import Button from "#lib/component/ui/Button.svelte";
	import FluentEmojiWarning from "~icons/fluent-emoji/warning";
	import FluentCommentError20Filled from "~icons/fluent/comment-error-20-filled";
	import FluentCommentMultiple20Filled from "~icons/fluent/comment-multiple-20-filled";
	import FluentImageOff20Filled from "~icons/fluent/image-off-20-filled";
	import FluentPersonProhibited20Filled from "~icons/fluent/person-prohibited-20-filled";
	import FluentShieldError20Filled from "~icons/fluent/shield-error-20-filled";
	import FluentLockShield20Filled from "~icons/fluent/lock-shield-20-filled";

	interface Props {
		show: boolean;
	}

	let { show = $bindable() }: Props = $props();

	let panel = $state<HTMLElement | null>(null);

	function handleKeydown(e: KeyboardEvent) {
		if (show && e.key === "Escape") show = false;
	}

	// While open: move focus into the dialog, and hand it back to the opener
	// when it closes.
	$effect(() => {
		if (!show) return;
		const opener = document.activeElement as HTMLElement | null;
		queueMicrotask(() => panel?.focus({ preventScroll: true }));
		return () => opener?.focus?.({ preventScroll: true });
	});
</script>

<svelte:window onkeydown={handleKeydown} />

{#if show}
	<div
		class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
		role="dialog"
		aria-modal="true"
		aria-label="Chat rules"
	>
		<div
			bind:this={panel}
			tabindex="-1"
			class="panel max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-sm p-6 outline-none"
		>
			<div class="flex items-center gap-3 mb-6">
				<div class="size-12 bg-friendly-bg/18 border border-friendly/30 rounded-sm flex items-center justify-center">
					<FluentShield20Filled class="size-6 text-friendly-fg" />
				</div>
				<div>
					<h2 class="text-2xl font-bold text-fg">Chat Rules</h2>
					<p class="text-sm text-fg-muted">Please read and accept before using the chat</p>
				</div>
			</div>

			<div class="panel-muted rounded-sm p-6 mb-6 space-y-4">
				<div class="flex gap-3">
					<FluentCommentError20Filled class="size-7 shrink-0" />
					<div class="flex-1">
						<h3 class="font-semibold text-fg mb-1">No Insults</h3>
						<p class="text-sm text-fg-soft">Do not insult or harass other members.</p>
					</div>
				</div>

				<div class="flex gap-3">
					<FluentCommentMultiple20Filled class="size-7 shrink-0" />
					<div class="flex-1">
						<h3 class="font-semibold text-fg mb-1">No Spam</h3>
						<p class="text-sm text-fg-soft">Do not send more than three consecutive messages or forwarded albums.</p>
					</div>
				</div>

				<div class="flex gap-3">
					<FluentImageOff20Filled class="size-7 shrink-0" />
					<div class="flex-1">
						<h3 class="font-semibold text-fg mb-1">No Pornographic Content</h3>
						<p class="text-sm text-fg-soft">Pornographic or sexually explicit content is strictly prohibited.</p>
					</div>
				</div>

				<div class="flex gap-3">
					<FluentPersonProhibited20Filled class="size-7 shrink-0" />
					<div class="flex-1">
						<h3 class="font-semibold text-fg mb-1">No Hate Speech or Illegal Symbols</h3>
						<p class="text-sm text-fg-soft">
							No incitement to hatred (Volksverhetzung) or illegal symbols are allowed.
						</p>
					</div>
				</div>

				<div class="flex gap-3">
					<FluentShieldError20Filled class="size-7 shrink-0" />
					<div class="flex-1">
						<h3 class="font-semibold text-fg mb-1">No Graphic Violence</h3>
						<p class="text-sm text-fg-soft">Do not share images of corpses or severely injured persons.</p>
					</div>
				</div>

				<div class="flex gap-3">
					<FluentLockShield20Filled class="size-7 shrink-0" />
					<div class="flex-1">
						<h3 class="font-semibold text-fg mb-1">No Privacy Violations</h3>
						<p class="text-sm text-fg-soft">Do not share private content of other persons without consent.</p>
					</div>
				</div>
			</div>

			<div class="bg-primary/12 rounded-sm border border-primary/35 p-4 mb-6">
				<p class="text-sm text-primary-fg font-semibold mb-2 flex items-center gap-2">
					<FluentEmojiWarning class="size-4" /> Warning System
				</p>
				<p class="text-sm text-fg-soft">
					If an admin identifies a rule violation, it will be penalized with a warning depending on severity. After
					three warnings, the next violation will result in a restriction or ban from the chat.
				</p>
			</div>

			<form
				method="POST"
				action="?/acceptRules"
				use:enhance={() => {
					return async ({ result, update }) => {
						if (result.type === "success") {
							show = false;
						}
						await update();
					};
				}}
			>
				<Button type="submit" variant="primary" block icon={FluentCheckmark20Filled}>I Accept the Chat Rules</Button>
			</form>

			<p class="text-xs text-fg-muted text-center mt-4">
				By accepting, you agree to follow these rules and understand that violations may result in warnings,
				restrictions, or bans.
			</p>
		</div>
	</div>
{/if}
