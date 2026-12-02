<script lang="ts">
	import type { DoCommandWidgetProps } from '#lib/resource-widget-types.js'

	import { useResourceStatuses } from '@viamrobotics/svelte-sdk'
	import { untrack } from 'svelte'

	import DoCommand from './DoCommand.svelte'

	const { partID, resourceName, initialInput, onInputChange }: DoCommandWidgetProps = $props()

	const startingInput = untrack(() => initialInput)

	const statuses = useResourceStatuses(() => partID)
	const resource = $derived(
		statuses.current.find((status) => status.name?.name === resourceName)?.name
	)
</script>

{#if resource}
	<DoCommand
		{partID}
		{resource}
		input={startingInput}
		{onInputChange}
	/>
{/if}
