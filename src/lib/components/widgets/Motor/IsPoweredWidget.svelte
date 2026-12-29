<!--
@component
Shows whether the motor is powered and the power fraction it is running at, using `isPowered`. It polls every 500 ms. It is a read, so it joins no conflict group.
-->
<script lang="ts">
	import { StatusDot } from '@viamrobotics/prime-ui'
	import { MotorClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { STATUS_POLL_INTERVAL_MS } from '#lib/components/status-poll-interval.js'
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

	const isPoweredQuery = createResourceQuery(client, 'isPowered', {
		refetchInterval: STATUS_POLL_INTERVAL_MS,
	})

	const labelId = $props.id()

	const isPowered = $derived(isPoweredQuery.data?.[0] === true)
	const powerFraction = $derived(isPoweredQuery.data?.[1] ?? 0)
	const readout = $derived(formatPowerReadout(isPowered, powerFraction))
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="IsPowered"
	api={ResourceTriplets.Motor}
	queries={[isPoweredQuery]}
>
	<div class="field-row min-w-0">
		<span
			id={labelId}
			class="control-label min-w-0 shrink-0 truncate"
		>
			Power
		</span>
		<span
			aria-labelledby={labelId}
			class="readout font-roboto-mono min-w-0 truncate"
			role="group"
		>
			<span class="readout-value inline-flex items-center gap-2">
				{#if isPoweredQuery.data !== undefined}
					<StatusDot
						label={isPowered ? 'Powered' : 'Not powered'}
						state={isPowered ? 'success' : 'disabled'}
					/>
				{/if}
				{readout}
			</span>
		</span>
	</div>
</ApiSection>
