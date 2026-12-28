<!--
@component
Steps one axis at a time while a jog button is held, using `moveToPosition`, and reads `getPosition` and `getLengths` to label the rows and bound the targets. When `getLengths` fails, the lengths count as unknown: the jog still works with no upper bound, a warning under the axes says so, and the section shows the error with a Retry. Each press adds a step to the axis target, and the gantry moves once the button is released. It joins the motion conflict group with `Gantry.Home` and `Gantry.MoveToPosition`, so while one of them is in flight its buttons are disabled and a press is dropped, never queued. While `Gantry.Home` holds the group, its status line reads the homing progress. `Gantry.Stop` ends a hold in progress, so no further step goes out. Its config props are `axisNames` and `defaultSpeedsMmPerSec`.
-->
<script
	lang="ts"
	module
>
	const AXIS_START_MM = 0
	const STEP_OPTIONS_MM = [1, 5, 10, 50, 100]
	const DEFAULT_STEP_MM = 10
	const DEFAULT_SPEED_MM_PER_SEC = 50
	const MINIMUM_SPEED_MM_PER_SEC = 0
	const READOUT_DECIMALS = 2
	const UNIT = 'mm'
	const STEP_ITEMS = STEP_OPTIONS_MM.map((step) => ({ value: String(step), label: `${step} mm` }))
	const STEPPING_HINT =
		'Each press, and each repeat while a button is held, adds one step to the axis target. The gantry moves to it once you let go.'
</script>

