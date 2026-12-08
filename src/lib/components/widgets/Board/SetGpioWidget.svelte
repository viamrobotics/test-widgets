<!--
@component
Sets a GPIO pin high or low with `SetGPIO`. It shares the pin's conflict group with `SetPwm`,
`SetPwmFrequency`, `GetGpio`, and the level, duty cycle, and frequency writes in `Pin`, so while one
call on the pin is in flight the others on it are held back and a press is dropped, never queued. A
call on another pin stays live. It takes an optional `pin` prop. Set, the widget draws no Pin field,
and an empty `pin` holds Execute back with a hint. The pin must be a GPIO pin the board exposes.
-->
<script
	module
	lang="ts"
>
	const LEVEL_ITEMS = [
		{ value: 'low', label: 'Low' },
		{ value: 'high', label: 'High' },
	]

	const HIGH_LEVEL = 'high'
</script>

<script lang="ts">
	import { mdiPlayCircleOutline } from '@mdi/js'
	import { TextField, ToggleButtons } from '@viamrobotics/prime-controls'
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
		/** The pin to write. Set, the widget draws no `Pin` field, and `''` disables Execute with a hint. */
		pin?: string
	}

	const { partID, resourceName, pin }: Props = $props()

	const client = createResourceClient(
		BoardClient,
		() => partID,
		() => resourceName
	)

	const setGPIOMutation = createResourceMutation(client, 'setGPIO')
	const { pinGuard } = untrack(() => useBoardState(partID, resourceName))

	let ownPin = $state('')
	let level = $state(HIGH_LEVEL)

	const hasOwnPinField = $derived(pin === undefined)
	const activePin = $derived(pin ?? ownPin)
	const trimmedPin = $derived(activePin.trim())
	const isPinMissing = $derived(trimmedPin === '')
	const guard = $derived(pinGuard(trimmedPin))
	const blockedReason = $derived.by(() => {
		if (isPinMissing) return missingPinReason(hasOwnPinField)
		return guard.isBusy ? PIN_BUSY_REASON : undefined
	})

	function execute() {
		if (blockedReason !== undefined) return
		void guard.run(() => setGPIOMutation.mutateAsync([trimmedPin, level === HIGH_LEVEL]))
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="SetGPIO"
	api={ResourceTriplets.Board}
	mutations={[setGPIOMutation]}
>
	<div class="field-grid gap-y-2">
		{#if hasOwnPinField}
			<TextField
				bind:value={ownPin}
				label="Pin"
				class="max-w-40"
				placeholder={PIN_PLACEHOLDER}
			/>
		{/if}
		<ToggleButtons
			bind:value={level}
			label="Level"
			items={LEVEL_ITEMS}
		/>
	</div>
	<div class="flex justify-end">
		<HeldBack reason={blockedReason}>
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
