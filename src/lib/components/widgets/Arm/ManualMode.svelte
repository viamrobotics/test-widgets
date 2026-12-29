<script
	lang="ts"
	module
>
	const MIN_SECONDS = 0
	const MAX_SECONDS = 3600
	const RANGE_HINT = `Enter ${MIN_SECONDS} to ${MAX_SECONDS} seconds.`
</script>

<script lang="ts">
	import { NumberField } from '@viamrobotics/prime-controls'
	import { Hint } from '@viamrobotics/prime-ui'
	import FieldMessage from '#lib/components/FieldMessage.svelte'
	import HeldBack from '#lib/components/HeldBack.svelte'

	import { MANUAL_MODE_BUSY_REASON } from './arm-widget-reasons'
	import { EMPTY_FIELD_SECONDS } from './manual-mode-seconds'
	import { useCountdown } from './useCountdown.svelte'
	import { useRangeField } from './useRangeField.svelte'

	interface Props {
		isManualMode: boolean
		isPending: boolean
		setManualMode: (manualMode: boolean, enabledFor: number) => void
	}

	const { isManualMode, isPending, setManualMode }: Props = $props()

	const instanceId = $props.id()
	const noTimeLimitHintId = `${instanceId}-no-time-limit`

	const countdown = useCountdown(() => {
		setManualMode(true, enabledFor ?? EMPTY_FIELD_SECONDS)
	})

	const enabledForField = useRangeField({
		min: MIN_SECONDS,
		max: MAX_SECONDS,
		read: () => enabledFor,
		write: (seconds) => {
			enabledFor = seconds
		},
		clear: () => {
			enabledFor = undefined
		},
	})

	const enableAfterField = useRangeField({
		min: MIN_SECONDS,
		max: MAX_SECONDS,
		read: () => enableAfter,
		write: (seconds) => {
			enableAfter = seconds
		},
		clear: () => {
			enableAfter = undefined
		},
	})

	let enabledFor = $state<number | undefined>(90)
	let enableAfter = $state<number | undefined>(5)
	let lastAction = $state<'enter' | 'exit' | undefined>()

	const isEntering = $derived(countdown.isCounting || (isPending && lastAction === 'enter'))
	const isExiting = $derived(isPending && lastAction === 'exit')
	const pendingAnnouncement = $derived.by(() => {
		if (isEntering) return 'Entering manual mode'
		if (isExiting) return 'Exiting manual mode'
		return ''
	})

	const statusText = $derived(isManualMode ? 'Manual mode' : 'Disabled')

	const enterReason = $derived.by(() => {
		if (isPending) return MANUAL_MODE_BUSY_REASON
		if (countdown.isCounting) return 'Manual mode is about to start. Press Exit to cancel.'
		if (isManualMode) return 'Manual mode is already on. Press Exit to leave it.'
		return undefined
	})

	const exitReason = $derived(isPending ? MANUAL_MODE_BUSY_REASON : undefined)

	// The note about 0 s stays in the description beside a message.
	function enabledForDescribedBy(messageId: string | undefined) {
		return messageId === undefined ? noTimeLimitHintId : `${noTimeLimitHintId} ${messageId}`
	}

	function enter() {
		if (enterReason !== undefined) return
		lastAction = 'enter'
		countdown.start(enableAfter ?? EMPTY_FIELD_SECONDS)
	}

	function exit() {
		if (exitReason !== undefined) return
		if (countdown.isCounting) {
			countdown.cancel()
			return
		}

		if (isManualMode) {
			lastAction = 'exit'
			setManualMode(false, 0)
		}
	}
</script>

<!-- Two rows in a narrow pane. From a 584 px container it is one row: Enter, Exit, the timing sentence, then the status. -->
<div class="@container flex min-w-0 grow flex-col gap-1.5">
	<div class="flex flex-wrap items-center gap-x-2 gap-y-3 @[584px]:flex-nowrap">
		<div class="order-1 flex items-center gap-2">
			<HeldBack reason={enterReason}>
				{#snippet children(heldBack)}
					<button
						class="button button-dark button-compact"
						type="button"
						{...heldBack}
						onclick={enter}
					>
						{#if isEntering}
							<span
								class="progress-dots"
								aria-hidden="true"
							></span>
						{/if}
						{#if countdown.isCounting}
							<span>Enabling in {countdown.secondsRemaining}s</span>
						{:else}
							Enter
						{/if}
					</button>
				{/snippet}
			</HeldBack>
			<HeldBack reason={exitReason}>
				{#snippet children(heldBack)}
					<button
						class="button button-dark button-compact"
						type="button"
						{...heldBack}
						onclick={exit}
					>
						{#if isExiting}
							<span
								class="progress-dots"
								aria-hidden="true"
							></span>
						{/if}
						Exit
					</button>
				{/snippet}
			</HeldBack>
		</div>
		<span
			class="sr-only"
			role="status"
		>
			{pendingAnnouncement}
		</span>
		<span
			class={[
				'badge order-2 ml-auto whitespace-nowrap @[584px]:order-3',
				isManualMode && 'badge-success',
			]}
		>
			{statusText}
		</span>
		<div
			aria-label="Manual mode timing"
			class="order-3 flex w-full min-w-0 flex-wrap items-center gap-1.5 text-xs @[584px]:order-2 @[584px]:w-auto @[584px]:flex-nowrap"
			role="group"
		>
			<span>Enable for</span>
			<FieldMessage
				class="min-w-16 flex-1 @[584px]:w-20 @[584px]:flex-none"
				message={enabledForField.isOutOfRange ? RANGE_HINT : undefined}
				state={enabledForField.state}
			>
				{#snippet children(message)}
					<NumberField
						aria-label="Enable for, seconds"
						class="w-full"
						suffix="s"
						min={enabledForField.min}
						max={enabledForField.max}
						state={enabledForField.state}
						aria-describedby={enabledForDescribedBy(message['aria-describedby'])}
						{...enabledForField.attributes}
						bind:value={enabledForField.getValue, enabledForField.setValue}
					/>
				{/snippet}
			</FieldMessage>
			<span>after</span>
			<FieldMessage
				class="min-w-16 flex-1 @[584px]:w-20 @[584px]:flex-none"
				message={enableAfterField.isOutOfRange ? RANGE_HINT : undefined}
				state={enableAfterField.state}
			>
				{#snippet children(message)}
					<NumberField
						aria-label="Enable after, seconds"
						class="w-full"
						suffix="s"
						min={enableAfterField.min}
						max={enableAfterField.max}
						state={enableAfterField.state}
						{...message}
						{...enableAfterField.attributes}
						bind:value={enableAfterField.getValue, enableAfterField.setValue}
					/>
				{/snippet}
			</FieldMessage>
		</div>
	</div>
	<Hint id={noTimeLimitHintId}>Enable for 0 s means no time limit.</Hint>
</div>
