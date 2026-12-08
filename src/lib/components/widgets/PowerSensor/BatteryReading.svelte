<script
	module
	lang="ts"
>
	const BATTERY_PERCENT_DECIMALS = 1
</script>

<script lang="ts">
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { formatNumeric } from '#lib/format.js'

	interface Props {
		data: readonly [percentage: number, isCharging: boolean] | undefined
		/** From `getProperties`. A sensor that cannot tell sends `false` for the charging flag. */
		isChargingSupported: boolean
	}

	const { data, isChargingSupported }: Props = $props()

	const value = $derived(
		data === undefined ? undefined : formatNumeric(data[0], BATTERY_PERCENT_DECIMALS)
	)

	const suffix = $derived.by(() => {
		if (data === undefined || !isChargingSupported) return '%'
		return data[1] ? '% charging' : '% not charging'
	})
</script>

<ReadoutRow
	label="Battery"
	{value}
	{suffix}
/>
