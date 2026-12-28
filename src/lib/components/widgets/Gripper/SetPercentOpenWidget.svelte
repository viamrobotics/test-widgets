<!--
@component
Moves the gripper to a percent open typed in a field, from 0% closed to 100% open, using `setPercentOpen` with 0.0 to 1.0, from an Execute button. It reads `getProperties` once, and the field and Execute are held back for a gripper that does not report percent open support, or a viam-server too old to answer. It joins the `motion` conflict group with Open, Grab, GoToInputs, and PercentOpen, so while one of their calls is in flight Execute is held back and a press is dropped, never queued. It takes no config props.
-->
<script
	module
	lang="ts"
>
	const RANGE_MESSAGE = 'Enter a percent open from 0 to 100.'
	const LOADING_REASON = 'Wait for the gripper properties to load.'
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
	import { PERCENT_OPEN_UNSUPPORTED_HINT, readPercentOpenSupport } from './percent-open-support'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const fieldId = $props.id()
	const unsupportedHintId = `${fieldId}-unsupported`
	const loadingReasonId = `${fieldId}-loading`

	const client = createResourceClient(
		GripperClient,
		() => partID,
		() => resourceName
	)

	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })
	const support = $derived(readPercentOpenSupport(propertiesQuery))
	const isUnsupported = $derived(support === 'unsupported')

	const setPercentOpenMutation = createResourceMutation(client, 'setPercentOpen')
	const { motion } = untrack(() => useGripperState(partID, resourceName))

	let percent = $state<number | undefined>()
	let status = $state({ text: '', isFailure: false })

	const isPercentValid = $derived(
		percent !== undefined && Number.isFinite(percent) && percent >= 0 && percent <= PERCENT
	)

	// The field is held back only while the gripper cannot take a percent open at all.
	const fieldHeldBackReason = $derived.by(() => {
		if (isUnsupported) return PERCENT_OPEN_UNSUPPORTED_HINT
		return support === 'unknown' ? LOADING_REASON : undefined
	})

	const fieldReasonId = $derived.by(() => {
		if (isUnsupported) return unsupportedHintId
		return fieldHeldBackReason === undefined ? undefined : loadingReasonId
	})

	const heldBackReason = $derived.by(() => {
		if (fieldHeldBackReason !== undefined) return fieldHeldBackReason
		if (!isPercentValid) return RANGE_MESSAGE
		return motion.isBusy ? GRIPPER_BUSY_REASON : undefined
	})

	async function execute() {
		if (heldBackReason !== undefined || percent === undefined) return
		const target = percent
		const outcome = await motion.run(() => {
			status = { text: `Moving to ${target}%`, isFailure: false }
			return setPercentOpenMutation.mutateAsync([target / PERCENT])
		})

		if (outcome === undefined) return
		status = {
			text: outcome === 'succeeded' ? `Moved to ${target}%` : 'Set percent open failed',
			isFailure: outcome !== 'succeeded',
		}
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="SetPercentOpen"
	api={ResourceTriplets.Gripper}
	queries={[propertiesQuery]}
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
				readonly={fieldHeldBackReason !== undefined}
				aria-disabled={fieldHeldBackReason === undefined ? undefined : true}
				aria-describedby={fieldReasonId}
			/>
		</div>
		<HeldBack
			reason={heldBackReason}
			reasonId={isUnsupported ? unsupportedHintId : undefined}
		>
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
	{#if fieldReasonId === loadingReasonId}
		<span
			id={loadingReasonId}
			class="sr-only"
		>
			{LOADING_REASON}
		</span>
	{/if}
	{#if isUnsupported}
		<p
			id={unsupportedHintId}
			class="text-subtle-1 text-xs"
		>
			{PERCENT_OPEN_UNSUPPORTED_HINT}
		</p>
	{/if}
	<StatusLine
		text={status.text}
		isFailure={status.isFailure}
	/>
</ApiSection>
