<!--
@component
The body of the audio input and audio output GetProperties widgets: the sample rate, the channel
count and the supported codecs, read from `client` and polled under the person's control. The two
widgets differ only in their client and API triplet.

```svelte
<AudioProperties {partID} {resourceName} {client} api={ResourceTriplets.AudioInput} />
```
-->
<script
	lang="ts"
	module
>
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	const POLL_KEYS = {
		[ResourceTriplets.AudioInput]: 'audio-input/getProperties',
		[ResourceTriplets.AudioOutput]: 'audio-output/getProperties',
	}
</script>

<script lang="ts">
	import type { AudioInClient, AudioOutClient } from '@viamrobotics/sdk'
	import type { ResourceClientContext } from '@viamrobotics/svelte-sdk'

	import { createResourceQuery } from '@viamrobotics/svelte-sdk'
	import { untrack } from 'svelte'

	import ApiSection from './ApiSection.svelte'
	import ReadoutRow from './ReadoutRow.svelte'
	import { createRefetchIntervalStore } from './refetch-interval-store.svelte.ts'
	import RefetchController from './RefetchController.svelte'

	interface Props {
		partID: string
		resourceName: string
		client: ResourceClientContext<AudioInClient | AudioOutClient>
		api: typeof ResourceTriplets.AudioInput | typeof ResourceTriplets.AudioOutput
	}

	const { partID, resourceName, client, api }: Props = $props()

	// The API is fixed for the widget's life, so its key is read once.
	const pollKey = untrack(() => POLL_KEYS[api])

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		pollKey
	)

	// The widget makes its client once, so the query binds to it once.
	const query = createResourceQuery(
		untrack(() => client),
		'getProperties',
		() => ({ refetchInterval: refetchInterval.current })
	)

	const properties = $derived(query.data)
	// One readout, so a long list is cut short at the box's edge instead of overflowing the pane.
	const codecsText = $derived(
		properties === undefined || properties.supportedCodecs.length === 0
			? undefined
			: properties.supportedCodecs.join(', ')
	)
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetProperties"
	{api}
	queries={[query]}
>
	<div
		aria-label="Properties"
		class="field-grid gap-y-1"
		role="group"
	>
		<ReadoutRow
			label="Sample rate"
			value={properties && String(properties.sampleRateHz)}
			suffix="Hz"
		/>
		<ReadoutRow
			label="Channels"
			value={properties && String(properties.numChannels)}
		/>
		<ReadoutRow
			label="Supported codecs"
			value={codecsText}
		/>
	</div>
	<div class="mt-auto">
		<RefetchController
			{refetchInterval}
			queries={[query]}
		/>
	</div>
</ApiSection>
