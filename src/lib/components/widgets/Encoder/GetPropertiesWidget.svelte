<!--
@component
Shows which position types the encoder supports, with `getProperties`. It reads once, retrying until the first answer, and Refresh reads again. It is a read, so it joins no conflict group. It takes no config props.
-->
<script lang="ts">
	import { EncoderClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import RefreshButton from '#lib/components/RefreshButton.svelte'
	import { useRetryUntilRead } from '#lib/components/retry-until-read.svelte.js'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import PropertiesReadout from './PropertiesReadout.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		EncoderClient,
		() => partID,
		() => resourceName
	)

	// The properties do not change while the encoder runs, so they are read once.
	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })
	useRetryUntilRead(propertiesQuery)
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetProperties"
	api={ResourceTriplets.Encoder}
	queries={[propertiesQuery]}
>
	{#snippet actions()}
		<RefreshButton
			label="Refresh properties"
			queries={[propertiesQuery]}
		/>
	{/snippet}
	<PropertiesReadout properties={propertiesQuery.data} />
</ApiSection>
