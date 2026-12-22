<!--
@component
The body of the audio input and audio output GetProperties widgets: the sample rate, the channel
count and the supported codecs, read from `client` once, and again on Refresh. The two widgets
differ only in their client and API triplet.

```svelte
<AudioProperties {client} api={ResourceTriplets.AudioInput} />
```
-->
<script lang="ts">
	import type { AudioInClient, AudioOutClient } from '@viamrobotics/sdk'
	import type { ResourceClientContext } from '@viamrobotics/svelte-sdk'
	import type { ResourceTriplets } from '#lib/resource-triplet.js'

	import { createResourceQuery } from '@viamrobotics/svelte-sdk'
	import { untrack } from 'svelte'

	import ApiSection from './ApiSection.svelte'
	import ReadoutRow from './ReadoutRow.svelte'
	import RefreshButton from './RefreshButton.svelte'
	import { useRetryUntilRead } from './retry-until-read.svelte.ts'

	interface Props {
		client: ResourceClientContext<AudioInClient | AudioOutClient>
		api: typeof ResourceTriplets.AudioInput | typeof ResourceTriplets.AudioOutput
	}

	const { client, api }: Props = $props()

	// The widget makes its client once, so the query binds to it once. The properties do not change
	// while the resource runs, so they are read once.
	const query = createResourceQuery(
		untrack(() => client),
		'getProperties',
		{ refetchInterval: false }
	)
	useRetryUntilRead(query)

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
	{#snippet actions()}
		<RefreshButton
			label="Refresh properties"
			queries={[query]}
		/>
	{/snippet}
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
</ApiSection>
