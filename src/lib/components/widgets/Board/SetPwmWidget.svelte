<!--
@component
Sets a pin's PWM duty cycle with `SetPWM`. It shares the pin's conflict group with `SetGpio`,
`SetPwmFrequency`, `GetGpio`, and the writes in `Pin`, so while one call on the pin is in flight the
others on it are held back and a press is dropped, never queued. A call on another pin stays live.
It takes an optional `pin` prop. Set, the widget draws no Pin field, and an empty `pin` holds
Execute back with a hint. The pin must support PWM on the board.
-->
<script
	module
	lang="ts"
>
	const MIN_DUTY_CYCLE = 0
	const MAX_DUTY_CYCLE = 100
	const DEFAULT_DUTY_CYCLE = 50
	const VALUE_HINT = 'Enter a duty cycle from 0 to 100 to execute.'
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

	import { PERCENT } from '../../percent'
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

	const setPWMMutation = createResourceMutation(client, 'setPWM')
	const { pinGuard } = untrack(() => useBoardState(partID, resourceName))

	let ownPin = $state('')
	let dutyCycle = $state<number | undefined>(DEFAULT_DUTY_CYCLE)

	const activePin = $derived((sharedPin ?? ownPin).trim())
	const hasPin = $derived(activePin !== '')
	const isDutyCycleValid = $derived(
		dutyCycle !== undefined &&
			Number.isFinite(dutyCycle) &&
			dutyCycle >= MIN_DUTY_CYCLE &&
			dutyCycle <= MAX_DUTY_CYCLE
	)

	const canExecute = $derived(hasPin && isDutyCycleValid)
	const guard = $derived(pinGuard(activePin))

	const blockedReason = $derived.by(() => {
		if (!hasPin) return missingPinReason(sharedPin === undefined)
		if (!isDutyCycleValid) return VALUE_HINT
		return guard.isBusy ? PIN_BUSY_REASON : undefined
	})

	function execute() {
		if (!canExecute || dutyCycle === undefined) return
		const dutyCycleFraction = dutyCycle / PERCENT
		void guard.run(() => setPWMMutation.mutateAsync([activePin, dutyCycleFraction]))
	}
</script>

<ApiSection
	class="@container flex-col gap-2"
	method="SetPWM"
	api={ResourceTriplets.Board}
	mutations={[setPWMMutation]}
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
			bind:value={dutyCycle}
			label="Duty cycle"
			class="min-w-40 flex-1"
			hint="Accepts 0 to 100. Sent to the board as a fraction from 0 to 1."
			suffix="%"
			min={MIN_DUTY_CYCLE}
			max={MAX_DUTY_CYCLE}
			step={1}
			state={isDutyCycleValid ? undefined : 'error'}
			clearable
			aria-describedby={isDutyCycleValid ? undefined : valueHintId}
		/>
	</div>
	{#if !isDutyCycleValid}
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
