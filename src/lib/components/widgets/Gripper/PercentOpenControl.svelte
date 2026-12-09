<!--
@component
Moves the gripper to an opening chosen on a 0 to 100% slider, using `setPercentOpen` with 0.0 for closed and 1.0 for open, and shows the live opening from `getPercentOpen`, read every 500 ms, which also places the thumb. It reads `getProperties` once on mount and renders nothing until the gripper reports percent open support, so a gripper without it, or a viam-server too old to answer, shows only Open, Grab, and Stop.

A drag sends when it ends, and a key step or a value typed in the readout sends at once. `setPercentOpen` blocks until the gripper gets there, so at most one call is in flight: a value chosen meanwhile waits and is sent when the call returns, and a newer one replaces it. It joins the `motion` conflict group for as long as a value is in flight or waiting, so Open, Grab, and GoToInputs are held back then, and while one of those is in flight the slider is held back and a change is dropped, never queued. `Gripper.Stop` drops the waiting value.
-->
<script
	module
	lang="ts"
>
	const POLL_INTERVAL_MS = 500
	const FAILED_TEXT = 'Set percent open failed'
</script>

<script lang="ts">
	import { Slider } from '@viamrobotics/prime-controls'
	import { GripperClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
	} from '@viamrobotics/svelte-sdk'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import { createLatestWinsSender } from '#lib/components/latest-wins-sender.svelte.js'
	import { PERCENT } from '#lib/components/percent.js'
	import ReadoutRow from '#lib/components/ReadoutRow.svelte'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { formatNumeric } from '#lib/format.js'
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
	const isSupported = $derived(support === 'supported')

	const percentOpenQuery = createResourceQuery(client, 'getPercentOpen', () => ({
		enabled: isSupported,
		refetchInterval: POLL_INTERVAL_MS,
	}))

	const setPercentOpenMutation = createResourceMutation(client, 'setPercentOpen')

	const { motion, holdCancel } = untrack(() => useGripperState(partID, resourceName))

	const sender = createLatestWinsSender<number>((percent) =>
		setPercentOpenMutation.mutateAsync([percent / PERCENT])
	)

	$effect(() => holdCancel.subscribe(sender.dropPending))

	const sectionErrors = useSectionErrors(() => ({
		queries: [percentOpenQuery],
		mutations: [setPercentOpenMutation],
	}))

	const sliderId = $props.id()
	const sliderReasonId = `${sliderId}-reason`

	// The thumb while it is dragged, until its release is sent or queued. Undefined, the thumb follows the target or the gripper.
	let draggedTo = $state<number | undefined>()

	const livePercent = $derived(
		percentOpenQuery.data === undefined ? undefined : percentOpenQuery.data * PERCENT
	)

	function clampPercent(percent: number) {
		return Math.min(Math.max(Math.round(percent), 0), PERCENT)
	}

	const sliderValue = $derived(
		clampPercent(draggedTo ?? sender.pending ?? sender.sending ?? livePercent ?? 0)
	)

	// Another widget holds the group. The slider is held back, not disabled, so keyboard focus stays on it.
	const sliderHeldBackReason = $derived(
		motion.isBusy && !sender.isSending && draggedTo === undefined ? GRIPPER_BUSY_REASON : undefined
	)

	const statusText = $derived.by(() => {
		// The mutation reads the newest call, so a failure stays on the line until the next send starts.
		if (sender.sending === undefined) return setPercentOpenMutation.isError ? FAILED_TEXT : ''
		const moving = `Moving to ${sender.sending}%`
		return sender.pending === undefined ? moving : `${moving}, then ${sender.pending}%`
	})

	function setSliderValue(value: number) {
		draggedTo = value
	}

	function send(percent: number) {
		if (sender.isSending) {
			void sender.submit(percent)
			return
		}

		void motion.run(() => sender.submit(percent))
	}

	// Only the change event sends. The input event of a drag moves the thumb alone.
	function release(event: Event) {
		const target = event.target
		const percent =
			target instanceof HTMLInputElement && Number.isFinite(target.valueAsNumber)
				? clampPercent(target.valueAsNumber)
				: draggedTo

		draggedTo = undefined
		if (percent !== undefined) send(percent)
	}
</script>

{#snippet controls()}
	<Section.Body isLoading={sectionErrors.isLoading}>
		<div class="flex w-full min-w-0 flex-col gap-2">
			<!-- The slider's range and readout both bubble their change event here. -->
			<div
				role="presentation"
				onchange={release}
			>
				<Slider
					bind:value={() => sliderValue, setSliderValue}
					label="Percent open"
					suffix="%"
					min={0}
					max={PERCENT}
					step={1}
					aria-disabled={sliderHeldBackReason === undefined ? undefined : true}
					aria-describedby={sliderHeldBackReason === undefined ? undefined : sliderReasonId}
				/>
				{#if sliderHeldBackReason !== undefined}
					<span
						id={sliderReasonId}
						class="sr-only"
					>
						{sliderHeldBackReason}
					</span>
				{/if}
			</div>
			<div class="field-grid">
				<ReadoutRow
					label="Current"
					value={livePercent === undefined ? undefined : formatNumeric(livePercent, 0)}
					suffix="%"
				/>
			</div>
			<StatusLine text={statusText} />
		</div>
	</Section.Body>
{/snippet}

{#if isSupported}
	<ControlSection
		title="Percent open"
		class="flex-col gap-3"
		{sectionErrors}
	>
		{#snippet heading()}
			<Section.Method
				method="SetPercentOpen"
				api={ResourceTriplets.Gripper}
			/>
			<span>/</span>
			<Section.Method
				method="GetPercentOpen"
				api={ResourceTriplets.Gripper}
			/>
		{/snippet}
		{@render controls()}
	</ControlSection>
{/if}
