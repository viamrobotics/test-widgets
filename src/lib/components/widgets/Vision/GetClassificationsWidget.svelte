<!--
@component
Lists the top classifications the vision service gives an image the person chooses, using `getClassifications`, and shows the image beside them. The image is a JPEG or PNG file. A Count field sets how many to ask for, starts at 3, and holds Execute back while it holds anything but a whole number of at least 1. Execute is also held back until an image is chosen and while a request is in flight. It is a read, so it joins no conflict group. It takes no config props. It needs a service that reports classification support in `getProperties`.
-->
<script
	module
	lang="ts"
>
	const DEFAULT_COUNT = 3
	const MIN_COUNT = 1
	const BUSY_REASON = 'Wait for the classifications in flight to finish.'
	const INVALID_COUNT_REASON = 'Enter a whole count of at least 1.'
</script>

<script lang="ts">
	import { NumberField } from '@viamrobotics/prime-controls'
	import { type Classification, VisionClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import FieldMessage from '#lib/components/FieldMessage.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import ChosenImageInput, { type ChosenImage } from './ChosenImageInput.svelte'
	import ClassificationList from './ClassificationList.svelte'
	import StillImageDetections from './StillImageDetections.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		VisionClient,
		() => partID,
		() => resourceName
	)

	const classificationsMutation = createResourceMutation(client, 'getClassifications')

	let count = $state<number | undefined>(DEFAULT_COUNT)

	// The image and its classifications are kept together, so the rows always belong to the image drawn.
	let result = $state.raw<{ image: ChosenImage; classifications: Classification[] }>()

	// `n` is a count of results, so only a whole number of at least one is sent.
	const validCount = $derived(
		count !== undefined && Number.isInteger(count) && count >= MIN_COUNT ? count : undefined
	)

	const blockedReason = $derived.by(() => {
		if (validCount === undefined) return INVALID_COUNT_REASON
		return classificationsMutation.isPending ? BUSY_REASON : undefined
	})

	const statusText = $derived.by(() => {
		if (classificationsMutation.isPending) return 'Getting classifications.'
		return classificationsMutation.isError ? 'Get classifications failed' : ''
	})

	function execute(image: ChosenImage) {
		if (validCount === undefined) {
			return
		}

		classificationsMutation.mutate(
			[image.bytes, image.width, image.height, image.mimeType, validCount],
			{
				onSuccess: (classifications) => {
					result = { image, classifications }
				},
			}
		)
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetClassifications"
	api={ResourceTriplets.Vision}
	mutations={[classificationsMutation]}
>
	<ChosenImageInput
		{blockedReason}
		{statusText}
		isFailure={classificationsMutation.isError}
		onexecute={execute}
	>
		<FieldMessage
			message={validCount === undefined ? INVALID_COUNT_REASON : undefined}
			state={validCount === undefined ? 'error' : undefined}
		>
			{#snippet children(field)}
				<NumberField
					bind:value={count}
					label="Count"
					min={MIN_COUNT}
					step={1}
					state={validCount === undefined ? 'error' : undefined}
					clearable
					{...field}
				/>
			{/snippet}
		</FieldMessage>
	</ChosenImageInput>
	{#if result}
		<StillImageDetections
			file={result.image.file}
			width={result.image.width}
			height={result.image.height}
			detections={[]}
			alt="Chosen image {result.image.file.name}"
		/>
	{/if}
	<ClassificationList classifications={result?.classifications ?? []} />
</ApiSection>
