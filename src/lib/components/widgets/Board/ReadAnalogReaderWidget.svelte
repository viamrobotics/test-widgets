<!--
@component
Reads an analog reader by name with `ReadAnalogReader` when Get is pressed, and draws the value on a
track from the reader's minimum to its maximum. It is a mutation, not a polled query, so the person
decides when it runs. It joins no conflict group, so Get stays live while any write is in flight. It
takes no config props. The board must have the named analog reader configured.
-->
<script lang="ts">
	import { TextField } from '@viamrobotics/prime-controls'
	import { BoardClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { formatNumeric } from '#lib/format.js'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import { MISSING_VALUE } from '../../missing-value'
	import { PERCENT } from '../../percent'
	import { type AnalogReading, MISSING_NAME_REASON, READER_PLACEHOLDER } from './read-analog-reader'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		BoardClient,
		() => partID,
		() => resourceName
	)

	// A read the user asks for, so it is a mutation rather than a polled query.
	const readMutation = createResourceMutation(client, 'readAnalogReader')

	let reader = $state('')
	let latestReading = $state.raw<{ reader: string; value: AnalogReading }>()

	const trimmedReader = $derived(reader.trim())
	const blockedReason = $derived(trimmedReader === '' ? MISSING_NAME_REASON : undefined)
	// A reading belongs to the reader it came from, so it hides when the reader changes.
	const reading = $derived(
		latestReading?.reader === trimmedReader ? latestReading.value : undefined
	)

	const hasRange = $derived(reading !== undefined && reading.maxRange > reading.minRange)

	const markerPercent = $derived.by(() => {
		if (reading === undefined || !hasRange) return 0
		const span = reading.maxRange - reading.minRange
		const fraction = (reading.value - reading.minRange) / span
		return Math.min(PERCENT, Math.max(0, fraction * PERCENT))
	})

	function formatReadingValue(value: number | undefined) {
		return value === undefined ? MISSING_VALUE : formatNumeric(value, 0)
	}

	async function read() {
		if (trimmedReader === '') return
		const readerToRead = trimmedReader
		try {
			const response = await readMutation.mutateAsync([readerToRead])
			latestReading = { reader: readerToRead, value: response }
		} catch {
			// The mutation's error reaches the section's indicator.
		}
	}
</script>

<ApiSection
	class="flex-col gap-2"
	method="ReadAnalogReader"
	api={ResourceTriplets.Board}
	mutations={[readMutation]}
>
	<div class="flex flex-wrap items-end gap-2">
		<TextField
			bind:value={reader}
			label="Analog reader"
			class="min-w-40 flex-1"
			placeholder={READER_PLACEHOLDER}
		/>
		<div class="ml-auto">
			<HeldBack reason={blockedReason}>
				{#snippet children(heldBack)}
					<button
						class="button button-dark button-compact"
						type="button"
						{...heldBack}
						onclick={read}
					>
						Get
					</button>
				{/snippet}
			</HeldBack>
		</div>
	</div>
	<div
		aria-label="Value"
		class="flex items-center gap-2"
		role="group"
	>
		<span class="text-subtle-1 text-xs">Value</span>
		<output class="readout font-roboto-mono">
			<span class="readout-value">{formatReadingValue(reading?.value)}</span>
		</output>
	</div>
	{#if reading !== undefined && hasRange}
		<div
			aria-label="Range"
			class="flex flex-col gap-1"
			role="group"
		>
			<span class="text-subtle-1 text-xs">Range</span>
			<div
				class="bg-gray-3 relative mt-1 h-1 rounded-sm"
				aria-hidden="true"
			>
				<!-- Clamped by its own 0.125rem width, so the marker at the maximum stays on the track. -->
				<span
					class="bg-gray-8 absolute -top-0.5 h-2 w-0.5"
					style:left="min({markerPercent}%, 100% - 0.125rem)"
				></span>
			</div>
			<div class="text-subtle-2 flex justify-between text-xs">
				<span>{formatReadingValue(reading.minRange)}</span>
				<span>{formatReadingValue(reading.maxRange)}</span>
			</div>
		</div>
	{/if}
	<div
		aria-label="Step size"
		class="flex items-center gap-2"
		role="group"
	>
		<span class="text-subtle-1 text-xs">Step size</span>
		<output class="readout font-roboto-mono">
			<span class="readout-value">{formatReadingValue(reading?.stepSize)}</span>
		</output>
	</div>
</ApiSection>
