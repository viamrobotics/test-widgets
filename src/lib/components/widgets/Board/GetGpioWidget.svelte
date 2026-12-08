<!--
@component
Reads a GPIO pin's level with `GetGPIO` when Get is pressed, and shows High or Low for the pin that
was read. It is a mutation, not a polled query, because reading a pin switches it from write to read
and can end a drive. For that reason it joins the pin's conflict group with `SetGpio`, `SetPwm`,
`SetPwmFrequency`, and the writes in `Pin`, so Get is held back while a call on the same pin is in
flight. It takes an optional `pin` prop. Set, the widget draws no Pin field, and an empty `pin`
holds Get back with a hint.
-->
<script
	module
	lang="ts"
>
	const STATE_DOT_LABEL = 'Pin state'
</script>

<script lang="ts">
	import { TextField } from '@viamrobotics/prime-controls'
	import { StatusDot } from '@viamrobotics/prime-ui'
	import { BoardClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	import { MISSING_VALUE } from '../../missing-value'
	import { PIN_PLACEHOLDER } from './board-pin-field'
	import { useBoardState } from './board-state'
	import { missingPinReason, PIN_BUSY_REASON } from './pin-held-back-reason'

	interface Props {
		partID: string
		resourceName: string
		/** The pin to read. Set, the widget draws no `Pin` field, and `''` disables Get with a hint. */
		pin?: string
	}

	const { partID, resourceName, pin }: Props = $props()

	const id = $props.id()
	const labelId = `${id}-label`

	const client = createResourceClient(
		BoardClient,
		() => partID,
		() => resourceName
	)

	// Reading a pin switches it from write to read, so the person triggers it and it joins the pin's group.
	const getGPIOMutation = createResourceMutation(client, 'getGPIO')
	const { pinGuard } = untrack(() => useBoardState(partID, resourceName))

	let ownPin = $state('')
	let reading = $state.raw<{ pin: string; isHigh: boolean }>()

	const hasOwnPinField = $derived(pin === undefined)
	const activePin = $derived(pin ?? ownPin)
	const trimmedPin = $derived(activePin.trim())
	const isPinMissing = $derived(trimmedPin === '')
	// A reading belongs to the pin it came from, so it hides when the pin changes.
	const isPinHigh = $derived(reading?.pin === trimmedPin ? reading.isHigh : undefined)
	const stateText = $derived(isPinHigh ? 'High' : 'Low')
	const guard = $derived(pinGuard(trimmedPin))

	const blockedReason = $derived.by(() => {
		if (isPinMissing) return missingPinReason(hasOwnPinField)
		return guard.isBusy ? PIN_BUSY_REASON : undefined
	})

	async function readPin() {
		if (blockedReason !== undefined) return
		const pinToRead = trimmedPin
		let isHigh: boolean | undefined
		const outcome = await guard.run(async () => {
			isHigh = await getGPIOMutation.mutateAsync([pinToRead])
		})

		// A failed read keeps the last reading. The section's error indicator reports the failure.
		if (outcome === 'succeeded' && isHigh !== undefined) reading = { pin: pinToRead, isHigh }
	}
</script>

{#snippet getButton()}
	<div class="ml-auto">
		<HeldBack reason={blockedReason}>
			{#snippet children(heldBack)}
				<button
					class="button button-dark button-compact"
					type="button"
					{...heldBack}
					onclick={readPin}
				>
					Get
				</button>
			{/snippet}
		</HeldBack>
	</div>
{/snippet}

<ApiSection
	class="grow flex-col gap-2"
	method="GetGPIO"
	api={ResourceTriplets.Board}
	mutations={[getGPIOMutation]}
>
	{#if hasOwnPinField}
		<div class="flex flex-wrap items-end gap-2">
			<TextField
				bind:value={ownPin}
				label="Pin"
				class="min-w-40 flex-1"
				placeholder={PIN_PLACEHOLDER}
			/>
			{@render getButton()}
		</div>
	{:else}
		<div class="flex justify-end">
			{@render getButton()}
		</div>
	{/if}
	<div
		aria-labelledby={labelId}
		class="flex items-center gap-1"
		role="group"
	>
		<span
			id={labelId}
			class="text-subtle-1 shrink-0 text-xs"
		>
			State
		</span>
		<output class="readout font-roboto-mono">
			<span class="readout-value inline-flex items-center gap-2">
				{#if isPinHigh === undefined}
					{MISSING_VALUE}
				{:else}
					<StatusDot
						label={STATE_DOT_LABEL}
						state={isPinHigh ? 'success' : 'disabled'}
					/>
					{stateText}
				{/if}
			</span>
		</output>
	</div>
</ApiSection>
