<script
	lang="ts"
	module
>
	const REFETCHING_NOTICE_DELAY_MS = 250
</script>

<script lang="ts">
	import type { QueryObserverResult } from '@tanstack/svelte-query'

	import { mdiCheck, mdiPause, mdiPlay, mdiRefresh } from '@mdi/js'
	import { Select } from '@viamrobotics/prime-controls'
	import { Icon } from '@viamrobotics/prime-ui'
	import { tick } from 'svelte'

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

	let refetchesInFlight = 0
	let hasFailedRefetch = false
	let isDestroyed = false
	let refetchingNoticeTimeout: number | undefined
	let idleTimeout: number | undefined

	let refetchState = $state<'idle' | 'success' | 'refetching' | 'failed'>('idle')

	// Read by a screen reader only. The visible "Paused" and "Updates" text is not a live region.
	let announcement = $state('')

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

	// Clearing first, then setting after a tick, makes a repeated message announce again.
	async function announce(message: string) {
		announcement = ''
		await tick()
		announcement = message
	}

	function togglePause() {
		if (isPaused) {
			refetchInterval.current = refetchInterval.resumeInterval
			refetchState = 'idle'
			announcement = 'Updates resumed'
			return
		}

		refetchInterval.resumeInterval = refetchInterval.current
		refetchInterval.current = RefetchIntervals.MANUAL
		announcement = 'Updates paused'
	}

	async function refetchQueries() {
		refetchesInFlight += 1
		window.clearTimeout(refetchingNoticeTimeout)
		window.clearTimeout(idleTimeout)
		// Delayed, so a quick refetch does not flash the status.
		refetchingNoticeTimeout = window.setTimeout(() => {
			refetchState = 'refetching'
			void announce('Refreshing')
		}, REFETCHING_NOTICE_DELAY_MS)

		// A refetch settles with its error rather than throwing. A rejection counts as failed too.
		const failures = await Promise.all(
			queries.map(async (query) => {
				try {
					const result = await query.refetch()
					return result.isError
				} catch {
					return true
				}
			})
		)

		if (failures.includes(true)) hasFailedRefetch = true
		refetchesInFlight -= 1
		if (refetchesInFlight > 0 || isDestroyed) return
		window.clearTimeout(refetchingNoticeTimeout)
		if (hasFailedRefetch) {
			hasFailedRefetch = false
			refetchState = 'failed'
			void announce('Refresh failed')
			return
		}

		refetchState = 'success'
		void announce('Refreshed')
		idleTimeout = window.setTimeout(() => {
			refetchState = 'idle'
		}, refetchNotifyDurationMs)
	}

	$effect(() => {
		return () => {
			isDestroyed = true
			window.clearTimeout(refetchingNoticeTimeout)
			window.clearTimeout(idleTimeout)
		}
	})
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
		<button
			aria-label="Refresh"
			class="icon-button size-6"
			type="button"
			onclick={refetchQueries}
		>
			<Icon
				icon={refetchState === 'success' ? mdiCheck : mdiRefresh}
				size="sm"
			/>
		</button>
		<span class="text-subtle-2 shrink-0">
			{refetchState === 'failed' ? 'Refresh failed' : 'Paused'}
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
	<span
		class="sr-only"
		role="status"
	>
		{announcement}
	</span>
</div>