<script lang="ts">
	import type { JogDirection } from '#lib/components/jog-move.js'

	import { mdiRefresh } from '@mdi/js'
	import { NumberField, Select } from '@viamrobotics/prime-controls'
	import { Hint, Icon } from '@viamrobotics/prime-ui'
	import { GantryClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
	} from '@viamrobotics/svelte-sdk'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import JogRow from '#lib/components/JogRow.svelte'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { type JogRange, queuedTarget, useJogQueue } from '#lib/components/useJogQueue.svelte.js'
	import { untrack } from 'svelte'

	import { useGantryState } from './gantry-state.svelte'

	interface Props {
		partID: string
		resourceName: string
		/**
		 * Names for the axes in `GetLengths` order, labeling the jog rows and the status line. From
		 * a multi-axis gantry's `subaxes_list` config key. Used only once `GetLengths` has answered
		 * and the list is as long as its answer. Otherwise the rows read "Axis 0", "Axis 1", and so on.
		 */
		axisNames?: string[]
		/**
		 * One speed per axis in mm/s, seeding the Speed field with the smallest finite entry above 0.
		 * From each single-axis `gantry_mm_per_sec` config key. The seed is 50 when no entry
		 * qualifies. The field follows this prop until the user edits it.
		 */
		defaultSpeedsMmPerSec?: number[]
	}

	const { partID, resourceName, axisNames, defaultSpeedsMmPerSec }: Props = $props()

	const client = createResourceClient(
		GantryClient,
		() => partID,
		() => resourceName
	)

	// The rows jog from one read, so a timer would move them under the person's hands. A move reads again.
	const positionQuery = createResourceQuery(client, 'getPosition', { refetchInterval: false })
	const lengthsQuery = createResourceQuery(client, 'getLengths', { refetchInterval: false })
	const moveMutation = createResourceMutation(client, 'moveToPosition')

	const instanceId = $props.id()
	const speedHintId = `${instanceId}-speed`
	const lengthsHintId = `${instanceId}-lengths`

	const { motion, holdCancel, homing } = untrack(() => useGantryState(partID, resourceName))

	const sectionErrors = useSectionErrors(() => ({
		queries: [positionQuery, lengthsQuery],
		mutations: [moveMutation],
	}))

	// Clicks, holds, and slider drags on an axis add up to one move, sent once the axis goes quiet.
	const queue = useJogQueue<number>({
		send: (targets) => moveAxesTo(targets),
	})

	let stepMm = $state(DEFAULT_STEP_MM)
	let isSpeedEdited = $state(false)
	let editedSpeed = $state<number | undefined>()

	const seedSpeed: number = $derived.by(() => {
		const usable = (defaultSpeedsMmPerSec ?? []).filter(
			(candidate) => Number.isFinite(candidate) && candidate > MINIMUM_SPEED_MM_PER_SEC
		)

		return usable.length === 0 ? DEFAULT_SPEED_MM_PER_SEC : Math.min(...usable)
	})

	const speed: number | undefined = $derived(isSpeedEdited ? editedSpeed : seedSpeed)

	const validSpeed: number | undefined = $derived(
		speed !== undefined && Number.isFinite(speed) && speed > MINIMUM_SPEED_MM_PER_SEC
			? speed
			: undefined
	)

	// A press that cannot be sent is dropped, so the steppers are held back with the reason.
	const jogBlockedReason: string | undefined = $derived.by(() => {
		if (lengthsQuery.isPending) return 'Waiting for the axis lengths before jogging.'
		if (validSpeed === undefined) return 'Enter a speed above 0 mm/s to jog.'
		return undefined
	})

	const usedAxisNames: string[] | undefined = $derived(
		axisNames !== undefined && axisNames.length === lengthsQuery.data?.length
			? axisNames
			: undefined
	)

	const axisEntries = $derived(
		(positionQuery.data ?? [])
			.map((_, axis) => queue.entryFor(axis))
			.filter((entry) => entry !== undefined)
	)

	const jogStatus = $derived.by(() => {
		const sending = axisEntries.find((entry) => entry.status === 'sending')
		if (sending !== undefined) {
			const target = formatMm(queuedTarget(sending))
			return { text: `Moving ${axisLabel(sending.key)} to ${target} ${UNIT}`, isFailure: false }
		}

		const hasFailed = axisEntries.some((entry) => entry.status === 'failed')
		return { text: hasFailed ? 'Move failed' : '', isFailure: hasFailed }
	})

	// While Home holds the group, the line reads Home's status, so a dropped press explains itself.
	const status = $derived(
		homing.busyStatus === '' ? jogStatus : { text: homing.busyStatus, isFailure: false }
	)

	$effect(() => queue.dispose)

	// Stop raises it, from wherever on the page it renders. It drops every target not yet sent.
	$effect(() => holdCancel.subscribe(queue.cancel))

	function selectStep(next: string | undefined) {
		const picked = STEP_OPTIONS_MM.find((step) => String(step) === next)
		if (picked !== undefined) stepMm = picked
	}

	function setSpeed(next: number | undefined) {
		if (next === speed) return
		isSpeedEdited = true
		editedSpeed = next
	}

	function axisLabel(axis: number) {
		return usedAxisNames?.[axis] ?? `Axis ${axis}`
	}

	function formatMm(value: number) {
		return value.toFixed(READOUT_DECIMALS)
	}

	// GetLengths answers 0 for an axis whose length the gantry does not know.
	function isReportedLength(length: number | undefined): length is number {
		return length !== undefined && length > 0
	}

	// An axis with no reported length is not clamped above. Neither is any axis when GetLengths failed.
	function axisMax(axis: number) {
		const length = lengthsQuery.data?.[axis]
		return isReportedLength(length) ? length : undefined
	}

	// Axes not in `targets` keep their read position. A press dropped while the group is busy moved nothing, so it fails.
	async function moveAxesTo(targets: ReadonlyMap<number, number>) {
		const positions = positionQuery.data
		const speedPerAxis = validSpeed
		if (positions === undefined || speedPerAxis === undefined) {
			throw new Error('The position and a speed above 0 are needed to move.')
		}

		const goal = positions.map((position, axis) => targets.get(axis) ?? position)
		const outcome = await motion.run(() =>
			moveMutation.mutateAsync([goal, goal.map(() => speedPerAxis)])
		)

		if (outcome !== undefined) void positionQuery.refetch()
		if (outcome !== 'succeeded') {
			throw new Error('The gantry did not move.')
		}
	}

	function rangeFor(axis: number): JogRange {
		return {
			start: positionQuery.data?.[axis] ?? AXIS_START_MM,
			min: AXIS_START_MM,
			max: axisMax(axis) ?? Number.POSITIVE_INFINITY,
		}
	}

	function canJog() {
		return positionQuery.data !== undefined && jogBlockedReason === undefined
	}

	function pressAxis(axis: number, direction: JogDirection) {
		if (!canJog()) return
		queue.beginHold(axis, direction === 'decrease' ? -stepMm : stepMm, rangeFor(axis))
	}

	function seekAxis(axis: number, target: number) {
		if (!canJog()) return
		queue.seek(axis, target, rangeFor(axis))
	}

	function jogMoveFor(axis: number) {
		const entry = queue.entryFor(axis)
		return entry && { target: queuedTarget(entry), status: entry.status }
	}

	function retryLengths() {
		void lengthsQuery.refetch()
	}
