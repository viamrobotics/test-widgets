<script lang="ts">
	import type { QueryObserverResult } from '@tanstack/svelte-query'

	import { mdiCheck, mdiPause, mdiPlay, mdiRefresh } from '@mdi/js'
	import { Select } from '@viamrobotics/prime-controls'
	import { Icon } from '@viamrobotics/prime-ui'

	import HeldBack from './HeldBack.svelte'
	import { useManualRefetch } from './manual-refetch.svelte.ts'
	import {
		type RefetchInterval,
		RefetchIntervals,
		type RefetchIntervalStore,
		type RefetchRate,
		RefetchRates,
		RefetchRateToInterval,
	} from './refetch-interval-store.svelte.ts'

	interface Props {
		refetchInterval: RefetchIntervalStore
		queries: QueryObserverResult[]
		refetchNotifyDurationMs?: number
		allowLive?: boolean
	}

	const {
		refetchInterval,
		queries,
		refetchNotifyDurationMs = 500,
		allowLive = false,
	}: Props = $props()

	const rateLabelId = $props.id()

	const manualRefetch = useManualRefetch(
		() => queries,
		() => refetchNotifyDurationMs
	)

	const isPaused = $derived(refetchInterval.current === RefetchIntervals.MANUAL)

	const rateItems = $derived(
		Object.values(RefetchRates)
			.filter((rate) => rate !== RefetchRates.MANUAL)
			.filter((rate) => allowLive || rate !== RefetchRates.LIVE)
			.map((rate) => ({ value: rate, label: rate }))
	)

	const offeredRate = $derived.by(() => {
		const rate = rateOf(refetchInterval.current)
		return rateItems.some((item) => item.value === rate) ? rate : undefined
	})

	const selectedRate = $derived(offeredRate ?? RefetchRates.ONE_SEC)

	// A stored rate this control does not offer, such as live, would poll at a rate the picker cannot show.
	$effect(() => {
		if (!isPaused && offeredRate === undefined) refetchInterval.current = RefetchIntervals.ONE_SEC
	})

	function rateOf(interval: RefetchInterval): RefetchRate | undefined {
		return RefetchRateToInterval.find(([, candidate]) => candidate === interval)?.[0]
	}

	function pickRate(next: string | undefined) {
		const interval = RefetchRateToInterval.find(([rate]) => rate === next)?.[1]
		if (interval === undefined || interval === RefetchIntervals.MANUAL) return
		refetchInterval.current = interval
	}

	function togglePause() {
		if (isPaused) {
			refetchInterval.current = refetchInterval.resumeInterval
			manualRefetch.clearStatus()
			manualRefetch.announce('Updates resumed')
			return
		}

		refetchInterval.resumeInterval = refetchInterval.current
		refetchInterval.current = RefetchIntervals.MANUAL
		manualRefetch.announce('Updates paused')
	}
</script>

<div class="text-default flex min-w-0 items-center gap-2 text-xs">
	<button
		aria-label={isPaused ? 'Resume' : 'Pause'}
		class="icon-button -ml-2 size-6"
		type="button"
		onclick={togglePause}
	>
		<Icon
			icon={isPaused ? mdiPlay : mdiPause}
			size="sm"
		/>
	</button>
	{#if isPaused}
		<HeldBack
			reason={undefined}
			label="Refresh"
		>
			{#snippet children(heldBack)}
				<button
					aria-label="Refresh"
					class="icon-button size-6"
					type="button"
					{...heldBack}
					onclick={manualRefetch.refetch}
				>
					<Icon
						icon={manualRefetch.status === 'success' ? mdiCheck : mdiRefresh}
						size="sm"
					/>
				</button>
			{/snippet}
		</HeldBack>
		<span class="text-subtle-2 shrink-0">
			{manualRefetch.status === 'failed' ? 'Refresh failed' : 'Paused'}
		</span>
	{:else}
		<span
			id={rateLabelId}
			class="text-subtle-2 shrink-0"
		>
			Updates
		</span>
		<div class="max-w-40 min-w-0 flex-1">
			<Select
				bind:value={() => selectedRate, pickRate}
				aria-labelledby={rateLabelId}
				items={rateItems}
			/>
		</div>
	{/if}
	<!-- The visible "Paused" and "Updates" text is not a live region. -->
	<span
		class="sr-only"
		role="status"
	>
		{manualRefetch.announcement}
	</span>
</div>
