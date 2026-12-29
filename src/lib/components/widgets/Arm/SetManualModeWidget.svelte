<!--
@component
Sets manual mode with `setManualMode`, from a checkbox for the mode and a field for how many seconds it stays enabled. It reads `getProperties` once, and the fields are held back for an arm that does not report manual mode. It is in the manual mode group, shared with `Arm.ManualMode`, so while one change is in flight the other is disabled and a press is dropped, never queued. The group is separate from the motion group, so it does not block a move.
-->
<script
	lang="ts"
	module
>
	const DEFAULT_ENABLED_FOR_SECONDS = 90
	const MIN_ENABLED_FOR_SECONDS = 0
	const ENABLED_FOR_HINT = `Enter a duration of ${MIN_ENABLED_FOR_SECONDS} seconds or more.`
	const LOADING_REASON = 'Wait for the arm properties to load.'
</script>

<script lang="ts">
	import { mdiPlayCircleOutline } from '@mdi/js'
	import { Checkbox, NumberField } from '@viamrobotics/prime-controls'
	import { Icon } from '@viamrobotics/prime-ui'
	import { ArmClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
	} from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import FieldMessage from '#lib/components/FieldMessage.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	import { useArmState } from './arm-state'
	import { MANUAL_MODE_BUSY_REASON, MANUAL_MODE_UNSUPPORTED_HINT } from './arm-widget-reasons'
	import { EMPTY_FIELD_SECONDS } from './manual-mode-seconds'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const enabledForId = $props.id()
	const unsupportedHintId = `${enabledForId}-unsupported`
	const loadingReasonId = `${enabledForId}-loading`

	const { manualMode: manualModeGuard } = untrack(() => useArmState(partID, resourceName))

	const client = createResourceClient(
		ArmClient,
		() => partID,
		() => resourceName
	)

	// The properties do not change while the arm runs, so they are read once.
	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })
	const setManualModeMutation = createResourceMutation(client, 'setManualMode')

	let isManualMode = $state(true)
	let enabledForSeconds = $state<number | undefined>(DEFAULT_ENABLED_FOR_SECONDS)
	let hasFailed = $state(false)
	const statusText = $derived(hasFailed ? 'Set manual mode failed' : '')

	const supportsManualMode = $derived(propertiesQuery.data?.supportManualMode === true)

	const isEnabledForValid = $derived(
		enabledForSeconds === undefined || enabledForSeconds >= MIN_ENABLED_FOR_SECONDS
	)

	const isUnsupported = $derived(propertiesQuery.data !== undefined && !supportsManualMode)

	const blockedReason = $derived.by(() => {
		if (isUnsupported) return MANUAL_MODE_UNSUPPORTED_HINT
		if (!supportsManualMode) return LOADING_REASON
		if (!isEnabledForValid) return ENABLED_FOR_HINT
		if (manualModeGuard.isBusy) return MANUAL_MODE_BUSY_REASON
		return undefined
	})

	// The field is held back only while the arm cannot take a manual mode change at all.
	const fieldHeldBackReason = $derived.by(() => {
		if (isUnsupported) return MANUAL_MODE_UNSUPPORTED_HINT
		if (!supportsManualMode) return LOADING_REASON
		return undefined
	})

	const fieldAriaDisabled = $derived(fieldHeldBackReason === undefined ? undefined : true)
	const fieldReasonId = $derived.by(() => {
		if (isUnsupported) return unsupportedHintId
		if (fieldHeldBackReason !== undefined) return loadingReasonId
		return undefined
	})

	// The visible hint already says its reason, so HeldBack draws no hidden copy for it.
	const shownReasonId = $derived(
		blockedReason === MANUAL_MODE_UNSUPPORTED_HINT ? unsupportedHintId : undefined
	)

	async function sendManualMode() {
		if (blockedReason !== undefined) return
		const outcome = await manualModeGuard.run(() => {
			hasFailed = false
			return setManualModeMutation.mutateAsync([
				isManualMode,
				enabledForSeconds ?? EMPTY_FIELD_SECONDS,
			])
		})

		if (outcome === 'failed') hasFailed = true
	}

	function execute() {
		void sendManualMode()
	}
</script>

{#snippet content()}
	<Checkbox
		bind:checked={isManualMode}
		label="Manual mode"
		aria-disabled={fieldAriaDisabled}
		aria-describedby={fieldReasonId}
	/>
	{#if fieldReasonId === loadingReasonId}
		<span
			id={loadingReasonId}
			class="sr-only"
		>
			{LOADING_REASON}
		</span>
	{/if}
	<div class="flex min-w-0 items-center gap-2">
		<span
			id={enabledForId}
			class="control-label"
		>
			Enabled for
		</span>
		<FieldMessage
			class="min-w-16 flex-1"
			message={isEnabledForValid ? undefined : ENABLED_FOR_HINT}
			state={isEnabledForValid ? undefined : 'error'}
		>
			{#snippet children(message)}
				<NumberField
					bind:value={enabledForSeconds}
					aria-labelledby={enabledForId}
					class="w-full"
					suffix="s"
					min={MIN_ENABLED_FOR_SECONDS}
					state={isEnabledForValid ? undefined : 'error'}
					readonly={fieldHeldBackReason !== undefined}
					clearable
					aria-disabled={fieldAriaDisabled}
					aria-describedby={fieldReasonId ?? message['aria-describedby']}
				/>
			{/snippet}
		</FieldMessage>
	</div>
{/snippet}

<ApiSection
	class="grow flex-col gap-2"
	method="SetManualMode"
	api={ResourceTriplets.Arm}
	queries={[propertiesQuery]}
	mutations={[setManualModeMutation]}
>
	<div
		aria-label="Manual mode"
		class="flex flex-col gap-2"
		role="group"
		aria-describedby={isUnsupported ? unsupportedHintId : undefined}
	>
		{@render content()}
	</div>
	{#if isUnsupported}
		<p
			id={unsupportedHintId}
			class="text-subtle-1 text-xs"
		>
			{MANUAL_MODE_UNSUPPORTED_HINT}
		</p>
	{/if}
	<div class="flex items-center gap-2">
		<div class="min-w-0 flex-1">
			<StatusLine
				text={statusText}
				isFailure={hasFailed}
			/>
		</div>
		<HeldBack
			reason={blockedReason}
			reasonId={shownReasonId}
		>
			{#snippet children(heldBack)}
				<button
					class="button button-dark button-compact"
					type="button"
					{...heldBack}
					onclick={execute}
				>
					<Icon icon={mdiPlayCircleOutline} />
					Set manual mode
				</button>
			{/snippet}
		</HeldBack>
	</div>
</ApiSection>
