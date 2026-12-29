<!--
@component
Moves the servo to an angle chosen on a slider, using `move`, and offers a button that moves it back to the minimum. It reads `getPosition` every 500 ms to place the thumb, and sends a move when a drag, a key step, or a typed value in the readout ends. It joins the `motion` conflict group, so while another move is in flight the slider and the button are held back and a press is dropped, never queued. `minDegrees` and `maxDegrees` take the servo config's `min_angle_deg` and `max_angle_deg`. A configured `maxDegrees` removes the Max field. Without one, the Max the user sets here is shared with `Servo.Move` and `Servo.QuickMove` as their highest angle.
-->
<script lang="ts">
	import { mdiBackupRestore } from '@mdi/js'
	import { NumberField, Slider } from '@viamrobotics/prime-controls'
	import { Icon } from '@viamrobotics/prime-ui'
	import { ServoClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
	} from '@viamrobotics/svelte-sdk'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import FieldMessage from '#lib/components/FieldMessage.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { untrack } from 'svelte'

	import {
		effectiveServoMax,
		MINIMUM_SPAN_DEGREES,
		resolveServoRange,
		SERVO_MAX_DEGREES_CAP,
	} from './servo-angle-limits'
	import { MOVE_IN_FLIGHT_REASON } from './servo-busy-reason'
	import { POLL_INTERVAL_MS } from './servo-position-poll'
	import { recordServoMove, useServoState } from './servo-state.svelte'

	interface Props {
		partID: string
		resourceName: string
		/**
		 * The slider's lowest angle. A host fills it from the servo config's `min_angle_deg`. Outside
		 * 0 to 360, or not below `maxDegrees`, it is ignored. @default 0
		 */
		// The slider's lowest angle, from `min_angle_deg`. Outside 0 to 360, or not below `maxDegrees`, it is ignored. Default 0.
		minDegrees?: number
		/**
		 * The slider's highest angle. A host fills it from the servo config's `max_angle_deg`. Given,
		 * the manual Max field is removed. Outside 0 to 360, or not above `minDegrees`, it is
		 * ignored. @default 180
		 */
		// The slider's highest angle, from `max_angle_deg`. Given, the manual Max field is removed. Outside 0 to 360, or not above `minDegrees`, it is ignored. Default 180.
		maxDegrees?: number
	}

	let { partID, resourceName, minDegrees, maxDegrees }: Props = $props()

	const client = createResourceClient(
		ServoClient,
		() => partID,
		() => resourceName
	)

	const positionQuery = createResourceQuery(client, 'getPosition', {
		refetchInterval: POLL_INTERVAL_MS,
	})

	const moveMutation = createResourceMutation(client, 'move')

	const { motion, limits, commanded } = untrack(() => useServoState(partID, resourceName))

	const stepKeys = new Set([
		'ArrowLeft',
		'ArrowRight',
		'ArrowUp',
		'ArrowDown',
		'PageUp',
		'PageDown',
		'Home',
		'End',
	])

	// A key held on an arrow fires a change per step, and all but the first would be dropped while
	// that Move is in flight. So a step key sends once, on its keyup, from where the thumb ended.
	let isKeyStepping = false

	const id = $props.id()
	const sliderReasonId = `${id}-slider-reason`

	const sectionErrors = useSectionErrors(() => ({
		queries: [positionQuery],
		mutations: [moveMutation],
	}))

	// The thumb while it is dragged, until its release settles. Undefined, the thumb follows the servo.
	let draggedTo = $state<number | undefined>()
	// The angle of this control's Move in flight.
	let movingTo = $state<number | undefined>()
	// A failed Move stays on the line until the next one starts.
	let failedText = $state('')
	// The field holds what was typed, so it can be emptied and retyped. Max itself is held to one above the minimum up to 360,
	// and an emptied field keeps the last Max.
	let maxField = $state<number | undefined>(limits.userMaxDegrees)

	const range = $derived(resolveServoRange(minDegrees, maxDegrees))
	const lowest = $derived(range.min)
	const highest = $derived(effectiveServoMax(range, limits.userMaxDegrees))
	const hasConfiguredMax = $derived(range.max !== undefined)
	// The user's Max stays above the minimum so the slider keeps a span.
	const lowestUserMax = $derived(lowest + MINIMUM_SPAN_DEGREES)

	function clampAngle(angle: number) {
		return Math.min(Math.max(angle, lowest), highest)
	}

	const sliderValue = $derived(clampAngle(draggedTo ?? movingTo ?? positionQuery.data ?? lowest))
	// Another move holds the group. The slider is held back, not disabled, so keyboard focus stays on it.
	const sliderHeldBackReason = $derived(
		motion.isBusy && draggedTo === undefined ? MOVE_IN_FLIGHT_REASON : undefined
	)

	// While this control's own Move is in flight, the thumb and readout take no change. A change
	// made then would be dropped by the group, so the control shows that it is not taken.
	const isOwnMoveInFlight = $derived(movingTo !== undefined)
	const statusText = $derived(movingTo === undefined ? failedText : `Moving to ${movingTo}°`)

	function setSliderValue(value: number) {
		if (isOwnMoveInFlight) return
		draggedTo = value
	}

	const isMaxFieldValid = $derived(
		maxField !== undefined &&
			Number.isFinite(maxField) &&
			maxField >= lowestUserMax &&
			maxField <= SERVO_MAX_DEGREES_CAP
	)

	const maxMessage = $derived(
		isMaxFieldValid ? undefined : `Enter a Max from ${lowestUserMax}° to ${SERVO_MAX_DEGREES_CAP}°.`
	)
	const maxState = $derived(isMaxFieldValid ? undefined : 'error')

	function setMaxField(value: number | undefined) {
		maxField = value
		if (value === undefined || !Number.isFinite(value)) return
		limits.userMaxDegrees = Math.min(Math.max(value, lowestUserMax), SERVO_MAX_DEGREES_CAP)
	}

	async function moveTo(angle: number) {
		const outcome = await motion.run(() => {
			failedText = ''
			movingTo = angle
			return moveMutation.mutateAsync([angle])
		})

		if (outcome === undefined) return
		movingTo = undefined
		if (outcome === 'failed') failedText = 'Move failed'
		recordServoMove(commanded, angle, outcome)
	}

	function startKeyStep(event: KeyboardEvent) {
		if (stepKeys.has(event.key)) isKeyStepping = true
	}

	async function sendDraggedAngle() {
		if (isOwnMoveInFlight || draggedTo === undefined) return
		const angle = clampAngle(Math.round(draggedTo))
		draggedTo = angle
		await moveTo(angle)
		draggedTo = undefined
	}

	async function endKeyStep(event: KeyboardEvent) {
		if (!isKeyStepping || !stepKeys.has(event.key)) return
		isKeyStepping = false
		await sendDraggedAngle()
	}

	// Only the change event moves the servo. The input event of a drag moves the thumb alone.
	// The Servo API takes whole degrees, so a fraction typed in the readout is rounded.
	async function release(event: Event) {
		if (isOwnMoveInFlight || isKeyStepping) return
		const target = event.target
		const angle =
			target instanceof HTMLInputElement && Number.isFinite(target.valueAsNumber)
				? clampAngle(Math.round(target.valueAsNumber))
				: draggedTo

		if (angle === undefined) return
		draggedTo = angle
		await moveTo(angle)
		draggedTo = undefined
	}

	function moveToLowest() {
		if (motion.isBusy) return
		return moveTo(lowest)
	}

	const lowestLabel = $derived(`Move to ${lowest}°`)
	const lowestHeldBackReason = $derived(motion.isBusy ? MOVE_IN_FLIGHT_REASON : undefined)
