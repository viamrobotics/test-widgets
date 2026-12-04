<script lang="ts">
	import { AudioInClient } from '@viamrobotics/sdk'
	import { createResourceClient } from '@viamrobotics/svelte-sdk'
	import AudioProperties from '#lib/components/AudioProperties.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		AudioInClient,
		() => partID,
		() => resourceName
	)
</script>

<AudioProperties
	{partID}
	{resourceName}
	{client}
	api={ResourceTriplets.AudioInput}
/>
