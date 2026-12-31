<script
	lang="ts"
	module
>
	import type { JogDirection } from './jog-move'

	const PAGE_STEPS = 10

	const BUSY_REASON = 'Wait for the move in flight to finish.'

	const BOUND_REASON: Record<JogDirection, string> = {
		decrease: 'already at its lowest value.',
		increase: 'already at its highest value.',
	}

	const STEPPER_SIGN: Record<JogDirection, string> = {
		decrease: '−',
		increase: '+',
	}
</script>

<script lang="ts">
	import type { InputElementEvent } from './input-element-event'
	import type { JogMove } from './jog-move'

	import HeldBack from './HeldBack.svelte'
	import JogReadout from './JogReadout.svelte'
	import { pressAndHold } from './press-and-hold'

	interface Props {
		/** Visible row name, such as "Axis 0" or "Position". Names the group and both steppers. */
		label: string
		/** The live value. Shows a placeholder while undefined. */
		value: number | undefined
		unit: string
		step: number
		/** The lowest reachable value. With `max` and `onseek`, it also draws the slider. */
		min: number | undefined
		/** The highest reachable value. With `min` and `onseek`, it also draws the slider. */
		max: number | undefined
		/** True while the row's conflict group has a call in flight. Both steppers turn aria-disabled and say why. */
		isBusy: boolean
		/** The unit on the stepper labels, when `step` is not in the readout's unit. Defaults to `unit`. */
		stepUnit?: string
		/** Why the caller blocks the row. While `isBusy` is true it replaces the fixed busy sentence. */
		blockedReason?: string
		/** The stepper whose hold is running. The other stepper is aria-disabled. Progress shows in the readout through `move`, so the steppers keep their width. */
		busyDirection?: JogDirection
		/** An element id that both steppers reference with `aria-describedby`. */
		describedBy?: string
		/** The move this row started. While it shows, the readout draws its target in the move status colors. */
		move?: JogMove
		/**
		 * What is wrong with the live value, as a sentence. The idle readout takes a warning border and
		 * shows it in a tooltip below, on hover and while an enabled stepper has focus. Both steppers
		 * are described by it.
		 */
		warning?: string
		/**
		 * Why the last press was not sent, as a sentence. It opens in a tooltip below the readout by itself,
		 * and a screen reader announces it.
		 */
		notice?: string
		formatValue: (value: number) => string
		/** Fires once when a hold starts on an enabled stepper. */
		onpress: (direction: JogDirection) => void
		/** Fires once when a hold that `onpress` accepted ends. */
		onrelease: () => void
		/**
		 * Fires on each slider drag move and each slider key press with the target, clamped to `min`
		 * and `max`. The caller shows it through `move`, or the slider snaps back to the shown value.
		 */
		onseek?: (target: number) => void
		/** Fires when a drag ends and after each slider key press, so the caller can send the target. */
		onseekend?: () => void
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
		onpress,
		onrelease,
		busyDirection,
		describedBy,
		move,
		warning,
		notice,
		onseek,
		onseekend,
	}: Props = $props()

	const instanceId = $props.id()
	const labelId = `${instanceId}-label`
	const seekReasonId = `${instanceId}-seek-reason`
	const warningId = `${instanceId}-warning`

	let heldDirection: JogDirection | undefined
	// The caller took a drag target that no `onseekend` has ended yet.
	let hasOpenSeek = false
	let focusedDirection = $state<JogDirection>()

	// A degree sign sits flush against its number. Every other unit takes a space.
	const unitsWithoutSpace = new Set(['°'])

	const isRowBusy = $derived(isBusy || busyDirection !== undefined)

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

	// A held-back stepper shows its own reason, so its focus opens no warning.
	const isEnabledStepperFocused = $derived(
		focusedDirection !== undefined && !isStepperDisabled(focusedDirection)
	)

	const unitSeparator = $derived(separatorFor(unit))

	const valueText = $derived(
		shownValue === undefined ? undefined : `${formatValue(shownValue)}${unitSeparator}${unit}`
	)

	function isAtBound(direction: JogDirection) {
		if (value === undefined) {
			return false
		}

		if (direction === 'decrease') {
			return min !== undefined && value <= min
		}

		return max !== undefined && value >= max
	}

	function heldBackReason(direction: JogDirection) {
		if (isBusy && blockedReason !== undefined) {
			return blockedReason
		}

		if (isRowBusy) {
			return BUSY_REASON
		}

		return isAtBound(direction) ? `${label} is ${BOUND_REASON[direction]}` : undefined
	}

	function isStepperDisabled(direction: JogDirection) {
		return heldBackReason(direction) !== undefined
	}

	// The row's own description comes first, then what each control adds to it.
	function describedByIds(...ids: (string | undefined)[]) {
		return [describedBy, ...ids].filter((id) => id !== undefined).join(' ') || undefined
	}

	function press(direction: JogDirection) {
		if (heldDirection !== undefined || isStepperDisabled(direction)) {
			return
		}

		heldDirection = direction
		onpress(direction)
	}

	// Only the stepper whose press was accepted ends the hold.
	function release(direction: JogDirection) {
		if (heldDirection !== direction) {
			return
		}

		heldDirection = undefined
		onrelease()
	}

	function clampToTrack(target: number) {
		return trackRange === undefined
			? target
			: Math.min(Math.max(target, trackRange.min), trackRange.max)
	}

	// A drag writes the value on every move. The range shows the caller's value again after each one, so a refused seek snaps back.
	function seekFromRange(event: InputElementEvent) {
		const range = event.currentTarget
		if (seekReason === undefined) {
			hasOpenSeek = true
			onseek?.(range.valueAsNumber)
		}

		range.value = String(shownValue ?? range.value)
	}

	// An accepted drag always ends, even when the row is held back before the release. Otherwise its target would
	// stay queued, and the next press would add to it.
	function endSeek() {
		if (!hasOpenSeek) return
		hasOpenSeek = false
		onseekend?.()
	}

	// The keys move by the stepper's step, not the range's continuous drag granularity.
	function keyOffset(key: string): number | undefined {
		if (key === 'ArrowLeft' || key === 'ArrowDown') return -step
		if (key === 'ArrowRight' || key === 'ArrowUp') return step
		if (key === 'PageDown') return -step * PAGE_STEPS
		if (key === 'PageUp') return step * PAGE_STEPS
		return undefined
	}

	function keyTarget(key: string, from: number): number | undefined {
		if (key === 'Home') return trackRange?.min
		if (key === 'End') return trackRange?.max
		const offset = keyOffset(key)
		return offset === undefined ? undefined : clampToTrack(from + offset)
	}

	function seekByKey(event: KeyboardEvent) {
		const target = shownValue === undefined ? undefined : keyTarget(event.key, shownValue)
		if (target === undefined) {
			return
		}

		event.preventDefault()
		if (seekReason !== undefined || target === shownValue) {
			return
		}

		onseek?.(target)
		onseekend?.()
	}

	function separatorFor(shownUnit: string) {
		return unitsWithoutSpace.has(shownUnit) ? '' : ' '
	}

	function stepperText(direction: JogDirection) {
		return `${STEPPER_SIGN[direction]}${step}${separatorFor(stepUnit)}${stepUnit}`
	}
