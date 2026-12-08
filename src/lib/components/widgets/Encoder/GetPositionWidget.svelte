<!--
@component
Shows the encoder's position, with `getPosition`, and polls it. A Position type field picks angle in degrees or tick count, and starts on a type the encoder says it supports according to `getProperties`. It is a read, so it joins no conflict group and stays live while a reset is in flight. It takes no config props.
-->
<script lang="ts">
	import { Select } from '@viamrobotics/prime-controls'
	import { EncoderClient, EncoderPositionType } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import {
		buildEncoderPositionArgs,
		POSITION_TYPE_ITEMS,
		type PositionTypeArgs,
	} from './encoder-position-type'
	import Position from './Position.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'encoder/getPosition'
	)

	const client = createResourceClient(
		EncoderClient,
		() => partID,
		() => resourceName
	)

	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })

	// Until the person picks a type, the request names one the encoder says it supports.
	let chosenPositionType = $state<EncoderPositionType>()
	const positionType = $derived(
		chosenPositionType ?? buildEncoderPositionArgs(propertiesQuery.data)[0]
	)

	function choosePositionType(next: string | undefined) {
		const item = POSITION_TYPE_ITEMS.find(({ value }) => value === next)
		if (item === undefined) return
		chosenPositionType = Number(item.value)
	}

	// An encoder whose properties cannot be read is asked for the type the field shows, unspecified.
	const isPositionTypeSettled = $derived(
		chosenPositionType !== undefined ||
			propertiesQuery.data !== undefined ||
			propertiesQuery.isError
	)

	const positionQuery = createResourceQuery(
		client,
		'getPosition',
		(): PositionTypeArgs => [positionType],
		() => ({
			enabled: isPositionTypeSettled,
			refetchInterval: refetchInterval.current,
		})
	)
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetPosition"
	api={ResourceTriplets.Encoder}
	queries={[propertiesQuery, positionQuery]}
>
	<Select
		bind:value={() => String(positionType), choosePositionType}
		label="Position type"
		items={POSITION_TYPE_ITEMS}
	/>
	<Position data={positionQuery.data} />
	<div class="mt-auto">
		<RefetchController
			{refetchInterval}
			queries={[positionQuery]}
		/>
	</div>
</ApiSection>
