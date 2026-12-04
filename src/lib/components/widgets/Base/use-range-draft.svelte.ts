import { SvelteSet } from 'svelte/reactivity'

interface RangeDraftOptions {
	min: number
	max: number
}

/**
 * Tracks which number fields inside one control hold a typed value outside the range. A prime-controls
 * number field writes every typed number and stays unclamped while typing, so the host clamps what it
 * stores and uses this to tell the person why the field and the stored value differ. The field keeps
 * what was typed while it has focus, so a field reads out of range until focus leaves the control.
 *
 * A field is named by its place among the control's number fields, such as an axis of a `Point`.
 * Spread `attributes` on the control's root element, which `Point` and `Slider` pass through.
 *
 * @example
 * <Slider {...draft.attributes} bind:value={() => power, (next) => (power = draft.clamp(next))} />
 */
export const useRangeDraft = ({ min, max }: RangeDraftOptions) => {
	const outOfRange = new SvelteSet<number>()

	const clamp = (value: number) => Math.min(Math.max(value, min), max)

	const isOutOfRange = (index: number) => outOfRange.has(index)

	const handleInput = (event: Event & { currentTarget: HTMLElement }) => {
		const { target } = event
		if (!(target instanceof HTMLInputElement) || target.type !== 'number') return

		const fields = [
			...event.currentTarget.querySelectorAll<HTMLInputElement>('input[type="number"]'),
		]
		const index = fields.indexOf(target)
		if (index === -1) return

		const typed = target.valueAsNumber
		if (Number.isNaN(typed) || (typed >= min && typed <= max)) {
			outOfRange.delete(index)
			return
		}
		outOfRange.add(index)
	}

	const handleFocusOut = () => {
		outOfRange.clear()
	}

	return {
		clamp,
		isOutOfRange,
		attributes: { oninput: handleInput, onfocusout: handleFocusOut },
	}
}
