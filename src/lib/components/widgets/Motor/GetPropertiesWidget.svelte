<!--
@component
Shows whether the motor reports its position, using `getProperties`. Other motor widgets read the same answer to decide what they offer. It reads once, retrying until the first answer, and Refresh reads again. It is a read, so it joins no conflict group.
-->
<script lang="ts">
	import { StatusDot } from '@viamrobotics/prime-ui'
	import { MotorClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { MISSING_VALUE } from '#lib/components/missing-value.js'
	import RefreshButton from '#lib/components/RefreshButton.svelte'
	import { useRetryUntilRead } from '#lib/components/retry-until-read.svelte.js'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const labelId = $props.id()

	const client = createResourceClient(
		MotorClient,
		() => partID,
		() => resourceName
	)

	// The properties do not change while the motor runs, so they are read once.
	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })
	useRetryUntilRead(propertiesQuery)

	const positionReporting = $derived(propertiesQuery.data?.positionReporting)

	const positionReportingText = $derived.by(() => {
		if (positionReporting === undefined) return MISSING_VALUE
		return positionReporting ? 'Yes' : 'No'
	})
</script>

<ApiSection
	class="grow flex-col gap-1"
	method="GetProperties"
	api={ResourceTriplets.Motor}
	queries={[propertiesQuery]}
>
	{#snippet actions()}
		<RefreshButton
			label="Refresh properties"
			queries={[propertiesQuery]}
		/>
	{/snippet}
	<div class="field-row min-w-0">
		<span
			id={labelId}
			class="control-label min-w-0 shrink-0 truncate"
		>
			Position reporting
		</span>
		<span
			aria-labelledby={labelId}
			class="readout font-roboto-mono inline-flex items-center gap-2"
			role="group"
		>
			{#if positionReporting !== undefined}
				<StatusDot
					label={positionReporting ? 'Reporting' : 'Not reporting'}
					state={positionReporting ? 'success' : 'disabled'}
					aria-hidden="true"
				/>
			{/if}
			<span class="readout-value">{positionReportingText}</span>
		</span>
	</div>
</ApiSection>
