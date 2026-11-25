<script lang="ts">
	import { StatusDot } from '@viamrobotics/prime-ui'
	import { MotorClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import { formatPowerReadout } from './motor-readout-format'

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
		'motor/isPowered'
	)

	const isPoweredQuery = createResourceQuery(client, 'isPowered', () => ({
		refetchInterval: refetchInterval.current,
	}))

	const labelId = $props.id()

	const isPowered = $derived(isPoweredQuery.data?.[0] === true)
	const powerFraction = $derived(isPoweredQuery.data?.[1] ?? 0)
	const readout = $derived(formatPowerReadout(isPowered, powerFraction))
</script>

<ApiSection
	method="IsPowered"
	api={ResourceTriplets.Motor}
	queries={[isPoweredQuery]}
	class="grow flex-col gap-1"
>
	<div class="field-row min-w-0">
		<span
			id={labelId}
			class="control-label min-w-0 shrink-0 truncate"
		>
			Power
		</span>
		<span
			role="group"
			aria-labelledby={labelId}
			class="readout font-roboto-mono min-w-0 truncate"
		>
			<span class="readout-value inline-flex items-center gap-2">
				{#if isPoweredQuery.data !== undefined}
					<StatusDot
						state={isPowered ? 'success' : 'danger'}
						label={isPowered ? 'Powered' : 'Not powered'}
					/>
				{/if}
				{readout}
			</span>
		</span>
	</div>
	<div class="mt-auto">
		<RefetchController
			{refetchInterval}
			queries={[isPoweredQuery]}
		/>
	</div>
</ApiSection>
