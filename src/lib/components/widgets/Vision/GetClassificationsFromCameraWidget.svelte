<!--
@component
Lists the top classifications the vision service gives a camera's current image, using `getClassificationsFromCamera`, and polls at a rate the person picks. A Count field sets how many to ask for, starts at 3, and pauses the poll while it holds anything but a whole number of at least 1. It is a read, so it joins no conflict group. It takes `cameraName`, which fixes the camera and removes the Camera row. It needs a service that reports classification support in `getProperties`.
-->
<script
	module
	lang="ts"
>
	const DEFAULT_COUNT = 3
	const MIN_COUNT = 1
	const INVALID_COUNT_MESSAGE = 'Enter a whole count of at least 1.'
</script>

<script lang="ts">
	import { NumberField } from '@viamrobotics/prime-controls'
	import { VisionClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import FieldMessage from '#lib/components/FieldMessage.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import { createCameraChoice } from './camera-choice.svelte'
	import CameraSelect from './CameraSelect.svelte'
	import ClassificationList from './ClassificationList.svelte'

	interface Props {
		partID: string
		resourceName: string
		/** The camera to read. Set, the widget draws no `Camera` row, and `''` is the service's default camera. */
		// Set, the widget draws no Camera row. An empty string is the service's default camera.
		cameraName?: string
	}

	const { partID, resourceName, cameraName }: Props = $props()

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'vision/getClassificationsFromCamera'
	)

	const choice = createCameraChoice(() => partID)

	const client = createResourceClient(
		VisionClient,
		() => partID,
		() => resourceName
	)

	let count = $state<number | undefined>(DEFAULT_COUNT)

	const activeCameraName = $derived(cameraName ?? choice.cameraName)

	// `n` is a count of results, so only a whole number of at least one is sent.
	const validCount = $derived(
		count !== undefined && Number.isInteger(count) && count >= MIN_COUNT ? count : undefined
	)

	const classificationsQuery = createResourceQuery(
		client,
		'getClassificationsFromCamera',
		(): Parameters<VisionClient['getClassificationsFromCamera']> => [
			activeCameraName,
			validCount ?? DEFAULT_COUNT,
		],
		() => ({ enabled: validCount !== undefined, refetchInterval: refetchInterval.current })
	)
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetClassificationsFromCamera"
	api={ResourceTriplets.Vision}
	queries={[classificationsQuery]}
>
	<div class="flex flex-col gap-2">
		<div class="field-grid gap-y-2">
			{#if cameraName === undefined}
				<CameraSelect {choice} />
			{/if}
			<FieldMessage
				message={validCount === undefined ? INVALID_COUNT_MESSAGE : undefined}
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
		</div>
		<ClassificationList classifications={classificationsQuery.data ?? []} />
	</div>
	<div class="mt-auto">
		<RefetchController
			{refetchInterval}
			queries={[classificationsQuery]}
		/>
	</div>
</ApiSection>
