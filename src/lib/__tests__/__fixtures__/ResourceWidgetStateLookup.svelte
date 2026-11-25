<script lang="ts">
	import WidgetsProvider from '#lib/WidgetsProvider.svelte'

	import LookupProbe from './ResourceWidgetStateLookupProbe.svelte'

	interface Props {
		partID: string
		resourceName: string
		onState: (state: object) => void
	}

	const { partID, resourceName, onState }: Props = $props()
</script>

<WidgetsProvider>
	<LookupProbe
		{partID}
		{resourceName}
		{onState}
	/>
</WidgetsProvider>
