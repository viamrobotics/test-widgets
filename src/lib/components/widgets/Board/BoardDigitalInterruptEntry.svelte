<!--
@component
One named digital interrupt in `Board.DigitalInterrupt`'s list: its polled count. Reads only.
Status text goes to `onstatuschange` and every error to the enclosing section's indicator.
-->
<script lang="ts">
	import { BoardClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import { useReportedError } from '#lib/components/MediaFrame/useReportedError.svelte.js'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { formatNumeric } from '#lib/format.js'

	import type { NamedEntryArgs } from './board-entry-args'
	import type { BoardNameEntryProps } from './board-name-entry-props'
	import type { PollOptions } from './board-poll-options'

	import BoardNamedEntry from './BoardNamedEntry.svelte'
	import { retryKeepingFocus } from './retry-keeping-focus'

	const {
		partID,
		resourceName,
		name,
		refetchInterval,
		polledQueries,
		onremove,
		onstatuschange,
	}: BoardNameEntryProps = $props()

	const client = createResourceClient(
		BoardClient,
		() => partID,
		() => resourceName
	)

	// A failed read stops this row's poll. Retry starts it again once a read succeeds.
	let isPolling = $state(true)
	let readoutRow = $state<HTMLDivElement>()

	const countQuery = createResourceQuery(
		client,
		'getDigitalInterruptValue',
		interruptArgs,
		pollOptions
	)

	const countText = $derived(
		countQuery.isError || countQuery.data === undefined
			? undefined
			: formatNumeric(countQuery.data, 0)
	)

	const statusText = $derived(countQuery.isError ? `${name} is not polling` : '')

	$effect(() => polledQueries.register(name, () => [countQuery]))

	useReportedError(() => countQuery.error)

	$effect(() => {
		if (countQuery.isError) isPolling = false
	})

	$effect(() => {
		onstatuschange(statusText, countQuery.isError)
	})

	function interruptArgs(): NamedEntryArgs {
		return [name]
	}

	function pollOptions(): PollOptions {
		return {
			refetchInterval: isPolling ? refetchInterval.current : false,
		}
	}

	async function retry() {
		const result = await countQuery.refetch()
		if (result.isSuccess) isPolling = true
	}
</script>

<BoardNamedEntry
	{name}
	removeLabel={`Remove digital interrupt ${name}`}
	{onremove}
>
	{#snippet value()}
		<div
			bind:this={readoutRow}
			class="min-w-0 outline-none [&_.readout-value]:inline-block [&_.readout-value]:min-w-[4ch]"
			tabindex="-1"
		>
			<ReadoutRow
				label="Value"
				value={countText}
			>
				{#if countQuery.isError}
					<button
						aria-label={`Retry value of digital interrupt ${name}`}
						class="button button-dark button-compact"
						type="button"
						onclick={(event) => retryKeepingFocus(event.currentTarget, retry, () => readoutRow)}
					>
						Retry
					</button>
				{/if}
			</ReadoutRow>
		</div>
	{/snippet}
</BoardNamedEntry>
