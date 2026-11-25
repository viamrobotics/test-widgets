<script lang="ts">
	import type { JogDirection, JogMove } from './jog-move'

	import HeldBack from './HeldBack.svelte'
	import JogReadout from './JogReadout.svelte'
	import { pressAndHold } from './press-and-hold'

	interface Props {
		/** Visible row name, such as "Axis 0" or "Position". Names the group and both steppers. */
		label: string
		/** The live value. Shows a placeholder while undefined. */
		value: number | undefined
		formatValue: (value: number) => string
		unit: string
		step: number
		/** The unit on the stepper labels, when `step` is not in the readout's unit. Defaults to `unit`. */
		stepUnit?: string
		/** The lowest reachable value. With `max` and `onSeek`, it also draws the slider. */
		min: number | undefined
		/** The highest reachable value. With `min` and `onSeek`, it also draws the slider. */
		max: number | undefined
		/** True while the row's conflict group has a call in flight. Both steppers turn aria-disabled and say why. */
		isBusy: boolean
		/** Why the caller blocks the row. While `isBusy` is true it replaces the fixed busy sentence. */
		blockedReason?: string
		/** Fires once when a hold starts on an enabled stepper. */
		onPress: (direction: JogDirection) => void
		/** Fires once when a hold that `onPress` accepted ends. */
		onRelease: () => void
		/** The stepper whose hold is running. The other stepper is aria-disabled. Progress shows in the readout through `move`, so the steppers keep their width. */
		busyDirection?: JogDirection
		/** An element id that both steppers reference with `aria-describedby`. */
		describedBy?: string
		/** The move this row started. While it shows, the readout draws its target in the move status colors. */
		move?: JogMove
		/**
		 * Fires on each slider drag move and each slider key press with the target, clamped to `min`
		 * and `max`. The caller shows it through `move`, or the slider snaps back to the shown value.
		 */
		onSeek?: (target: number) => void
		/** Fires when a drag ends and after each slider key press, so the caller can send the target. */
		onSeekEnd?: () => void
	}

	const {
		label,
		value,
		formatValue,
		unit,
		step,
		stepUnit = unit,
		min,
		max,
		isBusy,
		blockedReason,
		onPress,
		onRelease,
		busyDirection,
		describedBy,
		move,
		onSeek,
		onSeekEnd,
	}: Props = $props()

	const PAGE_STEPS = 10

	const instanceId = $props.id()
	const labelId = `${instanceId}-label`
	const seekReasonId = `${instanceId}-seek-reason`

	let heldDirection: JogDirection | undefined

	const isAtBound = (direction: JogDirection) => {
		if (value === undefined) {
			return false
		}
		if (direction === 'decrease') {
			return min !== undefined && value <= min
		}
		return max !== undefined && value >= max
	}

	const BUSY_REASON = 'Wait for the move in flight to finish.'

	const BOUND_REASON: Record<JogDirection, string> = {
		decrease: 'already at its lowest value.',
		increase: 'already at its highest value.',
	}

	const isRowBusy = $derived(isBusy || busyDirection !== undefined)

	const heldBackReason = (direction: JogDirection) => {
		if (isBusy && blockedReason !== undefined) {
			return blockedReason
		}
		if (isRowBusy) {
			return BUSY_REASON
		}
		return isAtBound(direction) ? `${label} is ${BOUND_REASON[direction]}` : undefined
	}

	const isStepperDisabled = (direction: JogDirection) => heldBackReason(direction) !== undefined

	// The row's own description and HeldBack's reason both describe the button.
	const describedByIds = (reasonId: string | undefined) =>
		[describedBy, reasonId].filter((id) => id !== undefined).join(' ') || undefined

	const press = (direction: JogDirection) => {
		if (heldDirection !== undefined || isStepperDisabled(direction)) {
			return
		}
		heldDirection = direction
		onPress(direction)
	}

	// Only the stepper whose press was accepted ends the hold.
	const release = (direction: JogDirection) => {
		if (heldDirection !== direction) {
			return
		}
		heldDirection = undefined
		onRelease()
	}

	const trackRange = $derived.by(() => {
		if (min === undefined || max === undefined || max <= min) {
			return undefined
		}
		return { min, max }
	})

	// The slider sits on the move target while a move shows, so a drag continues from it.
	const shownValue = $derived(move?.target ?? value)

	const seekReason = $derived.by(() => {
		if (isBusy && blockedReason !== undefined) {
			return blockedReason
		}
		return isRowBusy ? BUSY_REASON : undefined
	})

	const clampToTrack = (target: number) =>
		trackRange === undefined ? target : Math.min(Math.max(target, trackRange.min), trackRange.max)

	// A drag writes the value on every move. The range shows the caller's value again after each one, so a refused seek snaps back.
	const seekFromRange = (event: Event & { currentTarget: HTMLInputElement }) => {
		const range = event.currentTarget
		if (seekReason === undefined) {
			onSeek?.(range.valueAsNumber)
		}
		range.value = String(shownValue ?? range.value)
	}

	const endSeek = () => {
		if (seekReason === undefined) {
			onSeekEnd?.()
		}
	}

	// The keys move by the stepper's step, not the range's continuous drag granularity.
	const keyOffset = (key: string): number | undefined => {
		if (key === 'ArrowLeft' || key === 'ArrowDown') return -step
		if (key === 'ArrowRight' || key === 'ArrowUp') return step
		if (key === 'PageDown') return -step * PAGE_STEPS
		if (key === 'PageUp') return step * PAGE_STEPS
		return undefined
	}

	const keyTarget = (key: string, from: number): number | undefined => {
		if (key === 'Home') return trackRange?.min
		if (key === 'End') return trackRange?.max
		const offset = keyOffset(key)
		return offset === undefined ? undefined : clampToTrack(from + offset)
	}

	const seekByKey = (event: KeyboardEvent) => {
		const target = shownValue === undefined ? undefined : keyTarget(event.key, shownValue)
		if (target === undefined) {
			return
		}
		event.preventDefault()
		if (seekReason !== undefined || target === shownValue) {
			return
		}
		onSeek?.(target)
		onSeekEnd?.()
	}

	const STEPPER_SIGN: Record<JogDirection, string> = {
		decrease: '−',
		increase: '+',
	}

	// A degree sign sits flush against its number. Every other unit takes a space.
	const UNITS_WITHOUT_SPACE = new Set(['°'])

	const separatorFor = (shownUnit: string) => (UNITS_WITHOUT_SPACE.has(shownUnit) ? '' : ' ')
	const unitSeparator = $derived(separatorFor(unit))

	const valueText = $derived(
		shownValue === undefined ? undefined : `${formatValue(shownValue)}${unitSeparator}${unit}`
	)

	const stepperText = (direction: JogDirection) =>
		`${STEPPER_SIGN[direction]}${step}${separatorFor(stepUnit)}${stepUnit}`
