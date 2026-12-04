<script lang="ts">
	import WidgetsProvider from '#lib/WidgetsProvider.svelte'

	import Probe from './ResourceWidgetStateProbe.svelte'

	interface Target {
		partID: string
		resourceName: string
	}

	interface Props {
		first: Target
		second: Target
		showFirst?: boolean
		showSecond?: boolean
		mixed?: boolean
		onState: (label: string, state: object) => void
	}

	const {
		first,
		second,
		showFirst = true,
		showSecond = true,
		mixed = false,
		onState,
	}: Props = $props()
</script>

<WidgetsProvider>
	{#if showFirst}
		<Probe
			{mixed}
			partID={first.partID}
			resourceName={first.resourceName}
			onState={(state) => onState('first', state)}
		/>
	{/if}
	{#if showSecond}
		<Probe
			{mixed}
			partID={second.partID}
			resourceName={second.resourceName}
			onState={(state) => onState('second', state)}
		/>
	{/if}
</WidgetsProvider>
