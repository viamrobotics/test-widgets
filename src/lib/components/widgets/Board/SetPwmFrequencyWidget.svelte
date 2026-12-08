<!--
@component
Sets a pin's PWM frequency in hertz with `SetPWMFrequency`. It shares the pin's conflict group with
`SetGpio`, `SetPwm`, `GetGpio`, and the writes in `Pin`, so while one call on the pin is in flight
the others on it are held back and a press is dropped, never queued. A call on another pin stays
live. It takes an optional `pin` prop. Set, the widget draws no Pin field, and an empty `pin` holds
Execute back with a hint. The pin must support PWM on the board.
-->
<script
	module
	lang="ts"
>
	const MIN_FREQUENCY_HZ = 0
	const DEFAULT_FREQUENCY_HZ = 0
	const VALUE_HINT = 'Enter a whole number of hertz to execute.'
</script>

<script lang="ts">
	import { mdiPlayCircleOutline } from '@mdi/js'
	import { NumberField, TextField } from '@viamrobotics/prime-controls'
	import { Icon } from '@viamrobotics/prime-ui'
	import { BoardClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	import { PIN_PLACEHOLDER } from './board-pin-field'
	import { useBoardState } from './board-state'
	import { missingPinReason, PIN_BUSY_REASON } from './pin-held-back-reason'

	interface Props {
		partID: string
		resourceName: string
		/** The pin to set. Set, the widget draws no `Pin` field, and `''` disables Execute. */
		pin?: string
	}

	const { partID, resourceName, pin: sharedPin }: Props = $props()

	const id = $props.id()
	const valueHintId = `${id}-value`

	const client = createResourceClient(
		BoardClient,
		() => partID,
		() => resourceName
	)

	const setFrequencyMutation = createResourceMutation(client, 'setPWMFrequency')
	const { pinGuard } = untrack(() => useBoardState(partID, resourceName))

	let ownPin = $state('')
	let frequencyHz = $state<number | undefined>(DEFAULT_FREQUENCY_HZ)

	const activePin = $derived((sharedPin ?? ownPin).trim())
	const hasPin = $derived(activePin !== '')
	// The board takes whole hertz, a uint64.
	const isFrequencyValid = $derived(
		frequencyHz !== undefined && Number.isInteger(frequencyHz) && frequencyHz >= MIN_FREQUENCY_HZ
	)

	const canExecute = $derived(hasPin && isFrequencyValid)
	const guard = $derived(pinGuard(activePin))

	const blockedReason = $derived.by(() => {
		if (!hasPin) return missingPinReason(sharedPin === undefined)
		if (!isFrequencyValid) return VALUE_HINT
		return guard.isBusy ? PIN_BUSY_REASON : undefined
	})

	function execute() {
		if (!canExecute || frequencyHz === undefined) return
		const frequencyToSend = frequencyHz
		void guard.run(() => setFrequencyMutation.mutateAsync([activePin, frequencyToSend]))
	}
</script>

<ApiSection
	class="@container flex-col gap-2"
	method="SetPWMFrequency"
	api={ResourceTriplets.Board}
	mutations={[setFrequencyMutation]}
>
	<div class="flex flex-col gap-2 @min-[22.5rem]:flex-row @min-[22.5rem]:items-end">
		{#if sharedPin === undefined}
			<TextField
				bind:value={ownPin}
				label="Pin"
				class="min-w-40 flex-1"
				placeholder={PIN_PLACEHOLDER}
			/>
		{/if}
		<NumberField
			bind:value={frequencyHz}
			label="Frequency"
			class="min-w-40 flex-1"
			suffix="Hz"
			min={MIN_FREQUENCY_HZ}
			step={1}
			state={isFrequencyValid ? undefined : 'error'}
			clearable
			aria-describedby={isFrequencyValid ? undefined : valueHintId}
		/>
	</div>
	{#if !isFrequencyValid}
		<span
			id={valueHintId}
			class="text-subtle-1 text-xs"
		>
			{VALUE_HINT}
		</span>
	{/if}
	<div class="flex justify-end">
		<HeldBack
			reason={blockedReason}
			reasonId={blockedReason === VALUE_HINT ? valueHintId : undefined}
		>
			{#snippet children(heldBack)}
				<button
					class="button button-dark button-compact"
					type="button"
					{...heldBack}
					onclick={execute}
				>
					<Icon icon={mdiPlayCircleOutline} />
					Execute
				</button>
			{/snippet}
		</HeldBack>
	</div>
</ApiSection>