</script>

{#snippet controls()}
	<Section.Body isLoading={sectionErrors.isLoading}>
		<div class="flex w-full min-w-0 flex-col gap-2">
			<!-- The slider's range and readout both bubble their change event here. -->
			<div
				role="presentation"
				onchange={release}
				onkeydown={startKeyStep}
				onkeyup={endKeyStep}
			>
				<Slider
					bind:value={() => sliderValue, setSliderValue}
					label="Move to"
					suffix="°"
					min={lowest}
					max={highest}
					step={1}
					aria-disabled={sliderHeldBackReason === undefined ? undefined : true}
					aria-describedby={sliderHeldBackReason === undefined ? undefined : sliderReasonId}
				/>
				{#if sliderHeldBackReason !== undefined}
					<span
						id={sliderReasonId}
						class="sr-only"
					>
						{sliderHeldBackReason}
					</span>
				{/if}
			</div>
			<div class="flex flex-wrap items-end gap-2">
				{#if !hasConfiguredMax}
					<FieldMessage
						message={maxMessage}
						state={maxState}
						class="w-28"
					>
						{#snippet children(message)}
							<NumberField
								bind:value={() => maxField, setMaxField}
								label="Max"
								suffix="°"
								min={lowestUserMax}
								max={SERVO_MAX_DEGREES_CAP}
								step={1}
								state={maxState}
								clearable
								{...message}
							/>
						{/snippet}
					</FieldMessage>
				{/if}
				<div class="ml-auto">
					<HeldBack reason={lowestHeldBackReason}>
						{#snippet children(heldBack)}
							<button
								class="button button-dark button-compact"
								type="button"
								{...heldBack}
								onclick={moveToLowest}
							>
								<Icon
									icon={mdiBackupRestore}
									size="sm"
								/>
								{lowestLabel}
							</button>
						{/snippet}
					</HeldBack>
				</div>
			</div>
			<StatusLine
				text={statusText}
				isFailure={movingTo === undefined && failedText !== ''}
			/>
		</div>
	</Section.Body>
{/snippet}

<ControlSection
	title="Move to"
	class="grow flex-col gap-2"
	{sectionErrors}
>
	{@render controls()}
</ControlSection>
