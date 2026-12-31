<script lang="ts">
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import HistoryTimeline from "#lib/component/HistoryTimeline.svelte";
	import FluentHistory20Regular from "~icons/fluent/history-20-regular";
	import type { PageData } from "./$types";
	let { data }: { data: PageData } = $props();
</script>

<svelte:head><title>History of {data.title} · PsyOps</title></svelte:head>

<PageContainer maxWidth="5xl">
	<PageHeader
		title="History"
		subtitle={data.title}
		icon={FluentHistory20Regular}
		backHref="/state/{data.id}"
		documentTitle={false}
	/>
	<HistoryTimeline entries={data.entries} now={data.now} entityLabel="State" entityHref="/state/{data.id}" />
</PageContainer>
