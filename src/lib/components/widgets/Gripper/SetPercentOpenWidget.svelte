<!--
@component
Moves the gripper to a percent open typed in a field, from 0% closed to 100% open, using `setPercentOpen` with 0.0 to 1.0, from an Execute button. It reads `getProperties` once and renders nothing until the gripper reports percent open support, so a gripper without it, or a viam-server too old to answer, shows no empty section. It joins the `motion` conflict group with Open, Grab, GoToInputs, and PercentOpen, so while one of their calls is in flight Execute is held back and a press is dropped, never queued. It takes no config props.
-->
<script
	module
	lang="ts"
>
	const RANGE_MESSAGE = 'Enter a percent open from 0 to 100.'
</script>

<script lang="ts">
	import { mdiPlayCircleOutline } from '@mdi/js'
	import { NumberField } from '@viamrobotics/prime-controls'
	import { Icon } from '@viamrobotics/prime-ui'
	import { GripperClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
	} from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { PERCENT } from '#lib/components/percent.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	import { GRIPPER_BUSY_REASON, useGripperState } from './gripper-state'
	import { readPercentOpenSupport } from './percent-open-support'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const client = createResourceClient(
		GripperClient,
		() => partID,
		() => resourceName
	)

	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })
	const support = $derived(readPercentOpenSupport(propertiesQuery))

	const setPercentOpenMutation = createResourceMutation(client, 'setPercentOpen')
	const { motion } = untrack(() => useGripperState(partID, resourceName))

	let percent = $state<number | undefined>()
	let statusText = $state('')

	const isPercentValid = $derived(
		percent !== undefined && Number.isFinite(percent) && percent >= 0 && percent <= PERCENT
	)

	const heldBackReason = $derived.by(() => {
		if (!isPercentValid) return RANGE_MESSAGE
		return motion.isBusy ? GRIPPER_BUSY_REASON : undefined
	})

	async function execute() {
		if (heldBackReason !== undefined || percent === undefined) return
		const target = percent
		const outcome = await motion.run(() => {
			statusText = `Moving to ${target}%`
			return setPercentOpenMutation.mutateAsync([target / PERCENT])
		})

		if (outcome === undefined) return
		statusText = outcome === 'succeeded' ? `Moved to ${target}%` : 'Set percent open failed'
	}
</script>

{#if support === 'supported'}
	<ApiSection
		class="grow flex-col gap-2"
		method="SetPercentOpen"
		api={ResourceTriplets.Gripper}
		mutations={[setPercentOpenMutation]}
	>
		<div class="flex flex-wrap items-end gap-2">
			<div class="min-w-32 flex-1">
				<NumberField
					bind:value={percent}
					label="Percent open"
					suffix="%"
					min={0}
					max={PERCENT}
					step={1}
				/>
			</div>
			<HeldBack reason={heldBackReason}>
				{#snippet children(heldBack)}
					<button
						class="button button-dark button-compact"
						type="button"
						{...heldBack}
						onclick={execute}
					>
						<Icon
							icon={mdiPlayCircleOutline}
							size="sm"
						/>
						Execute
					</button>
				{/snippet}
			</HeldBack>
		</div>
		<StatusLine text={statusText} />
	</ApiSection>
{/if}
