<!--
@component
Sets the board's power mode with `SetPowerMode`, from a Mode select and an optional Duration in
seconds. Offline deep shows a warning, because the board can go unreachable. It shares one conflict
group with `PowerMode`, so while one call is in flight the other is held back and a press is
dropped, never queued. It takes no config props. A negative or non-numeric Duration holds Execute
back with a hint. The board must support power modes.
-->
<script lang="ts">
	import { mdiAlert, mdiPlayCircleOutline } from '@mdi/js'
	import { NumberField, Select } from '@viamrobotics/prime-controls'
	import { Icon } from '@viamrobotics/prime-ui'
	import { BoardClient, Duration, PowerMode } from '@viamrobotics/sdk'
	import { createResourceClient, createResourceMutation } from '@viamrobotics/svelte-sdk'
	import ApiSection from '#lib/components/ApiSection.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import { ResourceTriplets } from '#lib/resource-triplet.js'
	import { untrack } from 'svelte'

	import {
		BUSY_REASON,
		DURATION_HINT,
		NORMAL_ITEM,
		OFFLINE_DEEP_ITEM,
		OFFLINE_DEEP_WARNING,
	} from './board-power-mode'
	import { useBoardState } from './board-state'
	import { MODE_ITEMS, NANOS_PER_SECOND, powerModeByItem } from './set-power-mode'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()

	const powerModeId = $props.id()
	const durationHintId = `${powerModeId}-duration`

	const client = createResourceClient(
		BoardClient,
		() => partID,
		() => resourceName
	)

	const setPowerModeMutation = createResourceMutation(client, 'setPowerMode')
	const { powerMode: powerModeGuard } = untrack(() => useBoardState(partID, resourceName))

	let mode = $state(NORMAL_ITEM)
	let durationSeconds = $state<number | undefined>()

	const isOfflineDeep = $derived(mode === OFFLINE_DEEP_ITEM)
	// An empty duration sends none, and typing is not clamped, so a bad one holds back Execute.
	const isDurationValid = $derived(
		durationSeconds === undefined || (Number.isFinite(durationSeconds) && durationSeconds >= 0)
	)

	const blockedReason = $derived(isDurationValid ? undefined : DURATION_HINT)
	const executeBlockedReason = $derived(
		blockedReason ?? (powerModeGuard.isBusy ? BUSY_REASON : undefined)
	)

	function buildArguments(): Parameters<BoardClient['setPowerMode']> {
		const powerMode = powerModeByItem.get(mode) ?? PowerMode.UNSPECIFIED
		if (durationSeconds === undefined) return [powerMode]
		const totalNanos = Math.round(durationSeconds * NANOS_PER_SECOND)
		const wholeSeconds = Math.floor(totalNanos / NANOS_PER_SECOND)
		const nanos = totalNanos - wholeSeconds * NANOS_PER_SECOND
		return [powerMode, new Duration({ seconds: BigInt(wholeSeconds), nanos })]
	}

	function setMode(next: string | undefined) {
		if (next !== undefined) mode = next
	}

	function execute() {
		if (executeBlockedReason !== undefined) return
		const powerModeArguments = buildArguments()
		void powerModeGuard.run(() => setPowerModeMutation.mutateAsync(powerModeArguments))
	}
</script>

<ApiSection
	class="grow flex-col gap-2"
	method="SetPowerMode"
	api={ResourceTriplets.Board}
	mutations={[setPowerModeMutation]}
>
	<div class="field-grid gap-y-2">
		<Select
			bind:value={() => mode, setMode}
			label="Power mode"
			items={MODE_ITEMS}
		/>
		{#if isOfflineDeep}
			<p class="text-warning-dark flex items-start gap-1 text-xs">
				<Icon
					icon={mdiAlert}
					size="sm"
				/>
				{OFFLINE_DEEP_WARNING}
			</p>
		{/if}
		<NumberField
			bind:value={durationSeconds}
			label="Duration"
			suffix="s"
			min={0}
			state={isDurationValid ? undefined : 'error'}
			clearable
			aria-describedby={blockedReason === undefined ? undefined : durationHintId}
		/>
	</div>
	<div class="flex justify-end">
		<HeldBack
			reason={executeBlockedReason}
			reasonId={blockedReason === undefined ? undefined : durationHintId}
		>
			{#snippet children(heldBack)}
				<button
					class="button button-dark button-compact"
					type="button"
					{...heldBack}
					onclick={execute}
				>
					<Icon icon={mdiPlayCircleOutline} />
					Execute
				</button>
			{/snippet}
		</HeldBack>
	</div>
	{#if blockedReason !== undefined}
		<span
			id={durationHintId}
			class="text-subtle-1 text-xs"
		>
			{blockedReason}
		</span>
	{/if}
</ApiSection>
