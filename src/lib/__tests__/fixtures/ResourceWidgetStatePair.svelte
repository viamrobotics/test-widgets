<script lang="ts">
	import WidgetsProvider from '#lib/WidgetsProvider.svelte'

	import type { WidgetTarget } from './resource-widget-state-pair'

	import Probe from './ResourceWidgetStateProbe.svelte'

	interface Props {
		first: WidgetTarget
		second: WidgetTarget
		showFirst?: boolean
		showSecond?: boolean
		mixed?: boolean
		onstate: (label: string, state: object) => void
	}

	const {
		first,
		second,
		showFirst = true,
		showSecond = true,
		mixed = false,
		onstate,
	}: Props = $props()
</script>

<WidgetsProvider>
	{#if showFirst}
		<Probe
			{mixed}
			partID={first.partID}
			resourceName={first.resourceName}
			onstate={(state) => onstate('first', state)}
		/>
	{/if}
	{#if showSecond}
		<Probe
			{mixed}
			partID={second.partID}
			resourceName={second.resourceName}
			onstate={(state) => onstate('second', state)}
		/>
	{/if}
</WidgetsProvider>
