<!--
@component
Writes a whole-number value to an analog writer with `WriteAnalog`. Each analog writer has its own
conflict group, so while one call to a writer is in flight the other calls to that writer are held
back and a press is dropped, never queued. A call to another writer stays live. It takes an optional
`pin` prop. Set, the widget draws no Pin field, and an empty `pin` holds Execute back with a hint.
The board must have the named analog writer configured.
-->
<script
	module
	lang="ts"
>
	const PIN_PLACEHOLDER = 'a1'
	const VALUE_HINT = 'Enter a whole number to execute.'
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

	import { useBoardState } from './board-state'
	import { missingPinReason, PIN_BUSY_REASON } from './pin-held-back-reason'

	interface Props {
		partID: string
		resourceName: string
		/** The pin a host holds. Left out, the widget draws its own Pin field. */
		pin?: string
	}

	const { partID, resourceName, pin: hostPin }: Props = $props()

	const id = $props.id()
	const valueHintId = `${id}-value`

	const client = createResourceClient(
		BoardClient,
		() => partID,
		() => resourceName
	)

	const writeAnalogMutation = createResourceMutation(client, 'writeAnalog')
	const { analogWriterGuard } = untrack(() => useBoardState(partID, resourceName))

	let ownPin = $state('')
	let value = $state<number | undefined>(0)

	const hasHostPin = $derived(hostPin !== undefined)
	const activePin = $derived((hostPin ?? ownPin).trim())
	// The board takes whole numbers.
	const isValueValid = $derived(value !== undefined && Number.isInteger(value))
	const canExecute = $derived(activePin !== '' && isValueValid)
	const guard = $derived(analogWriterGuard(activePin))
	const blockedReason = $derived.by(() => {
		if (activePin === '') return missingPinReason(!hasHostPin)
		if (!isValueValid) return VALUE_HINT
		return guard.isBusy ? PIN_BUSY_REASON : undefined
	})

	function execute() {
		if (!canExecute || value === undefined) return
		const valueToSend = value
		void guard.run(() => writeAnalogMutation.mutateAsync([activePin, valueToSend]))
	}
</script>

<ApiSection
	class="flex-col gap-2"
	method="WriteAnalog"
	api={ResourceTriplets.Board}
	mutations={[writeAnalogMutation]}
>
	<div class="field-grid gap-y-2">
		{#if !hasHostPin}
			<TextField
				bind:value={ownPin}
				label="Pin"
				placeholder={PIN_PLACEHOLDER}
			/>
		{/if}
		<NumberField
			bind:value
			label="Value"
			step={1}
			state={isValueValid ? undefined : 'error'}
			clearable
			aria-describedby={isValueValid ? undefined : valueHintId}
		/>
		{#if !isValueValid}
			<span
				id={valueHintId}
				class="text-subtle-1 text-xs"
			>
				{VALUE_HINT}
			</span>
		{/if}
	</div>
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
