<script
	module
	lang="ts"
>
	const EMPTY_MESSAGE = 'Enter a desired angle'
	// The Servo API takes a whole number of degrees.
	const FRACTION_MESSAGE = 'Desired angle must be a whole number of degrees'
</script>

<script lang="ts">
	import type { InputElementEvent } from '#lib/components/input-element-event.js'

	import { mdiBackupRestore, mdiPlayCircleOutline } from '@mdi/js'
	import { NumberField } from '@viamrobotics/prime-controls'
	import { type FieldState, Icon } from '@viamrobotics/prime-ui'
	import FieldMessage from '#lib/components/FieldMessage.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'

	import { MOVE_IN_FLIGHT_REASON } from './servo-busy-reason'

	interface Props {
		/** The live angle. Undefined until the first read, when the field starts empty. */
		currentPosition: number | undefined
		/** The lowest angle Execute sends. */
		min: number
		/** The highest angle Execute sends. */
		max: number
		/**
		 * True while another servo move is in flight, which holds back Execute. Execute is also held
		 * back, with the reason in a tooltip, while the angle is empty or not a whole number. A typed
		 * angle outside `min` to `max` is set to the nearest limit.
		 */
		isBusy: boolean
		/** True while the move this widget sent is in flight, which draws progress dots on Execute. */
		isMoving: boolean
		move: (angle: number) => void
	}

	const { currentPosition, min, max, move, isBusy, isMoving }: Props = $props()

	// Until the user edits, the field follows the live position. An emptied field is held as NaN,
	// so it stays empty while typing and Execute waits.
	let edited = $state<number | undefined>()
	// What the field shows while it has focus. It differs from the stored angle while that was clamped.
	let typed = $state<number | undefined>()

	const desiredAngle = $derived(edited ?? currentPosition ?? Number.NaN)
	const isEdited = $derived(edited !== undefined)
	const isEmpty = $derived(Number.isNaN(desiredAngle))
	const isOutOfRange = $derived(typed !== undefined && (typed < min || typed > max))

	const rangeMessage = $derived(`Desired angle must be between ${min}° and ${max}°`)

	const blockedReason = $derived.by(() => {
		if (isEmpty) return EMPTY_MESSAGE
		if (!Number.isInteger(desiredAngle)) return FRACTION_MESSAGE
		return undefined
	})

	const fieldMessage = $derived.by(() => {
		if (isOutOfRange) return rangeMessage
		// Empty only because no angle has been read yet, which is not the user's error.
		if (!isEdited && currentPosition === undefined) return undefined
		return blockedReason
	})
	const heldBackReason = $derived(isBusy ? MOVE_IN_FLIGHT_REASON : blockedReason)

	const fieldState = $derived<FieldState | undefined>(
		fieldMessage === undefined ? undefined : 'error'
	)

	function execute() {
		if (heldBackReason !== undefined) return
		move(desiredAngle)
	}

	const current = $derived(currentPosition === undefined ? undefined : `${currentPosition}°`)

	// The reset button holds the width of the longer limit, so a live angle never moves the row.
	const longestAngle = $derived.by(() => {
		const lowestText = `${min}°`
		const highestText = `${max}°`
		return lowestText.length > highestText.length ? lowestText : highestText
	})

	function clamp(angle: number) {
		return Math.min(Math.max(angle, min), max)
	}

	function resolveField() {
		return Number.isNaN(desiredAngle) ? undefined : desiredAngle
	}

	// The field writes each typed number, so one outside the range is stored at the nearest limit.
	function setField(value: number | undefined) {
		if (value === undefined || !Number.isFinite(value)) {
			edited = Number.NaN
			return
		}

		edited = clamp(value)
	}

	// A typed number that matches the stored one writes nothing, so the draft is read from the input.
	function readDraft(event: InputElementEvent) {
		const { valueAsNumber } = event.currentTarget
		typed = Number.isNaN(valueAsNumber) ? undefined : valueAsNumber
	}

	function clearDraft() {
		typed = undefined
	}
</script>

<div class="flex min-w-0 flex-col gap-1">
	<div class="flex flex-wrap items-end gap-2">
		<FieldMessage
			message={fieldMessage}
			state={fieldState}
			class="min-w-40 flex-1"
		>
			{#snippet children(message)}
				<NumberField
					bind:value={resolveField, setField}
					label="Desired angle"
					hint="Accepts angles between {min}-{max} degrees"
					suffix="°"
					step={1}
					{min}
					{max}
					state={fieldState}
					action={{
						icon: mdiBackupRestore,
						label: `Reset desired angle to ${current ?? '-'}`,
						text: current ?? '-',
						longestText: longestAngle,
						disabled: !isEdited || current === undefined,
						onclick: () => {
							edited = undefined
						},
					}}
					{...message}
					oninput={(event) => {
						readDraft(event)
						if (event.currentTarget.value === '') setField(undefined)
					}}
					onblur={clearDraft}
				/>
			{/snippet}
		</FieldMessage>
		<div class="ml-auto">
			<HeldBack reason={heldBackReason}>
				{#snippet children(heldBack)}
					<button
						class="button button-dark button-compact"
						type="button"
						{...heldBack}
						onclick={execute}
					>
						{#if isMoving}
							<!-- As wide as the icon it replaces, so the button keeps its width. -->
							<span
								class="progress-dots w-3.5 justify-center"
								aria-hidden="true"
							></span>
						{:else}
							<Icon
								icon={mdiPlayCircleOutline}
								size="sm"
							/>
						{/if}
						Execute
					</button>
				{/snippet}
			</HeldBack>
		</div>
	</div>
</div>
