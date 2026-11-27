<script lang="ts">
	import type { EncoderProperties } from '@viamrobotics/sdk'

	import SupportRow from '#lib/components/SupportRow.svelte'

	interface Props {
		properties: EncoderProperties | undefined
	}

	const { properties }: Props = $props()
</script>

<div class="field-grid min-w-0 gap-y-1">
	<SupportRow
		label="Ticks count"
		isSupported={properties?.ticksCountSupported}
	/>
	<SupportRow
		label="Angle degrees"
		isSupported={properties?.angleDegreesSupported}
	/>
</div>
