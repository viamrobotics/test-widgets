<!--
@component
Sends one event for a control, with an event name, a value, and an optional time that defaults to now, using `triggerEvent`. It takes no config props. Events for separate controls do not contradict each other, so it joins no conflict group and sends on every press.
-->
<script
	lang="ts"
	module
>
	// The event types the input controller API names. The field takes any other name too.
	const KNOWN_EVENT_NAMES = [
		'AllEvents',
		'Connect',
		'Disconnect',
		'ButtonPress',
		'ButtonRelease',
		'ButtonHold',
		'ButtonChange',
		'PositionChangeAbs',
		'PositionChangeRel',
	]

	const DEFAULT_EVENT = 'ButtonPress'
	const CONTROL_PLACEHOLDER = 'ButtonSouth'
	const TIME_PLACEHOLDER = 'Now'
	const TIME_HINT = 'A time such as 2026-01-31T10:00:00Z. Empty sends the current time.'
	const VALUE_STEP = 0.1
	const ZONED_TIME =
		/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/u

	const MISSING_CONTROL_REASON = 'Enter a control name.'
	const MISSING_EVENT_REASON = 'Enter an event name.'
	const MISSING_VALUE_REASON = 'Enter a value.'
	const INVALID_TIME_REASON = 'Enter a time such as 2026-01-31T10:00:00Z, or leave it empty.'
</script>

<script lang="ts">
	import { mdiPlayCircleOutline } from '@mdi/js'
	import { NumberField, TextField } from '@viamrobotics/prime-controls'
	import { FieldStates, Icon } from '@viamrobotics/prime-ui'
	import { InputControllerClient, type InputControllerEvent } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import FieldMessage from '#lib/components/FieldMessage.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import type { TriggerEventFieldName } from './trigger-event-field'

	import { buildEventTime } from './input-event-time'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const idPrefix = $props.id()
	const eventListId = `${idPrefix}-events`

	const client = createResourceClient(
		InputControllerClient,
		() => partID,
		() => resourceName
	)

	const triggerEventMutation = createResourceMutation(client, 'triggerEvent')

	let control = $state('')
	let eventName = $state(DEFAULT_EVENT)
	let controlValue = $state<number | undefined>(0)
	let time = $state('')
	// A field is marked invalid only after it has lost focus, so a half-typed entry such as a lone
	// `-` does not flash an error. The button is held back for it meanwhile.
	let blurredFields = $state<Record<TriggerEventFieldName, boolean>>({
		control: false,
		event: false,
		value: false,
		time: false,
	})

	const trimmedControl = $derived(control.trim())
	const trimmedEventName = $derived(eventName.trim())
	const trimmedTime = $derived(time.trim())
	const isValueValid = $derived(controlValue !== undefined && Number.isFinite(controlValue))
	// Undefined for an empty field, and NaN for text that is not a time.
	const chosenTimeMs = $derived(trimmedTime === '' ? undefined : parseTime(trimmedTime))
	const isTimeValid = $derived(chosenTimeMs === undefined || !Number.isNaN(chosenTimeMs))

	const invalidReasons = $derived<Record<TriggerEventFieldName, string | undefined>>({
		control: trimmedControl === '' ? MISSING_CONTROL_REASON : undefined,
		event: trimmedEventName === '' ? MISSING_EVENT_REASON : undefined,
		value: isValueValid ? undefined : MISSING_VALUE_REASON,
		time: isTimeValid ? undefined : INVALID_TIME_REASON,
	})
	const blockedReason = $derived(
		invalidReasons.control ?? invalidReasons.event ?? invalidReasons.value ?? invalidReasons.time
	)

	// `Date.parse` alone reads "1" as a date, and reads a time with no zone in the browser's zone.
	// It also refuses a date or clock that `Date.parse` would roll over, such as February 30.
	function parseTime(text: string) {
		const match = ZONED_TIME.exec(text)
		if (match === null) return Number.NaN
		// An unmatched seconds group is undefined, and `Number(undefined)` is NaN, so it reads as 0 first.
		const [year, month, day, hour, minute, second = 0] = match
			.slice(1)
			.map((group) => Number(group ?? 0))

		const rebuilt = new Date(Date.UTC(year ?? 0, (month ?? 1) - 1, day, hour, minute, second))
		const readsBack =
			rebuilt.getUTCFullYear() === year &&
			rebuilt.getUTCMonth() === (month ?? 1) - 1 &&
			rebuilt.getUTCDate() === day &&
			rebuilt.getUTCHours() === hour &&
			rebuilt.getUTCMinutes() === minute &&
			rebuilt.getUTCSeconds() === second

		return readsBack ? Date.parse(text) : Number.NaN
	}

	function markBlurred(field: TriggerEventFieldName) {
		blurredFields[field] = true
	}

	function messageFor(field: TriggerEventFieldName) {
		return blurredFields[field] ? invalidReasons[field] : undefined
	}

	function stateFor(field: TriggerEventFieldName) {
		return messageFor(field) === undefined ? undefined : FieldStates.Error
	}

	function buildEvent(eventValue: number): InputControllerEvent {
		return {
			event: trimmedEventName,
			control: trimmedControl,
			value: eventValue,
			time: buildEventTime(chosenTimeMs ?? Date.now()),
		}
	}

	function execute() {
		if (blockedReason !== undefined || controlValue === undefined) return
		triggerEventMutation.mutate([buildEvent(controlValue)])
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="TriggerEvent"
	api={ResourceTriplets.InputController}
	mutations={[triggerEventMutation]}
>
	<div class="field-grid gap-y-2">
		<FieldMessage
			message={messageFor('control')}
			state={stateFor('control')}
		>
			{#snippet children(field)}
				<TextField
					bind:value={control}
					label="Control"
					placeholder={CONTROL_PLACEHOLDER}
					state={stateFor('control')}
					onblur={() => markBlurred('control')}
					{...field}
				/>
			{/snippet}
		</FieldMessage>
		<FieldMessage
			message={messageFor('event')}
			state={stateFor('event')}
		>
			{#snippet children(field)}
				<TextField
					bind:value={eventName}
					label="Event"
					list={eventListId}
					state={stateFor('event')}
					onblur={() => markBlurred('event')}
					{...field}
				/>
			{/snippet}
		</FieldMessage>
		<datalist id={eventListId}>
			{#each KNOWN_EVENT_NAMES as name (name)}
				<option value={name}></option>
			{/each}
		</datalist>
		<FieldMessage
			message={messageFor('value')}
			state={stateFor('value')}
		>
			{#snippet children(field)}
				<NumberField
					bind:value={controlValue}
					label="Value"
					clearable
					step={VALUE_STEP}
					state={stateFor('value')}
					onblur={() => markBlurred('value')}
					{...field}
				/>
			{/snippet}
		</FieldMessage>
		<FieldMessage
			message={messageFor('time')}
			state={stateFor('time')}
		>
			{#snippet children(field)}
				<TextField
					bind:value={time}
					label="Time"
					hint={TIME_HINT}
					placeholder={TIME_PLACEHOLDER}
					state={stateFor('time')}
					onblur={() => markBlurred('time')}
					{...field}
				/>
			{/snippet}
		</FieldMessage>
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
