<!--
@component
Shows the status of any resource as JSON, using `getStatus`, and polls at a rate the person picks. It finds the resource by `partID` and `resourceName` in the part's resource list, and draws nothing until the list holds it. For a resource whose client the UI does not hold, it draws a notice that GetStatus for that API is not supported in the UI. It is a read, so it joins no conflict group. It takes no config props.
-->
<script lang="ts">
	import { useResourceStatuses } from '@viamrobotics/svelte-sdk'

	import GetStatus from './GetStatus.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const statuses = useResourceStatuses(() => partID)
	const resource = $derived(
		statuses.current.find((status) => status.name?.name === resourceName)?.name
	)
</script>

{#if resource}
	<GetStatus
		{partID}
		{resource}
	/>
{/if}
