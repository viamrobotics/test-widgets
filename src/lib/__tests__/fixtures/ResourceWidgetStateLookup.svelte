<script lang="ts">
	import WidgetsProvider from '#lib/WidgetsProvider.svelte'

	import LookupProbe from './ResourceWidgetStateLookupProbe.svelte'

	interface Props {
		partID: string
		resourceName: string
		onstate: (state: object) => void
	}

	const { partID, resourceName, onstate }: Props = $props()
</script>

<WidgetsProvider>
	<LookupProbe
		{partID}
		{resourceName}
		{onstate}
	/>
</WidgetsProvider>
