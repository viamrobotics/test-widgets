<script lang="ts">
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { formatNumeric } from '#lib/format.js'

	import { POWER_READING_DECIMALS } from './power-reading'

	interface Props {
		data: readonly [volts: number, isAc: boolean] | undefined
	}

	const { data }: Props = $props()

	const value = $derived(
		data === undefined ? undefined : formatNumeric(data[0], POWER_READING_DECIMALS)
	)

	const suffix = $derived.by(() => {
		if (data === undefined) return undefined
		return data[1] ? 'V AC' : 'V DC'
	})
</script>

<ReadoutRow
	label="Voltage"
	{value}
	{suffix}
/>
