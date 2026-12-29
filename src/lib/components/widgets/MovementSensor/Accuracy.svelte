<script lang="ts">
	import type { MovementSensorAccuracy } from '@viamrobotics/sdk'

	import { MISSING_VALUE } from '#lib/components/missing-value.js'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { formatNumeric } from '#lib/format.js'

	interface Props {
		/** `undefined` before the first value. */
		data: MovementSensorAccuracy | undefined
	}

	const { data }: Props = $props()

	const PositionNmeaGgaFixes = {
		INVALID: 0,
		GPS: 1,
		DG: 2,
		RTK: 4,
		FRTK: 5,
	}

	function formatOrUndefined(value: number | undefined) {
		return value === undefined ? undefined : formatNumeric(value)
	}

	function fixLabel(fix: number | undefined) {
		if (fix === PositionNmeaGgaFixes.INVALID) return 'Invalid'
		if (fix === PositionNmeaGgaFixes.GPS) return 'GPS'
		if (fix === PositionNmeaGgaFixes.DG) return 'DGPS/DGNSS'
		if (fix === PositionNmeaGgaFixes.RTK) return 'RTK'
		if (fix === PositionNmeaGgaFixes.FRTK) return 'FRTK'
		return MISSING_VALUE
	}

	function fixHint(fix: number | undefined) {
		if (fix === PositionNmeaGgaFixes.GPS || fix === PositionNmeaGgaFixes.DG) {
			return 'Expect 1-5m accuracy.'
		}

		if (fix === PositionNmeaGgaFixes.RTK || fix === PositionNmeaGgaFixes.FRTK) {
			return 'Expect 2-50cm accuracy.'
		}

		return undefined
	}

	const hint = $derived(fixHint(data?.positionNmeaGgaFix))

	const mapEntries = $derived(Object.entries(data?.accuracy ?? {}))

	const rows = $derived([
		{ key: 'hdop', label: 'HDOP', value: formatOrUndefined(data?.positionHdop), suffix: undefined },
		{ key: 'vdop', label: 'VDOP', value: formatOrUndefined(data?.positionVdop), suffix: undefined },
		{
			key: 'compass',
			label: 'Compass error',
			value: formatOrUndefined(data?.compassDegreesError),
			suffix: '°',
		},
		...mapEntries.map(([name, value]) => ({
			key: `map-${name}`,
			label: name,
			value: formatOrUndefined(value),
			suffix: undefined,
		})),
	])
</script>

<div class="field-grid min-w-0 gap-y-1">
	<ReadoutRow
		label="Fix quality"
		{hint}
		value={fixLabel(data?.positionNmeaGgaFix)}
	/>

	{#each rows as row (row.key)}
		<ReadoutRow
			label={row.label}
			value={row.value}
			suffix={row.suffix}
		/>
	{/each}
</div>
