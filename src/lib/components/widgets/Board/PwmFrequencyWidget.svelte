<!--
@component
Reads a pin's PWM frequency in hertz with `GetPWMFrequency` when Get is pressed. The board answers
from stored state, so the read does not change the pin and the widget joins no conflict group. It is
a mutation so the person decides when it runs. It takes an optional `pin` prop. Set, the widget
draws no Pin field, and an empty `pin` holds Get back with a hint. The pin must support PWM on the
board.
-->
<script
	module
	lang="ts"
>
	const FREQUENCY_DECIMALS = 0
</script>

<script lang="ts">
	import { TextField } from '@viamrobotics/prime-controls'
	import { BoardClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { formatNumeric } from '#lib/format.js'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import { PIN_PLACEHOLDER } from './board-pin-field'
	import { missingPinReason } from './pin-held-back-reason'

	interface Props {
		partID: string
		resourceName: string
		/** The pin to read. Set, the widget draws no `Pin` field, and `''` disables Get. */
		pin?: string
	}

	const { partID, resourceName, pin: sharedPin }: Props = $props()

	const client = createResourceClient(
		BoardClient,
		() => partID,
		() => resourceName
	)

	// The board reads the frequency from stored state, so this does not change the pin. It stays a mutation so the user decides when it runs.
	const getFrequencyMutation = createResourceMutation(client, 'getPWMFrequency')

	let ownPin = $state('')
	let reading = $state.raw<{ pin: string; frequencyHz: number }>()

	const activePin = $derived((sharedPin ?? ownPin).trim())
	const hasPin = $derived(activePin !== '')
	const blockedReason = $derived(hasPin ? undefined : missingPinReason(sharedPin === undefined))
	// A reading belongs to the pin it came from, so it hides when the pin changes.
	const frequencyHz = $derived(reading?.pin === activePin ? reading.frequencyHz : undefined)
	const frequencyText = $derived(
		frequencyHz === undefined ? undefined : formatNumeric(frequencyHz, FREQUENCY_DECIMALS)
	)

	function readFrequency() {
		if (!hasPin) return
		const pinToRead = activePin
		getFrequencyMutation.mutate([pinToRead], {
			onSuccess: (value) => {
				reading = { pin: pinToRead, frequencyHz: value }
			},
		})
	}
</script>

<ApiSection
	class="flex-col gap-2"
	method="PWMFrequency"
	api={ResourceTriplets.Board}
	mutations={[getFrequencyMutation]}
>
	<div class="flex flex-wrap items-end gap-2">
		{#if sharedPin === undefined}
			<TextField
				bind:value={ownPin}
				label="Pin"
				class="min-w-40 flex-1"
				placeholder={PIN_PLACEHOLDER}
			/>
		{/if}
		<div class="ml-auto">
			<HeldBack reason={blockedReason}>
				{#snippet children(heldBack)}
					<button
						class="button button-dark button-compact"
						type="button"
						{...heldBack}
						onclick={readFrequency}
					>
						Get
					</button>
				{/snippet}
			</HeldBack>
		</div>
	</div>
	<div role="status">
		<ReadoutRow
			label="Frequency"
			value={frequencyText}
			suffix="Hz"
		/>
	</div>
</ApiSection>
