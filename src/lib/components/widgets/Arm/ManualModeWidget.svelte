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

	import { useArmState } from './arm-state.svelte'
	import ManualMode from './ManualMode.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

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

	const propertiesQuery = createResourceQuery(client, 'getProperties')
	const supportsManualMode = $derived(propertiesQuery.data?.supportManualMode === true)

	const manualModeQuery = createResourceQuery(client, 'getManualMode', () => ({
		refetchInterval: refetchInterval.current,
		enabled: supportsManualMode,
	}))

	const setManualModeMutation = createResourceMutation(client, 'setManualMode')

	const { manualMode: manualModeGuard } = untrack(() => useArmState(partID, resourceName))

	let statusText = $state('')

	const sendManualMode = async (manualMode: boolean, enabledFor: number) => {
		const outcome = await manualModeGuard.run(() => {
			statusText = ''
			return setManualModeMutation.mutateAsync([manualMode, enabledFor])
		})
		if (outcome === 'failed') statusText = 'Set manual mode failed'
	}

	const setManualMode = (manualMode: boolean, enabledFor: number) => {
		void sendManualMode(manualMode, enabledFor)
	}
</script>

{#if supportsManualMode}
	<ApiSection
		method="SetManualMode"
		api={ResourceTriplets.Arm}
		queries={[propertiesQuery, manualModeQuery]}
		mutations={[setManualModeMutation]}
		class="grow flex-col gap-2"
	>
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
	</ApiSection>
{/if}
