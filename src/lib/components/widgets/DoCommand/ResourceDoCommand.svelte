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
