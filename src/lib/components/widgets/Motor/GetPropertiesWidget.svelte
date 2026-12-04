<script lang="ts">
	import { StatusDot } from '@viamrobotics/prime-ui'
	import { MotorClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const MISSING_VALUE = '-'
	const labelId = $props.id()

	const client = createResourceClient(
		MotorClient,
		() => partID,
		() => resourceName
	)

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'motor/getProperties'
	)

	const propertiesQuery = createResourceQuery(client, 'getProperties', () => ({
		refetchInterval: refetchInterval.current,
	}))

	const positionReporting = $derived(propertiesQuery.data?.positionReporting)

	const positionReportingText = $derived.by(() => {
		if (positionReporting === undefined) return MISSING_VALUE
		return positionReporting ? 'Yes' : 'No'
	})
</script>

<ApiSection
	method="GetProperties"
	api={ResourceTriplets.Motor}
	queries={[propertiesQuery]}
	class="grow flex-col gap-1"
>
	<div class="field-row min-w-0">
		<span
			id={labelId}
			class="control-label min-w-0 shrink-0 truncate"
		>
			Position reporting
		</span>
		<span
			role="group"
			aria-labelledby={labelId}
			class="readout font-roboto-mono inline-flex items-center gap-2"
		>
			{#if positionReporting !== undefined}
				<StatusDot
					state={positionReporting ? 'success' : 'disabled'}
					label={positionReporting ? 'Reporting' : 'Not reporting'}
					aria-hidden="true"
				/>
			{/if}
			<span class="readout-value">{positionReportingText}</span>
		</span>
	</div>
	<div class="mt-auto">
		<RefetchController
			{refetchInterval}
			queries={[propertiesQuery]}
		/>
	</div>
</ApiSection>