</script>

{#snippet stepper(direction: JogDirection)}
	<HeldBack reason={heldBackReason(direction)}>
		{#snippet children(heldBack)}
			<!-- The name starts with the visible text, so a voice command that reads the button matches it (WCAG 2.5.3). -->
			<button
				type="button"
				class="button button-xs shrink-0 touch-none"
				aria-label="{stepperText(direction)}, {label}"
				{...heldBack}
				aria-describedby={describedByIds(heldBack['aria-describedby'])}
				{@attach pressAndHold({
					onPress: () => {
						press(direction)
					},
					onRelease: () => {
						release(direction)
					},
				})}
			>
				{stepperText(direction)}
			</button>
		{/snippet}
	</HeldBack>
{/snippet}

{#snippet readout()}
	<JogReadout
		{value}
		{formatValue}
		{unit}
		{move}
	/>
{/snippet}

<div class="field-row min-w-0">
	<!-- One readout line tall and pinned to the top, so the label stays beside the steppers when the track wraps below. -->
	<span
		id={labelId}
		title={label}
		class="control-label h-6.5 min-w-0 shrink-0 self-start truncate leading-6.5"
	>
		{label}
	</span>
	<div
		role="group"
		aria-labelledby={labelId}
		class="@container min-w-0 flex-1"
	>
		<!-- Under 20rem the track takes its own full-width line below the steppers, so it never closes up. -->
		<div class="flex flex-wrap items-center gap-x-1.5 gap-y-1">
			{@render stepper('decrease')}
			{#if trackRange && onSeek}
				<!-- step="any" keeps the thumb on the exact value. The keys step by `step` through seekByKey. -->
				<input
					type="range"
					min={trackRange.min}
					max={trackRange.max}
					step="any"
					value={shownValue ?? trackRange.min}
					aria-labelledby={labelId}
					aria-valuetext={valueText}
					aria-disabled={seekReason === undefined ? undefined : true}
					aria-describedby={describedByIds(seekReason === undefined ? undefined : seekReasonId)}
					oninput={seekFromRange}
					onchange={endSeek}
					onpointerup={endSeek}
					onpointercancel={endSeek}
					onkeydown={seekByKey}
					class={[
						'order-last min-h-6 w-full min-w-0 basis-full cursor-pointer appearance-none bg-transparent @xs:order-none @xs:flex-1 @xs:basis-0',
						'slider-thumb-gray-7 slider-track-gray-3',
						'[&::-moz-range-track]:h-1 [&::-moz-range-track]:rounded-full [&::-webkit-slider-runnable-track]:h-1 [&::-webkit-slider-runnable-track]:rounded-full',
						'slider-thumb-h-3 slider-thumb-w-3 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-webkit-slider-thumb]:-mt-1 [&::-webkit-slider-thumb]:rounded-full',
						'[&::-webkit-slider-thumb]:appearance-none',
						'focus-ring',
						'aria-disabled:slider-thumb-disabled-dark aria-disabled:slider-track-disabled-light aria-disabled:cursor-not-allowed',
					]}
				/>
				{#if seekReason !== undefined}
					<span
						id={seekReasonId}
						class="sr-only">{seekReason}</span
					>
				{/if}
				{@render stepper('increase')}
				<!-- A fixed width keeps every row's track the same length, as Slider's readout does. -->
				<span class="flex min-w-0 flex-1 @xs:w-24 @xs:flex-none">
					{@render readout()}
				</span>
			{:else}
				{@render readout()}
				{@render stepper('increase')}
			{/if}
		</div>
	</div>
</div>
