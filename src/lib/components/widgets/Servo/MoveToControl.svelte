<script lang="ts">
	import { mdiBackupRestore } from '@mdi/js'
	import { NumberField, Slider } from '@viamrobotics/prime-controls'
	import { Hint, Icon } from '@viamrobotics/prime-ui'
	import { ServoClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
	} from '@viamrobotics/svelte-sdk'
	import ControlSection from '#lib/components/ControlSection.svelte'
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
	import { recordServoMove, useServoState } from './servo-state.svelte'

	interface Props {
		partID: string
		resourceName: string
		/**
		 * The slider's lowest angle. A host fills it from the servo config's `min_angle_deg`. Outside
		 * 0 to 360, or not below `maxDegrees`, it is ignored. @default 0
		 */
		minDegrees?: number
		/**
		 * The slider's highest angle. A host fills it from the servo config's `max_angle_deg`. Given,
		 * the manual Max field is removed. Outside 0 to 360, or not above `minDegrees`, it is
		 * ignored. @default 180
		 */
		maxDegrees?: number
	}

	let { partID, resourceName, minDegrees, maxDegrees }: Props = $props()

	const POLL_INTERVAL_MS = 500
	const MOVE_IN_FLIGHT_REASON = 'Wait for the move in flight to finish.'

	const client = createResourceClient(
		ServoClient,
		() => partID,
		() => resourceName
	)

	const positionQuery = createResourceQuery(client, 'getPosition', {
		refetchInterval: POLL_INTERVAL_MS,
	})
	const moveMutation = createResourceMutation(client, 'move')

	const sectionErrors = useSectionErrors(() => ({
		queries: [positionQuery],
		mutations: [moveMutation],
	}))

	const { motion, limits, commanded } = untrack(() => useServoState(partID, resourceName))

	// The thumb while it is dragged, until its release settles. Undefined, the thumb follows the servo.
	let draggedTo = $state<number | undefined>()
	// The angle of this control's Move in flight.
	let movingTo = $state<number | undefined>()

	const range = $derived(resolveServoRange(minDegrees, maxDegrees))
	const lowest = $derived(range.min)
	const highest = $derived(effectiveServoMax(range, limits.userMaxDegrees))
	const hasConfiguredMax = $derived(range.max !== undefined)
	// The user's Max stays above the minimum so the slider keeps a span.
	const lowestUserMax = $derived(lowest + MINIMUM_SPAN_DEGREES)

	const clampAngle = (angle: number) => Math.min(Math.max(angle, lowest), highest)

	const sliderValue = $derived(clampAngle(draggedTo ?? movingTo ?? positionQuery.data ?? lowest))
	// Another move holds the group. The slider is held back, not disabled, so keyboard focus stays on it.
	const sliderHeldBackReason = $derived(
		motion.isBusy && draggedTo === undefined ? MOVE_IN_FLIGHT_REASON : undefined
	)
	// While this control's own Move is in flight, the thumb and readout take no change. A change
	// made then would be dropped by the group, so the control shows that it is not taken.
	const isOwnMoveInFlight = $derived(movingTo !== undefined)
	// A failed Move stays on the line until the next one starts.
	let failedText = $state('')
	const statusText = $derived(movingTo === undefined ? failedText : `Moving to ${movingTo}°`)

	const setSliderValue = (value: number) => {
		if (isOwnMoveInFlight) return
		draggedTo = value
	}

	// The field holds what was typed, so it can be emptied and retyped. Max itself is held to one above the minimum up to 360,
	// and an emptied field keeps the last Max.
	let maxField = $state<number | undefined>(limits.userMaxDegrees)

	const isMaxFieldValid = $derived(
		maxField !== undefined &&
			Number.isFinite(maxField) &&
			maxField >= lowestUserMax &&
			maxField <= SERVO_MAX_DEGREES_CAP
	)

	const setMaxField = (value: number | undefined) => {
		maxField = value
		if (value === undefined || !Number.isFinite(value)) return
		limits.userMaxDegrees = Math.min(Math.max(value, lowestUserMax), SERVO_MAX_DEGREES_CAP)
	}

	const moveTo = async (angle: number) => {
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

	const STEP_KEYS = new Set([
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

	const startKeyStep = (event: KeyboardEvent) => {
		if (STEP_KEYS.has(event.key)) isKeyStepping = true
	}

	const sendDraggedAngle = async () => {
		if (isOwnMoveInFlight || draggedTo === undefined) return
		const angle = clampAngle(Math.round(draggedTo))
		draggedTo = angle
		await moveTo(angle)
		draggedTo = undefined
	}

	const endKeyStep = async (event: KeyboardEvent) => {
		if (!isKeyStepping || !STEP_KEYS.has(event.key)) return
		isKeyStepping = false
		await sendDraggedAngle()
	}

	// Only the change event moves the servo. The input event of a drag moves the thumb alone.
	// The Servo API takes whole degrees, so a fraction typed in the readout is rounded.
	const release = async (event: Event) => {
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

	const moveToLowest = () => {
		if (motion.isBusy) return
		return moveTo(lowest)
	}
	const lowestLabel = $derived(`Move to ${lowest}°`)
	const lowestHeldBackReason = $derived(motion.isBusy ? MOVE_IN_FLIGHT_REASON : undefined)
	const maxHintId = $props.id()
	const sliderReasonId = `${maxHintId}-slider-reason`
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
					label="Move to"
					suffix="°"
					min={lowest}
					max={highest}
					step={1}
					aria-disabled={sliderHeldBackReason === undefined ? undefined : true}
					aria-describedby={sliderHeldBackReason === undefined ? undefined : sliderReasonId}
					bind:value={() => sliderValue, setSliderValue}
				/>
				{#if sliderHeldBackReason !== undefined}
					<span
						id={sliderReasonId}
						class="sr-only">{sliderHeldBackReason}</span
					>
				{/if}
			</div>
			<div class="flex flex-wrap items-end gap-2">
				{#if !hasConfiguredMax}
					<div class="w-28">
						<NumberField
							label="Max"
							suffix="°"
							min={lowestUserMax}
							max={SERVO_MAX_DEGREES_CAP}
							step={1}
							state={isMaxFieldValid ? undefined : 'error'}
							aria-describedby={isMaxFieldValid ? undefined : maxHintId}
							clearable
							bind:value={() => maxField, setMaxField}
						/>
					</div>
				{/if}
				<div class="ml-auto">
					<HeldBack reason={lowestHeldBackReason}>
						{#snippet children(heldBack)}
							<button
								type="button"
								class="button button-dark button-compact"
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
			{#if !hasConfiguredMax && !isMaxFieldValid}
				<Hint
					id={maxHintId}
					state="error"
				>
					Enter a Max from {lowestUserMax}° to {SERVO_MAX_DEGREES_CAP}°.
				</Hint>
			{/if}
			<StatusLine text={statusText} />
		</div>
	</Section.Body>
{/snippet}

<ControlSection
	title="Move to"
	{sectionErrors}
	class="grow flex-col gap-3"
>
	{@render controls()}
</ControlSection>
