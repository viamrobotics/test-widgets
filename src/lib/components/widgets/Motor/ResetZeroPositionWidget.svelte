<!--
@component
Resets the motor's zero position to an offset from where it is now, using `resetZeroPosition`. It needs a motor that reports its position, and says so when the motor does not. It joins the `motion` conflict group, so a re-zero mid-move is held back.
-->
<script
	module
	lang="ts"
>
	const UNSUPPORTED_MESSAGE = 'This motor does not report its position.'
	const LOADING_MESSAGE = "The motor's properties have not loaded."
	const EMPTY_OFFSET_MESSAGE = 'Enter an offset in revolutions.'
</script>

<script lang="ts">
	import { mdiPlayCircleOutline } from '@mdi/js'
	import { NumberField } from '@viamrobotics/prime-controls'
	import { FieldStates, Icon } from '@viamrobotics/prime-ui'
	import { MotorClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
	} from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import FieldMessage from '#lib/components/FieldMessage.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'

	import { MOTION_BUSY_REASON } from './motion-busy-reason'
	import { useMotorState } from './motor-state'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const instanceId = $props.id()
	const unsupportedId = `${instanceId}-unsupported`
	const loadingReasonId = `${instanceId}-loading`

	const client = createResourceClient(
		MotorClient,
		() => partID,
		() => resourceName
	)

	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })
	const resetMutation = createResourceMutation(client, 'resetZeroPosition')
	// A change of part or resource swaps the guard with it.
	const motionOf = useMotorState(
		() => partID,
		() => resourceName
	)

	let offset = $state<number | undefined>(0)

	const motion = $derived(motionOf().motion)

	const isSupported = $derived(propertiesQuery.data?.positionReporting === true)
	const isUnsupported = $derived(propertiesQuery.data?.positionReporting === false)
	// Typing is not clamped, so an emptied field holds back Set as zero.
	const validOffset: number | undefined = $derived(
		offset !== undefined && Number.isFinite(offset) ? offset : undefined
	)

	const heldBackReason = $derived.by(() => {
		if (motion.isBusy) return MOTION_BUSY_REASON
		if (propertiesQuery.data === undefined) return LOADING_MESSAGE
		if (isUnsupported) return UNSUPPORTED_MESSAGE
		if (validOffset === undefined) return EMPTY_OFFSET_MESSAGE
		return undefined
	})

	// A reason that is already visible on the page is pointed at, not drawn again.
	const heldBackReasonId = $derived(!motion.isBusy && isUnsupported ? unsupportedId : undefined)

	// The field is held back while the motor's position support is unknown or missing.
	const fieldHeldBackReason = $derived.by(() => {
		if (isUnsupported) return UNSUPPORTED_MESSAGE
		if (!isSupported) return LOADING_MESSAGE
		return undefined
	})

	const isLoadingSupport = $derived(!isUnsupported && !isSupported)
	const fieldDescribedBy = $derived.by(() => {
		if (isUnsupported) return unsupportedId
		if (isLoadingSupport) return loadingReasonId
		return undefined
	})

	function resetZero() {
		if (heldBackReason !== undefined || !isSupported || validOffset === undefined) return
		const offsetToSend = validOffset
		void motion.run(() => resetMutation.mutateAsync([offsetToSend]))
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="ResetZeroPosition"
	api={ResourceTriplets.Motor}
	queries={[propertiesQuery]}
	mutations={[resetMutation]}
>
	<div class="flex flex-wrap items-end gap-2">
		<FieldMessage
			class="min-w-40 flex-1"
			message={validOffset === undefined ? EMPTY_OFFSET_MESSAGE : undefined}
			state={validOffset === undefined ? FieldStates.Error : undefined}
		>
			{#snippet children(field)}
				<NumberField
					bind:value={offset}
					label="Offset"
					hint="The offset, in revolutions, from the current position to set as the new zero."
					suffix="rev"
					step={0.1}
					readonly={fieldHeldBackReason !== undefined}
					state={validOffset === undefined ? FieldStates.Error : undefined}
					clearable
					aria-disabled={fieldHeldBackReason === undefined ? undefined : true}
					aria-describedby={fieldDescribedBy ?? field['aria-describedby']}
				/>
			{/snippet}
		</FieldMessage>
		{#if isLoadingSupport}
			<span
				id={loadingReasonId}
				class="sr-only"
			>
				{LOADING_MESSAGE}
			</span>
		{/if}
		<div class="ml-auto">
			<HeldBack
				reason={heldBackReason}
				reasonId={heldBackReasonId}
			>
				{#snippet children(heldBack)}
					<button
						class="button button-dark button-compact"
						type="button"
						{...heldBack}
						onclick={resetZero}
					>
						<Icon icon={mdiPlayCircleOutline} />
						Set as zero
					</button>
				{/snippet}
			</HeldBack>
		</div>
	</div>
	{#if isUnsupported}
		<span
			id={unsupportedId}
			class="text-subtle-1 text-xs"
		>
			{UNSUPPORTED_MESSAGE}
		</span>
	{/if}
</ApiSection>
