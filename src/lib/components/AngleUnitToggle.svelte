<script lang="ts">
	import { ToggleButtons } from '@viamrobotics/prime-controls'

	import { ANGLE_UNIT_ITEMS, type AngleUnit } from './angle-unit-toggle.ts'

	interface Props {
		useRadians: boolean
	}

	let { useRadians = $bindable() }: Props = $props()

	const unit = $derived<AngleUnit>(useRadians ? 'radians' : 'degrees')

	function selectUnit(next: string | undefined) {
		if (next !== undefined && next !== '' && next !== unit) {
			useRadians = !useRadians
		}
	}
</script>

<ToggleButtons
	bind:value={() => unit, selectUnit}
	aria-label="Angle unit"
	items={ANGLE_UNIT_ITEMS}
/>