</script>

{#snippet stepper(direction: JogDirection)}
	<HeldBack reason={heldBackReason(direction)}>
		{#snippet children(heldBack)}
			<!-- The name starts with the visible text, so a voice command that reads the button matches it (WCAG 2.5.3). -->
			<button
				aria-label="{stepperText(direction)}, {label}"
				class="button button-compact shrink-0 touch-none"
				type="button"
				{...heldBack}
				aria-describedby={describedByIds(
					heldBack['aria-describedby'],
					warning === undefined ? undefined : warningId
				)}
				onfocus={() => {
					focusedDirection = direction
				}}
				onblur={() => {
					focusedDirection = undefined
				}}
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
		{warning}
		{notice}
		isStepperFocused={isEnabledStepperFocused}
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
		aria-labelledby={labelId}
		class="@container min-w-0 flex-1"
		role="group"
	>
		<!-- Under 20rem the track takes its own full-width line below the steppers, so it never closes up. -->
		<div class="flex flex-wrap items-center gap-x-1.5 gap-y-1">
			{@render stepper('decrease')}
			{#if trackRange && onseek}
				<!-- step="any" keeps the thumb on the exact value. The keys step by `step` through seekByKey. -->
				<input
					aria-labelledby={labelId}
					class={[
						'order-last min-h-6 w-full min-w-0 basis-full cursor-pointer appearance-none bg-transparent @xs:order-none @xs:flex-1 @xs:basis-0',
						'slider-thumb-gray-7 slider-track-gray-3',
						'[&::-moz-range-track]:h-1 [&::-moz-range-track]:rounded-full [&::-webkit-slider-runnable-track]:h-1 [&::-webkit-slider-runnable-track]:rounded-full',
						'slider-thumb-h-3 slider-thumb-w-3 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-0 [&::-webkit-slider-thumb]:-mt-1 [&::-webkit-slider-thumb]:rounded-full',
						'[&::-webkit-slider-thumb]:appearance-none',
						'focus-ring',
						'aria-disabled:slider-thumb-disabled-dark aria-disabled:slider-track-disabled-light aria-disabled:cursor-not-allowed',
					]}
					type="range"
					min={trackRange.min}
					max={trackRange.max}
					step="any"
					value={shownValue ?? trackRange.min}
					aria-valuetext={valueText}
					aria-disabled={seekReason === undefined ? undefined : true}
					aria-describedby={describedByIds(seekReason === undefined ? undefined : seekReasonId)}
					oninput={seekFromRange}
					onchange={endSeek}
					onpointerup={endSeek}
					onpointercancel={endSeek}
					onkeydown={seekByKey}
				/>
				{#if seekReason !== undefined}
					<span
						id={seekReasonId}
						class="sr-only"
					>
						{seekReason}
					</span>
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
		{#if warning !== undefined}
			<span
				id={warningId}
				class="sr-only"
			>
				{warning}
			</span>
		{/if}
		<!-- Always mounted, so a screen reader is already watching it when a notice arrives. -->
		<span
			class="sr-only"
			aria-live="polite"
			data-testid="jog-notice"
		>
			{notice}
		</span>
	</div>
</div>
