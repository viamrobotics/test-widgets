<!--
@component
Shows whether the SLAM service uses Cloud SLAM, its mapping mode, and its sensor types, using `getProperties`. It reads once, retrying until the first answer, and Refresh reads again. It is a read, so it joins no conflict group. It takes no config props.
-->
<script lang="ts">
	import { StatusDot } from '@viamrobotics/prime-ui'
	import { slamApi, SlamClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { MISSING_VALUE } from '#lib/components/missing-value.js'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import RefreshButton from '#lib/components/RefreshButton.svelte'
	import { useRetryUntilRead } from '#lib/components/retry-until-read.svelte.js'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const id = $props.id()

	const mappingModeLabels: Record<slamApi.MappingMode, string> = {
		[slamApi.MappingMode.UNSPECIFIED]: MISSING_VALUE,
		[slamApi.MappingMode.CREATE_NEW_MAP]: 'Create new map',
		[slamApi.MappingMode.LOCALIZE_ONLY]: 'Localize only',
		[slamApi.MappingMode.UPDATE_EXISTING_MAP]: 'Update existing map',
	}

	const sensorTypeLabels: Record<slamApi.SensorType, string> = {
		[slamApi.SensorType.UNSPECIFIED]: MISSING_VALUE,
		[slamApi.SensorType.CAMERA]: 'Camera',
		[slamApi.SensorType.MOVEMENT_SENSOR]: 'Movement sensor',
	}

	const client = createResourceClient(
		SlamClient,
		() => partID,
		() => resourceName
	)

	// The properties do not change while the service runs, so they are read once.
	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })
	useRetryUntilRead(propertiesQuery)

	const properties = $derived(propertiesQuery.data)

	const cloudSlamText = $derived.by(() => {
		if (properties === undefined) return MISSING_VALUE
		return properties.cloudSlam ? 'Yes' : 'No'
	})

	const mappingModeText = $derived(
		properties === undefined ? undefined : mappingModeLabels[properties.mappingMode]
	)

	const stateFileTypeText = $derived(
		properties?.internalStateFileType === '' ? undefined : properties?.internalStateFileType
	)

	const sensors = $derived(properties?.sensorInfo ?? [])
</script>

<ApiSection
	class="grow flex-col gap-1"
	method="GetProperties"
	api={ResourceTriplets.Slam}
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
		<div class="field-row min-w-0">
			<span
				id="{id}-cloud-slam"
				class="control-label min-w-0 shrink-0 truncate"
			>
				Cloud SLAM
			</span>
			<span
				aria-labelledby="{id}-cloud-slam"
				class="readout font-roboto-mono min-w-0"
				role="group"
			>
				<span class="readout-value inline-flex items-center gap-2">
					{#if properties !== undefined}
						<StatusDot
							label={properties.cloudSlam ? 'Cloud SLAM on' : 'Cloud SLAM off'}
							state={properties.cloudSlam ? 'success' : 'disabled'}
							aria-hidden="true"
						/>
					{/if}
					{cloudSlamText}
				</span>
			</span>
		</div>
		<ReadoutRow
			label="Mapping mode"
			value={mappingModeText}
		/>
		<ReadoutRow
			label="Internal state file type"
			value={stateFileTypeText}
		/>
	</div>

	<p
		id="{id}-sensors"
		class="text-xs font-semibold"
	>
		Sensors
	</p>
	{#if sensors.length === 0}
		<p
			aria-labelledby="{id}-sensors"
			class="readout font-roboto-mono"
			role="group"
		>
			<span class="readout-value">{MISSING_VALUE}</span>
		</p>
	{:else}
		<ul
			aria-labelledby="{id}-sensors"
			class="flex flex-col gap-1"
		>
			{#each sensors as sensor, index (index)}
				<li class="flex min-w-0 items-center justify-between gap-2">
					<span class="readout font-roboto-mono min-w-0 truncate">{sensor.name}</span>
					<span class="text-subtle-2 shrink-0 text-xs">
						{sensorTypeLabels[sensor.type] ?? MISSING_VALUE}
					</span>
				</li>
			{/each}
		</ul>
	{/if}
</ApiSection>
