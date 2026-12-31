<!-- src/routes/(authenticated)/visas/+page.svelte -->
<!-- The player's passport: one visa page per state, stamped on approval. -->
<script lang="ts">
	import FluentBookCompass24Filled from "~icons/fluent/book-compass-24-filled";
	import FluentBuildingGovernment20Filled from "~icons/fluent/building-government-20-filled";
	import PageContainer from "#lib/component/PageContainer.svelte";
	import PageHeader from "#lib/component/PageHeader.svelte";
	import { Button } from "#lib/component/ui/index.js";
	import { formatDate } from "#lib/utils/formatting.js";
	import PassportPage from "./PassportPage.svelte";
	import VisaStamp from "./VisaStamp.svelte";

	const { data } = $props();

	// Each stamp lands at its own slight angle, like real ones.
	const tiltFor = (id: number) => ((id * 37) % 22) - 14;

	// The holder's particulars, printed on the data page at the top.
	const holderName = $derived((data.profile?.name ?? "Unnamed Holder").trim());
	const nameParts = $derived(holderName.split(/\s+/).filter(Boolean));
	const surname = $derived((nameParts.length > 1 ? nameParts[nameParts.length - 1] : "UNKNOWN").toUpperCase());
	const givenNames = $derived(
		(nameParts.length > 1 ? nameParts.slice(0, -1) : nameParts).join(" ").toUpperCase() || "UNKNOWN"
	);
	const nationality = $derived(data.residence?.stateName ?? "Stateless");
	const passportNo = $derived(
		`PS-${data.account.id
			.replace(/[^a-zA-Z0-9]/g, "")
			.slice(-8)
			.toUpperCase()
			.padStart(8, "0")}`
	);
	const issuedAt = $derived(new Date(data.account.createdAt));
	const expiresAt = $derived(
		new Date(new Date(data.account.createdAt).setFullYear(new Date(data.account.createdAt).getFullYear() + 10))
	);
	const initials = $derived(
		nameParts
			.slice(0, 2)
			.map((p) => p[0])
			.join("")
			.toUpperCase() || "PS"
	);

	// Two machine-readable lines for the holder page.
	const mrz = $derived.by(() => {
		const country = "PSY";
		const line1 = `P<${country}${surname}<<${givenNames}`
			.replace(/[^A-Z0-9<]/g, "<")
			.padEnd(44, "<")
			.slice(0, 44);
		const line2 = `${passportNo.replace(/[^A-Z0-9]/g, "")}<<${country}${nationality.replace(/[^A-Z0-9]/g, "<")}`
			.replace(/[^A-Z0-9<]/g, "<")
			.padEnd(44, "<")
			.slice(0, 44);
		return [line1, line2];
	});
</script>

