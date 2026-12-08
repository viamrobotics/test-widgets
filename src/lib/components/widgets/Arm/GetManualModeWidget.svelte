<!--
@component
Shows whether the arm is in manual mode, read with `getManualMode`. It reads `getProperties` once and only polls the mode for an arm that reports manual mode. It joins no conflict group and is a query, so it stays live while a move is in flight. The mode polls, and the refresh controls pause it or read once.
-->
<script
	lang="ts"
	module
>
	const MISSING_VALUE = '-'
	const DOT_LABEL = 'Manual mode'
</script>

<script lang="ts">
	import { StatusDot } from '@viamrobotics/prime-ui'
	import { ArmClient } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceQuery } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import { MANUAL_MODE_UNSUPPORTED_HINT } from './arm-widget-reasons'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const labelId = $props.id()
	const hintId = `${labelId}-hint`

	const refetchInterval = createRefetchIntervalStore(
		() => partID,
		() => resourceName,
		'arm/getManualMode'
	)

	const client = createResourceClient(
		ArmClient,
		() => partID,
		() => resourceName
	)

	// The properties do not change while the arm runs, so they are read once.
	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })

	const supportsManualMode = $derived(propertiesQuery.data?.supportManualMode === true)

	const manualModeQuery = createResourceQuery(client, 'getManualMode', () => ({
		refetchInterval: refetchInterval.current,
		enabled: supportsManualMode,
	}))

	const isManualMode = $derived(supportsManualMode ? manualModeQuery.data : undefined)
	const manualModeText = $derived(isManualMode ? 'On' : 'Off')

	const isUnsupported = $derived(propertiesQuery.data !== undefined && !supportsManualMode)
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="GetManualMode"
	api={ResourceTriplets.Arm}
	queries={[propertiesQuery, manualModeQuery]}
>
	<div class="field-row min-w-0">
		<span
			id={labelId}
			class="control-label min-w-0 shrink-0 truncate"
		>
			Manual mode
		</span>
		<span
			aria-labelledby={labelId}
			class="readout font-roboto-mono inline-flex items-center gap-2"
			role="group"
			aria-describedby={isUnsupported ? hintId : undefined}
		>
			{#if isManualMode === undefined}
				{MISSING_VALUE}
			{:else}
				<StatusDot
					label={DOT_LABEL}
					state={isManualMode ? 'success' : 'disabled'}
				/>
				<span class="readout-value">{manualModeText}</span>
			{/if}
		</span>
	</div>
	{#if isUnsupported}
		<p
			id={hintId}
			class="text-subtle-1 text-xs"
		>
			{MANUAL_MODE_UNSUPPORTED_HINT}
		</p>
	{/if}
	{#if supportsManualMode}
		<div class="mt-auto">
			<RefetchController
				{refetchInterval}
				queries={[manualModeQuery]}
			/>
		</div>
	{/if}
</ApiSection>
