<!--
@component
Shows what the camera supports, using `getProperties`: point cloud support, frame rate, MIME types, intrinsics, and distortion. It is a read, so it joins no conflict group. It reads once, retrying until the first answer, and Refresh reads again. It takes no config props.
-->
<script lang="ts">
	import { CameraClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { MISSING_VALUE } from '#lib/components/missing-value.js'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import RefreshButton from '#lib/components/RefreshButton.svelte'
	import { useRetryUntilRead } from '#lib/components/retry-until-read.svelte.js'
	import SupportRow from '#lib/components/SupportRow.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import { distortionCoefficientName } from './distortion-coefficient-name.ts'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		CameraClient,
		() => partID,
		() => resourceName
	)

	// The properties do not change while the camera runs, so they are read once.
	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })
	useRetryUntilRead(propertiesQuery)

	const properties = $derived(propertiesQuery.data)
	const intrinsics = $derived(properties?.intrinsicParameters)
	const distortion = $derived(properties?.distortionParameters)

	function numberText(value: number | undefined) {
		return value === undefined ? undefined : String(value)
	}

	const mimeTypesText = $derived(
		properties === undefined || properties.mimeTypes.length === 0
			? MISSING_VALUE
			: properties.mimeTypes.join(', ')
	)

	const intrinsicReadouts = $derived([
		{ label: 'Width', value: intrinsics?.widthPx },
		{ label: 'Height', value: intrinsics?.heightPx },
		{ label: 'Focal X', value: intrinsics?.focalXPx },
		{ label: 'Focal Y', value: intrinsics?.focalYPx },
		{ label: 'Center X', value: intrinsics?.centerXPx },
		{ label: 'Center Y', value: intrinsics?.centerYPx },
	])

	const distortionModel = $derived(distortion?.model === '' ? undefined : distortion?.model)

	const distortionReadouts = $derived(
		distortion === undefined || distortion.parameters.length === 0
			? [{ label: 'Parameters', value: undefined }]
			: distortion.parameters.map((value, index) => ({
					label: distortionCoefficientName(distortionModel, index),
					value,
				}))
	)
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetProperties"
	api={ResourceTriplets.Camera}
	queries={[propertiesQuery]}
>
	{#snippet actions()}
		<RefreshButton
			label="Refresh properties"
			queries={[propertiesQuery]}
		/>
	{/snippet}
	<div
		aria-label="Properties"
		class="field-grid gap-y-1"
		role="group"
	>
		<SupportRow
			label="Point cloud"
			isSupported={properties?.supportsPcd}
		/>
		<ReadoutRow
			label="Frame rate"
			value={properties?.frameRate === undefined ? undefined : String(properties.frameRate)}
			suffix="fps"
		/>
	</div>

	<p class="text-subtle-2 text-xs">MIME types: {mimeTypesText}</p>

	<h4 class="text-xs font-semibold">Intrinsics</h4>
	<div
		aria-label="Intrinsics"
		class="field-grid gap-y-1"
		role="group"
	>
		{#each intrinsicReadouts as readout (readout.label)}
			<ReadoutRow
				label={readout.label}
				value={numberText(readout.value)}
				suffix="px"
			/>
		{/each}
	</div>

	<h4 class="text-xs font-semibold">Distortion</h4>
	<div
		aria-label="Distortion"
		class="field-grid gap-y-1"
		role="group"
	>
		<ReadoutRow
			label="Distortion model"
			value={distortionModel}
		/>
		{#each distortionReadouts as readout (readout.label)}
			<ReadoutRow
				label={readout.label}
				value={numberText(readout.value)}
			/>
		{/each}
	</div>
</ApiSection>
