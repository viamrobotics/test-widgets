/**
 * How far apart a readout's label and value draw their first baselines, in px, and how many lines
 * the value takes. An empty inline-block rests its bottom edge on the baseline of its line.
 */
export function measureReadoutBaselines(readout: HTMLElement) {
	const label = document.querySelector(`#${readout.getAttribute('aria-labelledby')}`)
	const value = readout.querySelector('.readout-value')
	if (label === null || value === null) throw new Error('The readout has no label or value')
	const lineCount = Math.round(
		value.getBoundingClientRect().height / Number.parseFloat(getComputedStyle(value).lineHeight)
	)

	const [labelBaseline, valueBaseline] = [label, value].map((element) => {
		const probe = document.createElement('span')
		probe.style.display = 'inline-block'
		element.prepend(probe)
		const { bottom } = probe.getBoundingClientRect()
		probe.remove()
		return bottom
	})

	return { offset: Math.abs((labelBaseline ?? 0) - (valueBaseline ?? Infinity)), lineCount }
}
