<script lang="ts">
	import WidgetsProvider from '#lib/WidgetsProvider.svelte'

	import Probe from './ResourceWidgetStateProbe.svelte'

	interface Props {
		partID: string
		resourceName: string
		onstate: (label: string, state: object) => void
	}

	const { partID, resourceName, onstate }: Props = $props()
</script>

<WidgetsProvider>
	<Probe
		{partID}
		{resourceName}
		onstate={(state) => onstate('first', state)}
	/>
</WidgetsProvider>
<WidgetsProvider>
	<Probe
		{partID}
		{resourceName}
		onstate={(state) => onstate('second', state)}
	/>
</WidgetsProvider>
