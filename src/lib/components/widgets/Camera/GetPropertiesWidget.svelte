<!--
@component
Shows what the camera supports, using `getProperties`: point cloud support, frame rate, MIME types, intrinsics, and distortion. It is a read, so it joins no conflict group, and it polls at a rate the person picks. It takes no config props.
-->
<script lang="ts">
	import { CameraClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { MISSING_VALUE } from '#lib/components/missing-value.js'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import SupportRow from '#lib/components/SupportRow.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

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

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'camera/getProperties'
	)

	const propertiesQuery = createResourceQuery(client, 'getProperties', () => ({
		refetchInterval: refetchInterval.current,
	}))

	const properties = $derived(propertiesQuery.data)
	const intrinsics = $derived(properties?.intrinsicParameters)
	const distortion = $derived(properties?.distortionParameters)

	function numberText(value: number | undefined) {
		return value === undefined ? MISSING_VALUE : String(value)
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

	const distortionParameters = $derived(
		distortion === undefined || distortion.parameters.length === 0
			? [undefined]
			: distortion.parameters
	)

	const distortionModel = $derived(distortion?.model === '' ? undefined : distortion?.model)
</script>

{#snippet cell(text: string, label: string, suffix?: string)}
	<div class="flex min-w-0 flex-col gap-0.5">
		<span class="control-label truncate">{label}</span>
		<span class="readout font-roboto-mono">
			<span class="readout-value">{text}</span>
			{#if suffix !== undefined && text !== MISSING_VALUE}
				<span class="readout-suffix">{suffix}</span>
			{/if}
		</span>
	</div>
{/snippet}

<ApiSection
	class="grow flex-col gap-2"
	method="GetProperties"
	api={ResourceTriplets.Camera}
	queries={[propertiesQuery]}
>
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
		class="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-x-1 gap-y-2"
		role="group"
	>
		{#each intrinsicReadouts as readout (readout.label)}
			{@render cell(numberText(readout.value), readout.label, 'px')}
		{/each}
	</div>

	<h4 class="text-xs font-semibold">Distortion</h4>
	<ReadoutRow
		label="Distortion model"
		value={distortionModel}
	/>
	<div
		aria-label="Distortion parameters"
		class="grid grid-cols-[repeat(auto-fill,minmax(3rem,1fr))] gap-x-1 gap-y-2"
		role="group"
	>
		{#each distortionParameters as parameter, index (index)}
			{@render cell(numberText(parameter), String(index + 1))}
		{/each}
	</div>
	<div class="mt-auto">
		<RefetchController
			{refetchInterval}
			queries={[propertiesQuery]}
		/>
	</div>
</ApiSection>
