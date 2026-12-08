<!--
@component
Shows the motor's position in revolutions, with poll controls for the refresh, using `getPosition`. It needs a motor that reports its position, and says so when the motor does not. It is a read, so it joins no conflict group.
-->
<script
	module
	lang="ts"
>
	const UNSUPPORTED_MESSAGE = 'This motor does not report its position.'
</script>

<script lang="ts">
	import { MotorClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { MISSING_VALUE } from '#lib/components/missing-value.js'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import { formatPositionReadout } from './motor-readout-format'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		MotorClient,
		() => partID,
		() => resourceName
	)

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'motor/getPosition'
	)

	const propertiesQuery = createResourceQuery(client, 'getProperties', {
		refetchInterval: false,
	})

	const positionQuery = createResourceQuery(client, 'getPosition', () => ({
		enabled: propertiesQuery.data?.positionReporting === true,
		refetchInterval: refetchInterval.current,
	}))

	const labelId = $props.id()
	const unsupportedHintId = `${labelId}-unsupported`

	const reportsPosition = $derived(propertiesQuery.data?.positionReporting === true)
	const isPositionUnsupported = $derived(propertiesQuery.data?.positionReporting === false)
	const position = $derived(
		reportsPosition && positionQuery.data !== undefined
			? formatPositionReadout(positionQuery.data)
			: MISSING_VALUE
	)

	const hasPosition = $derived(position !== MISSING_VALUE)
</script>

<ApiSection
	class="grow flex-col gap-1"
	method="GetPosition"
	api={ResourceTriplets.Motor}
	queries={[propertiesQuery, positionQuery]}
>
	<div class="field-row min-w-0">
		<span
			id={labelId}
			class="control-label min-w-0 shrink-0 truncate"
		>
			Position
		</span>
		<span
			aria-labelledby={labelId}
			class="readout font-roboto-mono min-w-0 truncate"
			role="group"
			aria-describedby={isPositionUnsupported ? unsupportedHintId : undefined}
		>
			<span class="readout-value">{position}</span>
			{#if hasPosition}
				<span class="readout-suffix">rev</span>
			{/if}
		</span>
	</div>
	{#if isPositionUnsupported}
		<span
			id={unsupportedHintId}
			class="text-subtle-1 text-xs"
		>
			{UNSUPPORTED_MESSAGE}
		</span>
	{:else}
		<div class="mt-auto">
			<RefetchController
				{refetchInterval}
				queries={[positionQuery]}
			/>
		</div>
	{/if}
</ApiSection>
