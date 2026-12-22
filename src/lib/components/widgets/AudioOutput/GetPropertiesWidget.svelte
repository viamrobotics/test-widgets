<!--
@component
Reads the audio output's sample rate, channel count, and supported codecs with `getProperties`. It reads once, retrying until the first answer, and Refresh reads again. It is a read, so it joins no conflict group and stays live while audio plays. It takes no config props.
-->
<script lang="ts">
	import { AudioOutClient } from '@viamrobotics/sdk'
	import { createResourceClient } from '@viamrobotics/svelte-sdk'
	import AudioProperties from '#lib/components/AudioProperties.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		AudioOutClient,
		() => partID,
		() => resourceName
	)
</script>

<AudioProperties
	{client}
	api={ResourceTriplets.AudioOutput}
/>
