<!--
@component
One named analog reader in `Board.AnalogReader`'s list: its polled value on a range track from the
reader's minimum to maximum. Reads only. Status text goes to `onStatusChange` and every error to the
enclosing section's indicator.
-->
<script lang="ts">
	import { BoardClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import { useReportedError } from '#lib/components/MediaFrame/use-reported-error.svelte.js'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { formatNumeric } from '#lib/format.js'

	import type { BoardNameEntryProps } from './board-name-entry-props'

	import BoardNamedEntry from './BoardNamedEntry.svelte'
	import { retryKeepingFocus } from './retry-keeping-focus'

	const {
		partID,
		resourceName,
		name,
		refetchInterval,
		polledQueries,
		onRemove,
		onStatusChange,
	}: BoardNameEntryProps = $props()

	const PERCENT = 100
	const MISSING_VALUE = '-'

	const client = createResourceClient(
		BoardClient,
		() => partID,
		() => resourceName
	)

	// A failed read stops this row's poll. Retry starts it again once a read succeeds.
	let isPolling = $state(true)
	let readoutRow = $state<HTMLDivElement>()

	const readerArgs = (): [name: string] => [name]
	const pollOptions = (): { refetchInterval: number | false } => ({
		refetchInterval: isPolling ? refetchInterval.current : false,
	})

	const readQuery = createResourceQuery(client, 'readAnalogReader', readerArgs, pollOptions)

	$effect(() => polledQueries.register(name, () => [readQuery]))

	useReportedError(() => readQuery.error)

	$effect(() => {
		if (readQuery.isError) isPolling = false
	})

	const retry = async () => {
		const result = await readQuery.refetch()
		if (result.isSuccess) isPolling = true
	}

	const reading = $derived(readQuery.isError ? undefined : readQuery.data)
	const hasRange = $derived(reading !== undefined && reading.maxRange > reading.minRange)

	const markerPercent = $derived.by(() => {
		if (reading === undefined || !hasRange) return 0
		const fraction = (reading.value - reading.minRange) / (reading.maxRange - reading.minRange)
		return Math.min(PERCENT, Math.max(0, fraction * PERCENT))
	})

	const formatReading = (value: number | undefined) =>
		value === undefined ? MISSING_VALUE : formatNumeric(value, 0)

	const statusText = $derived(readQuery.isError ? `${name} is not polling` : '')

	$effect(() => {
		onStatusChange(statusText)
	})
</script>

<BoardNamedEntry
	{name}
	removeLabel={`Remove analog reader ${name}`}
	{onRemove}
>
	<div
		bind:this={readoutRow}
		tabindex="-1"
		class="outline-none"
	>
		<ReadoutRow
			label="Value"
			value={reading === undefined ? undefined : formatReading(reading.value)}
		>
			{#if readQuery.isError}
				<button
					type="button"
					class="button button-dark button-xs"
					aria-label={`Retry value of analog reader ${name}`}
					onclick={(event) => retryKeepingFocus(event.currentTarget, retry, () => readoutRow)}
				>
					Retry
				</button>
			{/if}
		</ReadoutRow>
	</div>

	{#if reading !== undefined && hasRange}
		<div
			role="group"
			aria-label={`Range of analog reader ${name}`}
			class="flex flex-col gap-1"
		>
			<div
				aria-hidden="true"
				class="bg-gray-3 relative mt-1 h-1 rounded-sm"
			>
				<!-- Clamped by its own 0.125rem width, so the marker at the maximum stays on the track. -->
				<span
					class="bg-gray-8 absolute -top-0.5 h-2 w-0.5"
					style:left="min({markerPercent}%, 100% - 0.125rem)"
				></span>
			</div>
			<div class="text-subtle-2 flex justify-between text-xs">
				<span>{formatReading(reading.minRange)}</span>
				<span>{formatReading(reading.maxRange)}</span>
			</div>
		</div>
	{/if}
</BoardNamedEntry>
