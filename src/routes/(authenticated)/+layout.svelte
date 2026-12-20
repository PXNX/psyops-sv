<script lang="ts">
	import { settings } from "#lib/settings.svelte.js";

	const { children, data } = $props();

	// The stored profile is the source of truth for authenticated users.
	$effect(() => {
		settings.hydrateFromServer(data.profile?.theme, data.profile?.loadImages, data.profile?.timeFormat);
	});
</script>

{@render children()}
