import type { FieldState } from '@viamrobotics/prime-ui'

interface RangeFieldOptions {
	min: number
	max: number
	/** The stored value, which is always inside the range. */
	read: () => number | undefined
	/** Called with each typed number, clamped into the range. */
	write: (value: number) => void
	/** Called when the input is emptied. Leave it out when an empty field changes nothing. */
	clear?: () => void
}

/**
 * The attributes for a prime-controls `NumberField` whose range typing does not enforce. The
 * field writes every typed number, so this stores each one clamped into the range. The field shows
 * what was typed while it has focus, so `isOutOfRange` stays set until the field loses focus and
 * the person can see why the stored value differs from the draft.
 *
 * @example
 * <NumberField {...field.attributes} bind:value={field.getValue, field.setValue} />
 */
export const useRangeField = (options: RangeFieldOptions) => {
	let typed = $state<number | undefined>()

	const isOutOfRange = $derived(typed !== undefined && (typed < options.min || typed > options.max))

	const setValue = (next: number | undefined) => {
		if (next === undefined) return
		// A step from the keyboard or a scrub writes here with no input event, so it also ends an error.
		typed = next
		options.write(Math.min(Math.max(next, options.min), options.max))
	}

	// The binding writes only a typed number that differs from the stored one, so the input is read for the draft.
	const handleInput = (event: Event & { currentTarget: HTMLInputElement }) => {
		const { value, valueAsNumber } = event.currentTarget
		if (value === '') options.clear?.()
		typed = Number.isNaN(valueAsNumber) ? undefined : valueAsNumber
	}

	const handleBlur = () => {
		typed = undefined
	}

	return {
		get min() {
			return options.min
		},
		get max() {
			return options.max
		},
		getValue: options.read,
		setValue,
		attributes: { oninput: handleInput, onblur: handleBlur },
		get isOutOfRange() {
			return isOutOfRange
		},
		get state(): FieldState | undefined {
			return isOutOfRange ? 'error' : undefined
		},
	}
}
