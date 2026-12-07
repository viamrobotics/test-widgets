<script lang="ts">
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { formatNumeric } from '#lib/format.js'

	import { POWER_READING_DECIMALS } from './power-reading'

	interface Props {
		data: number | undefined
	}

	const { data }: Props = $props()

	const value = $derived(
		data === undefined ? undefined : formatNumeric(data, POWER_READING_DECIMALS)
	)
</script>

<ReadoutRow
	label="Power"
	{value}
	suffix="W"
/>
