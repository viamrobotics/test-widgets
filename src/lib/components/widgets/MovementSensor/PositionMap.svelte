<!--
@component
Draws the sensor's position on a map with Follow, Center, and Satellite controls in a Map view panel, using `getProperties` once and then `getPosition` and `getCompassHeading` every 500 ms. While `MovementSensor.GetPosition` or `MovementSensor.GetCompassHeading` is mounted for the same sensor, the map runs no timer for that read. It draws what that widget reads, at the widget's rate, and holds still while the widget is paused. It is a read, so it joins no conflict group. The marker points along the compass heading when the sensor reports one. It needs a movement sensor that reports position, and a sensor that does not shows a "Not supported" row instead of the map. It takes no config props.
-->
<script
	module
	lang="ts"
>
	const POLL_INTERVAL_MS = 500
	// Street level: close enough to see the marker move, wide enough to keep the surroundings.
	const MAP_ZOOM = 15
</script>

<script lang="ts">
	import { Folder, Panel } from '@viamrobotics/prime-controls'
	import {
		CenterControls,
		DirectionalMarker,
		FollowControls,
		MapLibre,
		MapLibreMarker,
		MapProviders,
		NavigationControls,
		SatelliteControls,
	} from '@viamrobotics/prime-map'
	import { MovementSensorClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import SupportRow from '#lib/components/SupportRow.svelte'

	import { useMovementSensorState } from './movement-sensor-state.svelte'
	import { safeReadCoordinate, safeReadLatitude } from './safe-read-coordinate'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		MovementSensorClient,
		() => partID,
		() => resourceName
	)

	// The properties do not change while the sensor runs, so they are read once.
	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })

	const centerReasonId = $props.id()

	let isFollowing = $state(true)

	const isPositionSupported = $derived(propertiesQuery.data?.positionSupported === true)
	const isHeadingSupported = $derived(propertiesQuery.data?.compassHeadingSupported === true)

	const sensorState = useMovementSensorState(
		() => partID,
		() => resourceName
	)

	const positionQuery = createResourceQuery(client, 'getPosition', () => ({
		enabled: isPositionSupported,
		refetchInterval: ownPollInterval('getPosition'),
	}))

	const compassHeadingQuery = createResourceQuery(client, 'getCompassHeading', () => ({
		enabled: isPositionSupported && isHeadingSupported,
		refetchInterval: ownPollInterval('getCompassHeading'),
	}))

	// A widget polling the same read shares this query. A second timer would repeat its requests
	// and keep its readout moving while it is paused.
	function ownPollInterval(read: 'getPosition' | 'getCompassHeading') {
		return sensorState().pollingWidgets[read] > 0 ? false : POLL_INTERVAL_MS
	}

	const sectionErrors = useSectionErrors(() => ({
		queries: [
			propertiesQuery,
			...(isPositionSupported ? [positionQuery] : []),
			...(isPositionSupported && isHeadingSupported ? [compassHeadingQuery] : []),
		],
	}))

	const latitude = $derived(safeReadLatitude(positionQuery.data?.coordinate?.latitude))
	const longitude = $derived(safeReadCoordinate(positionQuery.data?.coordinate?.longitude))
	const heading = $derived(
		isPositionSupported && isHeadingSupported ? compassHeadingQuery.data : undefined
	)

	const centerHeldBackReason = $derived(
		isFollowing ? 'Stop following the sensor to move the map.' : undefined
	)
</script>

<div class="@container flex min-w-0 grow flex-col">
	<ControlSection
		title="Map"
		class="min-w-0 grow flex-col gap-3 p-2"
		{sectionErrors}
	>
		<Section.Body isLoading={sectionErrors.isLoading}>
			{#if propertiesQuery.data !== undefined}
				{#if isPositionSupported}
					<div
						aria-label="Map"
						class="relative aspect-4/3 w-full"
						role="region"
					>
						<MapLibre
							zoom={MAP_ZOOM}
							options={{ attributionControl: { compact: false } }}
							mapProvider={MapProviders.googleMaps}
							mapProviderKey={import.meta.env.VITE_GOOGLE_MAPS_API_KEY}
						>
							<NavigationControls
								position="top-left"
								showCompass={false}
							/>
							<div
								class="absolute top-2 right-2 z-10 flex max-h-full max-w-[calc(100%-1rem)] flex-col"
							>
								<Panel
									aria-label="Map view panel"
									class="min-h-0 w-full min-w-44 overflow-auto"
								>
									<FollowControls
										bind:following={isFollowing}
										lat={latitude}
										lng={longitude}
									/>
									<Folder title="Map view">
										<div class="flex flex-col gap-2 px-2 pb-2">
											<CenterControls
												readonly={centerHeldBackReason !== undefined}
												aria-describedby={centerHeldBackReason === undefined
													? undefined
													: centerReasonId}
											/>
											{#if centerHeldBackReason !== undefined}
												<span
													id={centerReasonId}
													class="sr-only"
												>
													{centerHeldBackReason}
												</span>
											{/if}
											<SatelliteControls />
										</div>
									</Folder>
								</Panel>
							</div>

							{#if latitude !== undefined && longitude !== undefined && heading !== undefined}
								<DirectionalMarker
									lat={latitude}
									lng={longitude}
									rotation={heading}
								/>
							{:else if latitude !== undefined && longitude !== undefined}
								<MapLibreMarker
									lat={latitude}
									lng={longitude}
								/>
							{/if}
						</MapLibre>
					</div>
				{:else}
					<SupportRow
						label="Position"
						isSupported={false}
					/>
				{/if}
			{/if}
		</Section.Body>
	</ControlSection>
</div>
