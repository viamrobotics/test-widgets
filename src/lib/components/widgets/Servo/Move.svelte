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
	import { type FieldState, Hint, Icon } from '@viamrobotics/prime-ui'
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
		move: (angle: number) => void
	}

	const { currentPosition, min, max, move, isBusy }: Props = $props()

	const messageId = $props.id()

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

	const fieldMessage = $derived(isOutOfRange ? rangeMessage : blockedReason)
	const heldBackReason = $derived(isBusy ? MOVE_IN_FLIGHT_REASON : blockedReason)

	const fieldState = $derived<FieldState | undefined>(
		fieldMessage === undefined ? undefined : 'error'
	)

	function execute() {
		if (heldBackReason !== undefined) return
		move(desiredAngle)
	}

	const current = $derived(currentPosition === undefined ? undefined : `${currentPosition}°`)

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
		<div class="flex min-w-40 flex-1 flex-col gap-1">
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
					disabled: !isEdited || current === undefined,
					onclick: () => {
						edited = undefined
					},
				}}
				aria-describedby={fieldMessage === undefined ? undefined : messageId}
				oninput={(event) => {
					readDraft(event)
					if (event.currentTarget.value === '') setField(undefined)
				}}
				onblur={clearDraft}
			/>
			{#if fieldMessage !== undefined}
				<Hint
					id={messageId}
					state="error"
				>
					{fieldMessage}
				</Hint>
			{/if}
		</div>
		<div class="ml-auto">
			<HeldBack reason={heldBackReason}>
				{#snippet children(heldBack)}
					<button
						class="button button-dark button-compact"
						type="button"
						{...heldBack}
						onclick={execute}
					>
						<Icon
							icon={mdiPlayCircleOutline}
							size="sm"
						/>
						Execute
					</button>
				{/snippet}
			</HeldBack>
		</div>
	</div>
</div>