<PageContainer maxWidth="5xl">
	<PageHeader
		title="Passport"
		icon={FluentBookCompass24Filled}
		subtitle="{data.activeVisas.length} valid visa{data.activeVisas.length !== 1 ? 's' : ''}"
	/>

	<!-- Holder's data page -->
	<PassportPage heading="Passport · Reisepass" page="Data page" {mrz} class="mb-4">
		<div class="grid gap-4 sm:grid-cols-[6.5rem_minmax(0,1fr)]">
			<div class="hidden sm:block">
				<div class="flex aspect-[3/4] items-center justify-center border border-ink/25 bg-ink/5">
					<span class="font-serif text-3xl text-ink/35">{initials}</span>
				</div>
				<p class="mt-1 text-center font-mono text-[8px] uppercase tracking-[0.2em] text-ink/45">Holder</p>
			</div>
			<div class="min-w-0">
				<p class="font-mono text-[9px] font-bold uppercase tracking-[0.28em] text-ink/50">
					Type P · Issuing authority PsyOps
				</p>
				<h2 class="mt-1 truncate font-serif text-xl font-bold leading-tight sm:text-2xl">
					{surname}, {givenNames}
				</h2>
				<dl class="mt-2 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
					<div>
						<dt class="text-[9px] font-bold uppercase tracking-[0.2em] text-ink/50">Surname</dt>
						<dd class="truncate font-mono">{surname}</dd>
					</div>
					<div>
						<dt class="text-[9px] font-bold uppercase tracking-[0.2em] text-ink/50">Given names</dt>
						<dd class="truncate font-mono">{givenNames}</dd>
					</div>
					<div>
						<dt class="text-[9px] font-bold uppercase tracking-[0.2em] text-ink/50">Nationality</dt>
						<dd class="truncate font-mono">{nationality.toUpperCase()}</dd>
					</div>
					<div>
						<dt class="text-[9px] font-bold uppercase tracking-[0.2em] text-ink/50">Passport No.</dt>
						<dd class="truncate font-mono">{passportNo}</dd>
					</div>
					<div>
						<dt class="text-[9px] font-bold uppercase tracking-[0.2em] text-ink/50">Issued</dt>
						<dd class="font-mono">{formatDate(issuedAt)}</dd>
					</div>
					<div>
						<dt class="text-[9px] font-bold uppercase tracking-[0.2em] text-ink/50">Expires</dt>
						<dd class="font-mono">{formatDate(expiresAt)}</dd>
					</div>
				</dl>
			</div>
		</div>
	</PassportPage>

	<!-- Valid visas -->
	{#if data.activeVisas.length > 0}
		<section class="space-y-3" aria-labelledby="valid-visas-title">
			<h2 id="valid-visas-title" class="section-title">
				Valid visas
				<span class="h-px flex-1 bg-line/15"></span>
				<span class="data normal-case tracking-normal text-fg-faint">{data.activeVisas.length}</span>
			</h2>
			<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
				{#each data.activeVisas as visa, i (visa.id)}
					<a href="/state/{visa.stateId}" class="group press-spring block rounded-sm">
						<PassportPage heading="Visa · Visum" page={i + 1}>
							<div class="flex items-center gap-3">
								{#if visa.stateLogo}
									<img
										loading="lazy"
										decoding="async"
										src={visa.stateLogo}
										alt=""
										class="size-11 rounded-sm border border-ink/20 object-cover"
									/>
								{:else}
									<div class="size-11 rounded-sm bg-ink/10 border border-ink/20 flex items-center justify-center">
										<FluentBuildingGovernment20Filled class="size-6 text-ink/40" />
									</div>
								{/if}
								<div class="min-w-0">
									<h3
										class="font-serif text-lg font-bold leading-tight truncate group-hover:underline transition-colors"
									>
										{visa.stateName}
									</h3>
									<p class="text-[10px] font-mono text-ink/60">No. {String(visa.id).padStart(8, "0")}</p>
								</div>
							</div>

							<div class="relative mt-3 pt-3 border-t border-dashed border-ink/25">
								<dl class="grid grid-cols-2 gap-x-4 gap-y-2 pr-24 sm:pr-28">
									<div>
										<dt class="text-[9px] font-bold tracking-[0.2em] uppercase text-ink/55">Issued</dt>
										<dd class="text-sm font-semibold font-mono">{formatDate(visa.issuedAt)}</dd>
									</div>
									<div>
										<dt class="text-[9px] font-bold tracking-[0.2em] uppercase text-ink/55">Valid until</dt>
										<dd class="text-sm font-semibold font-mono {visa.isExpiringSoon ? 'text-stamp' : ''}">
											{formatDate(visa.expiresAt)}
										</dd>
									</div>
									<div>
										<dt class="text-[9px] font-bold tracking-[0.2em] uppercase text-ink/55">Fee</dt>
										<dd class="text-sm font-semibold font-mono">${visa.cost.toLocaleString()}</dd>
									</div>
									<div>
										<dt class="text-[9px] font-bold tracking-[0.2em] uppercase text-ink/55">Remaining</dt>
										<dd class="text-sm font-semibold {visa.isExpiringSoon ? 'text-stamp' : ''}">
											{visa.daysUntilExpiry} day{visa.daysUntilExpiry !== 1 ? "s" : ""}
										</dd>
									</div>
								</dl>
								<VisaStamp
									label="Approved"
									title={visa.stateName}
									date={formatDate(visa.approvedAt || visa.issuedAt)}
									tone={visa.isExpiringSoon ? "gold" : "green"}
									tilt={tiltFor(visa.id)}
									delay={160 + i * 90}
									class="absolute right-0 top-1/2 -translate-y-1/2 transition-transform duration-300 group-hover:scale-105"
								/>
							</div>
						</PassportPage>
					</a>
				{/each}
			</div>
		</section>
	{:else}
		<PassportPage heading="Visas" class="max-w-md mx-auto w-full">
			<div class="py-8 text-center">
				<p class="font-serif text-lg italic text-ink/70">No visas stamped.</p>
				<Button href="/state" variant="secondary" size="sm" class="mt-4">Browse States</Button>
			</div>
		</PassportPage>
	{/if}

	{#if data.expiredVisas.length > 0}
		<section class="space-y-3">
			<h2 class="section-title">Past visas</h2>
			<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
				{#each data.expiredVisas as visa (visa.id)}
					<PassportPage heading="Visa" page={String(visa.id).padStart(8, "0")} class="opacity-80">
						<div class="relative min-h-24 pr-24">
							<h3 class="font-serif font-bold leading-tight truncate">{visa.stateName}</h3>
							<p class="text-xs font-mono text-ink/70 mt-1">
								{formatDate(visa.issuedAt)} – {formatDate(visa.expiresAt)}
							</p>
							<p class="text-xs font-mono text-ink/70">${visa.cost.toLocaleString()}</p>
							{#if visa.revocationReason}
								<p class="text-xs text-stamp mt-2 italic break-words">{visa.revocationReason}</p>
							{/if}
							<VisaStamp
								label={visa.status === "revoked" ? "Void" : "Expired"}
								title={visa.status === "revoked" ? "Revoked" : "Expired"}
								date={formatDate(visa.revokedAt || visa.expiresAt)}
								tone={visa.status === "revoked" ? "red" : "blue"}
								shape="rect"
								tilt={tiltFor(visa.id) + 4}
								faded={visa.status !== "revoked"}
								class="absolute right-0 top-1"
							/>
						</div>
					</PassportPage>
				{/each}
			</div>
		</section>
	{/if}
</PageContainer>
