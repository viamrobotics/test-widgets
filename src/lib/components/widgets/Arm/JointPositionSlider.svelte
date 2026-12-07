<script
	lang="ts"
	module
>
	const ANGLE_UNITS = {
		degrees: { step: 0.1, decimals: 1, suffix: '°' },
		radians: { step: 0.01, decimals: 2, suffix: 'rad' },
	} as const

	// Absorbs binary float residue, so 179.7 × 10 floors to 1797 and not 1796.
	const GRID_TOLERANCE = 1e-9
</script>

<script lang="ts">
	import type { Attachment } from 'svelte/attachments'

	import { Slider } from '@viamrobotics/prime-controls'
	import { type FieldState } from '@viamrobotics/prime-ui'
	import { degreesToRadians, radiansToDegrees } from '#lib/format.js'

	interface Props {
		label: string
		/** The joint's target, in degrees. It changes on every drag move and must not send a move. */
		value: number
		minDegrees: number
		maxDegrees: number
		useRadians: boolean
		state?: FieldState
		/** The id of an element that describes the range and the readout. Slider takes no `aria-describedby`. */
		describedBy?: string
	}

	let {
		label,
		value = $bindable(),
		minDegrees,
		maxDegrees,
		useRadians,
		state,
		describedBy,
	}: Props = $props()

	const unit = $derived(useRadians ? ANGLE_UNITS.radians : ANGLE_UNITS.degrees)
	const gridFactor = $derived(10 ** unit.decimals)

	function toDisplay(degrees: number) {
		return useRadians ? degreesToRadians(degrees) : degrees
	}

	function toDegrees(display: number) {
		return useRadians ? radiansToDegrees(display) : display
	}

	function roundToStep(amount: number) {
		return Math.round(amount * gridFactor) / gridFactor
	}

	// The range snaps to min plus a whole number of steps, so a limit off the step grid moves inward onto it.
	const min = $derived(Math.ceil(toDisplay(minDegrees) * gridFactor - GRID_TOLERANCE) / gridFactor)
	const max = $derived(Math.floor(toDisplay(maxDegrees) * gridFactor + GRID_TOLERANCE) / gridFactor)
	const displayValue = $derived(roundToStep(toDisplay(value)))

	// Slider names its range and readout and takes no `aria-describedby`, so the description joins theirs here.
	function describeInputs(id: string | undefined): Attachment<HTMLDivElement> {
		return (root) => {
			if (id === undefined) return
			const inputs = [...root.querySelectorAll('input')]
			for (const input of inputs) {
				const existing = input.getAttribute('aria-describedby')
				input.setAttribute('aria-describedby', existing ? `${existing} ${id}` : id)
			}

			return () => {
				for (const input of inputs) {
					const remaining = (input.getAttribute('aria-describedby') ?? '')
						.split(' ')
						.filter((token) => token !== '' && token !== id)
						.join(' ')

					if (remaining === '') input.removeAttribute('aria-describedby')
					else input.setAttribute('aria-describedby', remaining)
				}
			}
		}
	}
</script>

<Slider
	bind:value={
		() => displayValue,
		(next) => {
			value = toDegrees(roundToStep(next))
		}
	}
	{label}
	{min}
	{max}
	step={unit.step}
	suffix={unit.suffix}
	{state}
	{@attach describeInputs(describedBy)}
/>
