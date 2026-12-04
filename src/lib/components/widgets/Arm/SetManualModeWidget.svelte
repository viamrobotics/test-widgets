<script lang="ts">
	import { mdiPlayCircleOutline } from '@mdi/js'
	import { Checkbox, NumberField } from '@viamrobotics/prime-controls'
	import { Hint, Icon } from '@viamrobotics/prime-ui'
	import { ArmClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
	} from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	import { useArmState } from './arm-state.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	// An emptied field reads as 0, which is no time limit.
	const EMPTY_FIELD_SECONDS = 0
	const DEFAULT_ENABLED_FOR_SECONDS = 90
	const MIN_ENABLED_FOR_SECONDS = 0
	const UNSUPPORTED_HINT = 'This arm does not support manual mode.'
	const ENABLED_FOR_HINT = `Enter a duration of ${MIN_ENABLED_FOR_SECONDS} seconds or more.`
	const LOADING_REASON = 'Wait for the arm properties to load.'
	const BUSY_REASON = 'Wait for the manual mode change in flight to finish.'

	let isManualMode = $state(true)
	let enabledForSeconds = $state<number | undefined>(DEFAULT_ENABLED_FOR_SECONDS)

	const client = createResourceClient(
		ArmClient,
		() => partID,
		() => resourceName
	)

	// The properties do not change while the arm runs, so they are read once.
	const propertiesQuery = createResourceQuery(client, 'getProperties', { refetchInterval: false })
	const setManualModeMutation = createResourceMutation(client, 'setManualMode')
	const { manualMode: manualModeGuard } = untrack(() => useArmState(partID, resourceName))

	const supportsManualMode = $derived(propertiesQuery.data?.supportManualMode === true)

	const isEnabledForValid = $derived(
		enabledForSeconds === undefined || enabledForSeconds >= MIN_ENABLED_FOR_SECONDS
	)

	let statusText = $state('')

	const sendManualMode = async () => {
		if (blockedReason !== undefined) return
		const outcome = await manualModeGuard.run(() => {
			statusText = ''
			return setManualModeMutation.mutateAsync([
				isManualMode,
				enabledForSeconds ?? EMPTY_FIELD_SECONDS,
			])
		})
		if (outcome === 'failed') statusText = 'Set manual mode failed'
	}

	const execute = () => {
		void sendManualMode()
	}

	const enabledForId = $props.id()
	const enabledForHintId = `${enabledForId}-hint`
	const unsupportedHintId = `${enabledForId}-unsupported`
	const loadingReasonId = `${enabledForId}-loading`

	const isUnsupported = $derived(propertiesQuery.data !== undefined && !supportsManualMode)

	const blockedReason = $derived.by(() => {
		if (isUnsupported) return UNSUPPORTED_HINT
		if (!supportsManualMode) return LOADING_REASON
		if (!isEnabledForValid) return ENABLED_FOR_HINT
		if (manualModeGuard.isBusy) return BUSY_REASON
		return undefined
	})
	// The field is held back only while the arm cannot take a manual mode change at all.
	const fieldHeldBackReason = $derived.by(() => {
		if (isUnsupported) return UNSUPPORTED_HINT
		if (!supportsManualMode) return LOADING_REASON
		return undefined
	})
	const fieldAriaDisabled = $derived(fieldHeldBackReason === undefined ? undefined : true)
	const fieldReasonId = $derived.by(() => {
		if (isUnsupported) return unsupportedHintId
		if (fieldHeldBackReason !== undefined) return loadingReasonId
		return undefined
	})
	// The two visible hints already say their reason, so HeldBack draws no hidden copy for them.
	const shownReasonId = $derived.by(() => {
		if (blockedReason === UNSUPPORTED_HINT) return unsupportedHintId
		if (blockedReason === ENABLED_FOR_HINT) return enabledForHintId
		return undefined
	})
</script>

{#snippet content()}
	<Checkbox
		label="Manual mode"
		aria-disabled={fieldAriaDisabled}
		aria-describedby={fieldReasonId}
		bind:checked={isManualMode}
	/>
	{#if fieldReasonId === loadingReasonId}
		<span
			id={loadingReasonId}
			class="sr-only">{LOADING_REASON}</span
		>
	{/if}
	<div class="flex min-w-0 items-center gap-2">
		<span
			id={enabledForId}
			class="control-label">Enabled for</span
		>
		<NumberField
			aria-labelledby={enabledForId}
			suffix="s"
			min={MIN_ENABLED_FOR_SECONDS}
			state={isEnabledForValid ? undefined : 'error'}
			readonly={fieldHeldBackReason !== undefined}
			clearable
			class="min-w-16 flex-1"
			aria-disabled={fieldAriaDisabled}
			aria-describedby={fieldReasonId ?? (isEnabledForValid ? undefined : enabledForHintId)}
			bind:value={enabledForSeconds}
		/>
	</div>
	{#if !isEnabledForValid}
		<Hint
			id={enabledForHintId}
			state="error"
		>
			{ENABLED_FOR_HINT}
		</Hint>
	{/if}
{/snippet}

<ApiSection
	method="SetManualMode"
	api={ResourceTriplets.Arm}
	queries={[propertiesQuery]}
	mutations={[setManualModeMutation]}
	class="grow flex-col gap-2"
>
	<div
		role="group"
		aria-label="Manual mode"
		aria-describedby={isUnsupported ? unsupportedHintId : undefined}
		class="flex flex-col gap-2"
	>
		{@render content()}
	</div>
	{#if isUnsupported}
		<p
			id={unsupportedHintId}
			class="text-subtle-1 text-xs"
		>
			{UNSUPPORTED_HINT}
		</p>
	{/if}
	<div class="flex justify-end">
		<HeldBack
			reason={blockedReason}
			reasonId={shownReasonId}
		>
			{#snippet children(heldBack)}
				<button
					type="button"
					class="button button-dark button-compact"
					{...heldBack}
					onclick={execute}
				>
					<Icon icon={mdiPlayCircleOutline} />
					Set manual mode
				</button>
			{/snippet}
		</HeldBack>
	</div>
	<StatusLine text={statusText} />
</ApiSection>