</script>

<!-- The container sits outside the section padding, so a 672 px pane reaches `@2xl`. -->
<div class="@container flex min-w-0 grow flex-col">
	<ControlSection
		title="Quick move"
		class="grow flex-col gap-2"
		{sectionErrors}
	>
		<Section.Body isLoading={sectionErrors.isLoading}>
			<div class="flex w-full min-w-0 flex-col gap-2">
				<div class="grid min-w-0 grid-cols-1 gap-x-4 gap-y-2 @2xl:grid-cols-2">
					<div
						aria-label="Axes"
						aria-describedby={lengthsQuery.isError ? lengthsHintId : undefined}
						class="field-grid min-w-0 gap-y-1"
						role="group"
					>
						{#each positionQuery.data ?? [] as position, axis (axis)}
							<JogRow
								label={axisLabel(axis)}
								formatValue={formatMm}
								unit={UNIT}
								step={stepMm}
								min={AXIS_START_MM}
								max={axisMax(axis)}
								value={position}
								isBusy={motion.isBusy || jogBlockedReason !== undefined}
								blockedReason={jogBlockedReason}
								move={jogMoveFor(axis)}
								onpress={(direction) => {
									pressAxis(axis, direction)
								}}
								onrelease={queue.endHold}
								onseek={(target) => {
									seekAxis(axis, target)
								}}
								onseekend={() => {
									queue.endSeek(axis)
								}}
							/>
						{/each}
					</div>
					<div class="field-grid min-w-0 gap-y-1">
						<Select
							bind:value={() => String(stepMm), selectStep}
							label="Step"
							items={STEP_ITEMS}
							hint={STEPPING_HINT}
						/>
						<NumberField
							bind:value={() => speed, setSpeed}
							label="Speed"
							suffix="mm/s"
							min={MINIMUM_SPEED_MM_PER_SEC}
							state={validSpeed === undefined ? 'error' : undefined}
							clearable
							aria-describedby={validSpeed === undefined ? speedHintId : undefined}
						/>
						{#if validSpeed === undefined}
							<Hint
								id={speedHintId}
								state="error"
							>
								Enter a speed above 0 mm/s.
							</Hint>
						{/if}
					</div>
				</div>
				{#if lengthsQuery.isError}
					<Hint
						id={lengthsHintId}
						state="warn"
					>
						Axis lengths failed to load, so jogs have no upper limit.
					</Hint>
				{/if}
				<div class="flex min-w-0 items-center gap-2">
					<div class="min-w-0 flex-1">
						<StatusLine
							text={status.text}
							isFailure={status.isFailure}
						/>
					</div>
					{#if lengthsQuery.isError}
						<button
							class="button button-dark button-compact"
							type="button"
							onclick={retryLengths}
						>
							Retry
						</button>
					{/if}
					<button
						aria-label="Refresh position"
						class="icon-button size-6"
						type="button"
						onclick={() => {
							void positionQuery.refetch()
						}}
					>
						<Icon
							icon={mdiRefresh}
							size="sm"
						/>
					</button>
				</div>
			</div>
		</Section.Body>
	</ControlSection>
</div>
