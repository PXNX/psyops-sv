<!-- src/lib/component/InstallPrompt.svelte -->
<!-- "Add to home screen", offered only when the browser says the app is
     installable. beforeinstallprompt fires on Chromium-family browsers; iOS
     has no such event, so nothing is shown there (Safari's Share menu does it). -->
<script lang="ts">
	import { onMount } from "svelte";
	import FluentArrowDownload from "~icons/fluent/arrow-download-24-regular";
	import IconButton from "#lib/component/ui/IconButton.svelte";

	interface BeforeInstallPromptEvent extends Event {
		prompt(): Promise<void>;
		userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
	}

	let deferred = $state<BeforeInstallPromptEvent | null>(null);
	let installed = $state(false);

	onMount(() => {
		const onPrompt = (event: Event) => {
			// Keep the event so the click below can show the browser's prompt.
			event.preventDefault();
			deferred = event as BeforeInstallPromptEvent;
		};
		const onInstalled = () => {
			installed = true;
			deferred = null;
		};
		window.addEventListener("beforeinstallprompt", onPrompt);
		window.addEventListener("appinstalled", onInstalled);
		return () => {
			window.removeEventListener("beforeinstallprompt", onPrompt);
			window.removeEventListener("appinstalled", onInstalled);
		};
	});

	async function install() {
		if (!deferred) return;
		await deferred.prompt();
		await deferred.userChoice;
		deferred = null;
	}
</script>

{#if deferred && !installed}
	<IconButton
		icon={FluentArrowDownload}
		label="Install the app"
		variant="ghost"
		size="sm"
		shape="square"
		class="tap-target"
		onclick={install}
	/>
{/if}
