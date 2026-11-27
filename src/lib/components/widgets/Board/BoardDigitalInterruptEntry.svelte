<!--
@component
One named digital interrupt in `Board.DigitalInterrupt`'s list: its polled count. Reads only.
Status text goes to `onStatusChange` and every error to the enclosing section's indicator.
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

	const client = createResourceClient(
		BoardClient,
		() => partID,
		() => resourceName
	)

	// A failed read stops this row's poll. Retry starts it again once a read succeeds.
	let isPolling = $state(true)
	let readoutRow = $state<HTMLDivElement>()

	const interruptArgs = (): [name: string] => [name]
	const pollOptions = (): { refetchInterval: number | false } => ({
		refetchInterval: isPolling ? refetchInterval.current : false,
	})

	const countQuery = createResourceQuery(
		client,
		'getDigitalInterruptValue',
		interruptArgs,
		pollOptions
	)

	$effect(() => polledQueries.register(name, () => [countQuery]))

	useReportedError(() => countQuery.error)

	$effect(() => {
		if (countQuery.isError) isPolling = false
	})

	const retry = async () => {
		const result = await countQuery.refetch()
		if (result.isSuccess) isPolling = true
	}

	const countText = $derived(
		countQuery.isError || countQuery.data === undefined
			? undefined
			: formatNumeric(countQuery.data, 0)
	)

	const statusText = $derived(countQuery.isError ? `${name} is not polling` : '')

	$effect(() => {
		onStatusChange(statusText)
	})
</script>

<BoardNamedEntry
	{name}
	removeLabel={`Remove digital interrupt ${name}`}
	{onRemove}
>
	<div
		bind:this={readoutRow}
		tabindex="-1"
		class="outline-none"
	>
		<ReadoutRow
			label="Value"
			value={countText}
		>
			{#if countQuery.isError}
				<button
					type="button"
					class="button button-dark button-xs"
					aria-label={`Retry value of digital interrupt ${name}`}
					onclick={(event) => retryKeepingFocus(event.currentTarget, retry, () => readoutRow)}
				>
					Retry
				</button>
			{/if}
		</ReadoutRow>
	</div>
</BoardNamedEntry>
