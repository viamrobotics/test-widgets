<script lang="ts">
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { formatNumeric } from '#lib/format.js'

	interface Props {
		data: readonly [number, boolean] | undefined
	}

	const { data }: Props = $props()

	const POWER_READING_DECIMALS = 4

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
