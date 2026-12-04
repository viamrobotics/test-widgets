<script lang="ts">
	import { ToggleButtons } from '@viamrobotics/prime-controls'

	interface Props {
		useRadians: boolean
		onToggle: () => void
	}

	const { useRadians, onToggle }: Props = $props()

	type AngleUnit = 'degrees' | 'radians'

	const ITEMS = [
		{ value: 'degrees', label: 'Degrees' },
		{ value: 'radians', label: 'Radians' },
	]

	const unit = $derived<AngleUnit>(useRadians ? 'radians' : 'degrees')

	const selectUnit = (next: string | undefined) => {
		if (next !== undefined && next !== '' && next !== unit) {
			onToggle()
		}
	}
</script>

<ToggleButtons
	aria-label="Angle unit"
	items={ITEMS}
	bind:value={() => unit, selectUnit}
/>
