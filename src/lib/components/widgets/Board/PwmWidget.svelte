<!--
@component
Reads a pin's PWM duty cycle with `GetPWM` when Get is pressed. The board answers from stored state,
so the read does not change the pin and the widget joins no conflict group. It is a mutation so the
person decides when it runs. It takes an optional `pin` prop. Set, the widget draws no Pin field,
and an empty `pin` holds Get back with a hint. The pin must support PWM on the board.
-->
<script
	module
	lang="ts"
>
	const DUTY_CYCLE_DECIMALS = 2
</script>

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

	// A read the person asks for, so it is a mutation rather than a polled query.
	const getDutyCycleMutation = createResourceMutation(client, 'getPWM')

	const id = $props.id()
	const labelId = `${id}-label`

	let ownPin = $state('')
	let reading = $state.raw<{ pin: string; dutyCycleFraction: number }>()

	const activePin = $derived((sharedPin ?? ownPin).trim())
	const hasPin = $derived(activePin !== '')
	const blockedReason = $derived(hasPin ? undefined : missingPinReason(sharedPin === undefined))
	// A reading belongs to the pin it came from, so it hides when the pin changes.
	const dutyCycleFraction = $derived(
		reading?.pin === activePin ? reading.dutyCycleFraction : undefined
	)

	const dutyCycleText = $derived(
		dutyCycleFraction === undefined
			? MISSING_VALUE
			: formatNumeric(dutyCycleFraction * PERCENT, DUTY_CYCLE_DECIMALS)
	)

	function readDutyCycle() {
		if (!hasPin) return
		const pinToRead = activePin
		getDutyCycleMutation.mutate([pinToRead], {
			onSuccess: (value) => {
				reading = { pin: pinToRead, dutyCycleFraction: value }
			},
		})
	}
</script>

<ApiSection
	class="flex-col gap-2"
	method="PWM"
	api={ResourceTriplets.Board}
	mutations={[getDutyCycleMutation]}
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
						onclick={readDutyCycle}
					>
						Get
					</button>
				{/snippet}
			</HeldBack>
		</div>
	</div>
	<div
		aria-labelledby={labelId}
		class="flex flex-col gap-1"
		role="group"
	>
		<span
			id={labelId}
			class="text-subtle-1 text-xs"
		>
			Duty cycle
		</span>
		<output class="readout font-roboto-mono">
			<span class="readout-value">{dutyCycleText}</span>
			<span class="readout-suffix">%</span>
		</output>
	</div>
</ApiSection>
