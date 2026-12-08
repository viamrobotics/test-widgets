<!--
@component
Sends a `DoCommand` to any resource, with an input editor for the JSON command and an output editor for the reply, using `doCommand`. It finds the resource by `partID` and `resourceName` in the part's resource list, and draws nothing until the list holds it. For a resource whose client the UI does not hold, it draws a notice that the method is not supported in the UI. Execute is held back while a command is in flight, and the widget joins no conflict group. It takes `input`, a bindable value for the editor text. Unbound, it keeps the text per resource in local storage.
-->
<script lang="ts">
	import type { DoCommandWidgetProps } from '#lib/resource-widget-types.js'

	import { useResourceStatuses } from '@viamrobotics/svelte-sdk'

	import DoCommand from './DoCommand.svelte'

	let { partID, resourceName, input = $bindable() }: DoCommandWidgetProps = $props()

	const statuses = useResourceStatuses(() => partID)
	const resource = $derived(
		statuses.current.find((status) => status.name?.name === resourceName)?.name
	)
</script>

{#if resource}
	<DoCommand
		{partID}
		{resource}
		bind:input
	/>
{/if}
