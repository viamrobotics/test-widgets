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
		 * Names for the axes in `GetLengths` order, labelling the jog rows and the status line. From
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

	const client = createResourceClient(
		GantryClient,
		() => partID,
		() => resourceName
	)

	// The rows jog from one read, so a timer would move them under the person's hands. A move reads again.
	const positionQuery = createResourceQuery(client, 'getPosition', { refetchInterval: false })
	const lengthsQuery = createResourceQuery(client, 'getLengths', { refetchInterval: false })
	const moveMutation = createResourceMutation(client, 'moveToPosition')

	const sectionErrors = useSectionErrors(() => ({
		queries: [positionQuery, lengthsQuery],
		mutations: [moveMutation],
	}))

	const { motion, holdCancel, homing } = untrack(() => useGantryState(partID, resourceName))

	let stepMm = $state(DEFAULT_STEP_MM)
	let isSpeedEdited = $state(false)
	let editedSpeed = $state<number | undefined>()

	const getStep = () => String(stepMm)
	const selectStep = (next: string | undefined) => {
		const picked = STEP_OPTIONS_MM.find((step) => String(step) === next)
		if (picked !== undefined) stepMm = picked
	}

	const seedSpeed: number = $derived.by(() => {
		const usable = (defaultSpeedsMmPerSec ?? []).filter(
			(candidate) => Number.isFinite(candidate) && candidate > MINIMUM_SPEED_MM_PER_SEC
		)
		return usable.length === 0 ? DEFAULT_SPEED_MM_PER_SEC : Math.min(...usable)
	})
	const speed: number | undefined = $derived(isSpeedEdited ? editedSpeed : seedSpeed)
	const getSpeed = () => speed
	const setSpeed = (next: number | undefined) => {
		if (next === speed) return
		isSpeedEdited = true
		editedSpeed = next
	}

	const validSpeed: number | undefined = $derived(
		speed !== undefined && Number.isFinite(speed) && speed > MINIMUM_SPEED_MM_PER_SEC
			? speed
			: undefined
	)

	const instanceId = $props.id()
	const speedHintId = `${instanceId}-speed`

	// A press that cannot be sent is dropped, so the steppers are held back with the reason.
	const jogBlockedReason: string | undefined = $derived.by(() => {
		if (lengthsQuery.isError) return 'Axis lengths failed to load. Retry to jog.'
		if (lengthsQuery.data === undefined) return 'Waiting for the axis lengths before jogging.'
		if (validSpeed === undefined) return 'Enter a speed above 0 mm/s to jog.'
		return undefined
	})

	const usedAxisNames: string[] | undefined = $derived(
		axisNames !== undefined && axisNames.length === lengthsQuery.data?.length
			? axisNames
			: undefined
	)
	const axisLabel = (axis: number) => usedAxisNames?.[axis] ?? `Axis ${axis}`
	const formatMm = (value: number) => value.toFixed(READOUT_DECIMALS)

	// GetLengths answers 0 for an axis whose length the gantry does not know.
	const isReportedLength = (length: number | undefined): length is number =>
		length !== undefined && length > 0

	// An axis with no reported length is not clamped above.
	const axisMax = (axis: number) => {
		const length = lengthsQuery.data?.[axis]
		return isReportedLength(length) ? length : undefined
	}

	// Axes not in `targets` keep their read position. A press dropped while the group is busy moved nothing, so it fails.
	const moveAxesTo = async (targets: ReadonlyMap<number, number>) => {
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

	// Clicks, holds, and slider drags on an axis add up to one move, sent once the axis goes quiet.
	const queue = useJogQueue<number>({
		send: (targets) => moveAxesTo(targets),
	})

	$effect(() => queue.dispose)

	const axisEntries = $derived(
		(positionQuery.data ?? [])
			.map((_, axis) => queue.entryFor(axis))
			.filter((entry) => entry !== undefined)
	)

	const jogStatusText = $derived.by(() => {
		const sending = axisEntries.find((entry) => entry.status === 'sending')
		if (sending !== undefined) {
			return `Moving ${axisLabel(sending.key)} to ${formatMm(queuedTarget(sending))} ${UNIT}`
		}
		return axisEntries.some((entry) => entry.status === 'failed') ? 'Move failed' : ''
	})

	// While Home holds the group, the line reads Home's status, so a dropped press explains itself.
	const statusText = $derived(homing.busyStatus === '' ? jogStatusText : homing.busyStatus)

	const rangeFor = (axis: number): JogRange => ({
		start: positionQuery.data?.[axis] ?? AXIS_START_MM,
		min: AXIS_START_MM,
		max: axisMax(axis) ?? Number.POSITIVE_INFINITY,
	})

	const canJog = () => positionQuery.data !== undefined && jogBlockedReason === undefined

	const pressAxis = (axis: number, direction: JogDirection) => {
		if (!canJog()) return
		queue.beginHold(axis, direction === 'decrease' ? -stepMm : stepMm, rangeFor(axis))
	}

	const seekAxis = (axis: number, target: number) => {
		if (!canJog()) return
		queue.seek(axis, target, rangeFor(axis))
	}

	const jogMoveFor = (axis: number) => {
		const entry = queue.entryFor(axis)
		return entry && { target: queuedTarget(entry), status: entry.status }
	}

	const retryLengths = () => {
		void lengthsQuery.refetch()
	}

	// Stop raises it, from wherever on the page it renders. It drops every target not yet sent.
	$effect(() => holdCancel.subscribe(queue.cancel))
</script>

<!-- The container sits outside the section padding, so a 672 px pane reaches `@2xl`. -->
<div class="@container flex min-w-0 grow flex-col">
	<ControlSection
		title="Quick move"
		{sectionErrors}
		class="grow flex-col gap-2"
	>
		<Section.Body isLoading={sectionErrors.isLoading}>
			<div class="flex w-full min-w-0 flex-col gap-2">
				<div class="grid min-w-0 grid-cols-1 gap-x-4 gap-y-2 @2xl:grid-cols-2">
					<div
						role="group"
						aria-label="Axes"
						class="field-grid min-w-0 gap-y-1"
					>
						{#each positionQuery.data ?? [] as position, axis (axis)}
							<JogRow
								label={axisLabel(axis)}
								value={position}
								formatValue={formatMm}
								unit={UNIT}
								step={stepMm}
								min={AXIS_START_MM}
								max={axisMax(axis)}
								isBusy={motion.isBusy || jogBlockedReason !== undefined}
								blockedReason={jogBlockedReason}
								onPress={(direction) => {
									pressAxis(axis, direction)
								}}
								onRelease={queue.endHold}
								move={jogMoveFor(axis)}
								onSeek={(target) => {
									seekAxis(axis, target)
								}}
								onSeekEnd={() => {
									queue.endSeek(axis)
								}}
							/>
						{/each}
					</div>
					<div class="field-grid min-w-0 gap-y-1">
						<Select
							items={STEP_ITEMS}
							bind:value={getStep, selectStep}
							label="Step"
							hint={STEPPING_HINT}
						/>
						<NumberField
							label="Speed"
							suffix="mm/s"
							min={MINIMUM_SPEED_MM_PER_SEC}
							state={validSpeed === undefined ? 'error' : undefined}
							aria-describedby={validSpeed === undefined ? speedHintId : undefined}
							clearable
							bind:value={getSpeed, setSpeed}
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
				<div class="flex min-w-0 items-center gap-2">
					<div class="min-w-0 flex-1">
						<StatusLine text={statusText} />
					</div>
					{#if lengthsQuery.isError}
						<button
							type="button"
							class="button button-dark button-compact"
							onclick={retryLengths}
						>
							Retry
						</button>
					{/if}
					<button
						type="button"
						class="icon-button size-6"
						aria-label="Refresh position"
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
