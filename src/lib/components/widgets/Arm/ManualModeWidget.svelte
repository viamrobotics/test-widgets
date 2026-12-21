<!--
@component
Enters and exits manual mode with `setManualMode`, and shows the current mode read with `getManualMode`. For an arm that does not report manual mode in `getProperties`, it shows a hint in place of the controls. The properties are read once. While they load the section shows its loading bar, and a failed read shows in its error indicator. It is in the manual mode group, shared with `Arm.SetManualMode`, so while one change is in flight the other is disabled and a press is dropped, never queued. The group is separate from the motion group, so it does not block a move. The mode polls, and the refresh controls pause it or read once.
-->
<script lang="ts">
	import { ArmClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
	} from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import { createRefetchIntervalStore } from '#lib/components/refetch-interval-store.svelte.js'
	import RefetchController from '#lib/components/RefetchController.svelte'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	import { useArmState } from './arm-state'
	import { MANUAL_MODE_UNSUPPORTED_HINT } from './arm-widget-reasons'
	import ManualMode from './ManualMode.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const { manualMode: manualModeGuard } = untrack(() => useArmState(partID, resourceName))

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
	const isUnsupported = $derived(propertiesQuery.data !== undefined && !supportsManualMode)
	const manualModeQuery = createResourceQuery(client, 'getManualMode', () => ({
		refetchInterval: refetchInterval.current,
		enabled: supportsManualMode,
	}))

	const setManualModeMutation = createResourceMutation(client, 'setManualMode')

	let statusText = $state('')

	async function sendManualMode(manualMode: boolean, enabledFor: number) {
		const outcome = await manualModeGuard.run(() => {
			statusText = ''
			return setManualModeMutation.mutateAsync([manualMode, enabledFor])
		})

		if (outcome === 'failed') statusText = 'Set manual mode failed'
	}

	function setManualMode(manualMode: boolean, enabledFor: number) {
		void sendManualMode(manualMode, enabledFor)
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="SetManualMode"
	api={ResourceTriplets.Arm}
	queries={[propertiesQuery, manualModeQuery]}
	mutations={[setManualModeMutation]}
>
	{#if supportsManualMode}
		<ManualMode
			isManualMode={manualModeQuery.data ?? false}
			isPending={manualModeGuard.isBusy}
			{setManualMode}
		/>
		<StatusLine text={statusText} />
		<div class="mt-auto">
			<RefetchController
				{refetchInterval}
				queries={[manualModeQuery]}
			/>
		</div>
	{:else if isUnsupported}
		<p class="text-subtle-1 text-xs">{MANUAL_MODE_UNSUPPORTED_HINT}</p>
	{/if}
</ApiSection>
