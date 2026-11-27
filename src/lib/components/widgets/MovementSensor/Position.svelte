<script lang="ts">
	import type { MovementSensorPosition } from '@viamrobotics/sdk'

	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { formatNumeric } from '#lib/format.js'

	interface Props {
		data: MovementSensorPosition
	}

	const { data }: Props = $props()

	const COORDINATE_DECIMALS = 6
	const DEFAULT_DECIMALS = 2

	const formatOrUndefined = (value: number | undefined, decimals = DEFAULT_DECIMALS) =>
		value === undefined ? undefined : formatNumeric(value, decimals)
</script>

<div class="field-grid min-w-0 gap-y-2">
	<ReadoutRow
		label="Latitude"
		value={formatOrUndefined(data.coordinate?.latitude, COORDINATE_DECIMALS)}
		suffix="°"
	/>
	<ReadoutRow
		label="Longitude"
		value={formatOrUndefined(data.coordinate?.longitude, COORDINATE_DECIMALS)}
		suffix="°"
	/>
	<ReadoutRow
		label="Altitude"
		value={formatOrUndefined(data.altitudeM)}
		suffix="m"
	/>
</div>
