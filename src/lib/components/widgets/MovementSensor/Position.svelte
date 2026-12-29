<script
	module
	lang="ts"
>
	const COORDINATE_DECIMALS = 6
	const DEFAULT_DECIMALS = 2
</script>

<script lang="ts">
	import type { MovementSensorPosition } from '@viamrobotics/sdk'

	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { formatNumeric } from '#lib/format.js'

	interface Props {
		/** `undefined` before the first value. */
		data: MovementSensorPosition | undefined
	}

	const { data }: Props = $props()

	function formatOrUndefined(value: number | undefined, decimals = DEFAULT_DECIMALS) {
		return value === undefined ? undefined : formatNumeric(value, decimals)
	}
</script>

<div class="field-grid min-w-0 gap-y-1">
	<ReadoutRow
		label="Latitude"
		value={formatOrUndefined(data?.coordinate?.latitude, COORDINATE_DECIMALS)}
		suffix="°"
	/>
	<ReadoutRow
		label="Longitude"
		value={formatOrUndefined(data?.coordinate?.longitude, COORDINATE_DECIMALS)}
		suffix="°"
	/>
	<ReadoutRow
		label="Altitude"
		value={formatOrUndefined(data?.altitudeM)}
		suffix="m"
	/>
</div>
