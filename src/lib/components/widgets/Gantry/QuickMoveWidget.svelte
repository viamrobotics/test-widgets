<!--
@component
Steps one axis at a time while a jog button is held, using `moveToPosition`, and reads `getPosition` and `getLengths` to label the rows and bound the targets. When `getLengths` fails, the lengths count as unknown: the jog still works with no upper bound, each axis position carries a warning that says so, and the section shows the error. Refresh reads the position and the lengths again. Each press adds a step to the axis target, and the gantry moves once the button is released. The position is read again just before the move, since every move carries every axis. If the jogged axis has moved since the press, nothing is sent and the status line says so. It joins the motion conflict group with `Gantry.Home` and `Gantry.MoveToPosition`, so while one of them is in flight its buttons are disabled and a press is dropped, never queued. While `Gantry.Home` holds the group, its status line reads the homing progress. `Gantry.Stop` ends a hold in progress, so no further step goes out. Its config props are `axisNames` and `defaultSpeedsMmPerSec`.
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
	// Tight enough to catch a real move, loose enough to ignore encoder noise.
	const DRIFT_THRESHOLD_MM = 1
	const MOVE_FAILED = { text: 'Move failed', isFailure: true }
	const UNIT = 'mm'
	const STEP_ITEMS = STEP_OPTIONS_MM.map((step) => ({ value: String(step), label: `${step} mm` }))
	const STEPPING_HINT =
		'Each press, and each repeat while a button is held, adds one step to the axis target. The gantry moves to it once you let go.'
</script>

<script lang="ts">
	import type { JogDirection } from '#lib/components/jog-move.js'

	import { mdiRefresh } from '@mdi/js'
	import { NumberField, Select } from '@viamrobotics/prime-controls'
	import { Icon } from '@viamrobotics/prime-ui'
	import { GantryClient } from '@viamrobotics/sdk'
	import {
		createResourceClient,
		createResourceMutation,
		createResourceQuery,
	} from '@viamrobotics/svelte-sdk'
	import ControlSection from '#lib/components/ControlSection.svelte'
	import FieldMessage from '#lib/components/FieldMessage.svelte'
	import { describeDroppedJog, JogDroppedError } from '#lib/components/jog-dropped-error.js'
	import JogRow from '#lib/components/JogRow.svelte'
	import { Section, useSectionErrors } from '#lib/components/Section/index.js'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import {
		jogMoveOf,
		type JogRange,
		queuedTarget,
		useJogQueue,
	} from '#lib/components/useJogQueue.svelte.js'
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

	// A timer would move the rows under the person's hands. Each jog reads again before it moves and after.
	const positionQuery = createResourceQuery(client, 'getPosition', { refetchInterval: false })
	const lengthsQuery = createResourceQuery(client, 'getLengths', { refetchInterval: false })
	const moveMutation = createResourceMutation(client, 'moveToPosition')

	const { motion, holdCancel, homing } = untrack(() => useGantryState(partID, resourceName))

	const sectionErrors = useSectionErrors(() => ({
		queries: [positionQuery, lengthsQuery],
		mutations: [moveMutation],
	}))

	// Clicks, holds, and slider drags on an axis add up to one move, sent once the axis goes quiet.
	const queue = useJogQueue<number>({
		send: (targets, axis) => moveAxesTo(targets, axis),
	})

	let stepMm = $state(DEFAULT_STEP_MM)
	let jogFailure = $state.raw(MOVE_FAILED)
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

	const speedError: string | undefined = $derived(
		validSpeed === undefined ? 'Enter a speed above 0 mm/s.' : undefined
	)

	const lengthsWarning: string | undefined = $derived(
		lengthsQuery.isError ? 'Axis length unknown. Jogs have no upper limit.' : undefined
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
		// Read first, because the move that dropped the jog is still running.
		if (axisEntries.some((entry) => entry.status === 'dropped')) {
			return { text: describeDroppedJog('gantry'), isFailure: false }
		}

		const sending = axisEntries.find((entry) => entry.status === 'sending')
		if (sending !== undefined) {
			const target = formatMm(queuedTarget(sending))
			return { text: `Moving ${axisLabel(sending.key)} to ${target} ${UNIT}`, isFailure: false }
		}

		const hasFailed = axisEntries.some((entry) => entry.status === 'failed')
		return hasFailed ? jogFailure : { text: '', isFailure: false }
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

	async function readPositions() {
		const { data, isError } = await positionQuery.refetch()
		// A failed read keeps the last data, which is the stale position this read is here to avoid.
		if (isError || data === undefined) throw new Error('The position could not be read.')
		return data
	}

	// Every move carries every axis, so axes not in `targets` are sent to where they are now, not to
	// where they were at the last read.
	async function resolveGoal(targets: ReadonlyMap<number, number>, axis: number) {
		const start = queue.entryFor(axis)?.start
		const positions = await readPositions()
		const position = positions[axis]
		const hasMoved =
			start === undefined ||
			position === undefined ||
			Math.abs(position - start) > DRIFT_THRESHOLD_MM

		// The target counts from `start`, so a step up could now move the axis down.
		if (hasMoved) {
			jogFailure = { text: `${axisLabel(axis)} moved, jog again`, isFailure: true }
			throw new Error('The axis moved since the press.')
		}

		return positions.map((current, index) => targets.get(index) ?? current)
	}

	async function moveAxesTo(targets: ReadonlyMap<number, number>, axis: number) {
		jogFailure = MOVE_FAILED
		const speedPerAxis = validSpeed
		if (speedPerAxis === undefined) throw new Error('A speed above 0 is needed to move.')

		let isStopped = false
		const unsubscribe = holdCancel.subscribe(() => {
			isStopped = true
		})

		const outcome = await motion.run(async () => {
			const goal = await resolveGoal(targets, axis)
			// Stop was pressed during the read, so the move must not follow it.
			if (isStopped) {
				jogFailure = { text: 'Stopped', isFailure: false }
				throw new Error('Stopped before the move was sent.')
			}

			await moveMutation.mutateAsync([goal, goal.map(() => speedPerAxis)])
		})

		unsubscribe()

		// The next press on this axis starts from the position, so the row waits for it.
		if (outcome === undefined) throw new JogDroppedError()
		await positionQuery.refetch()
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
		return entry && jogMoveOf(entry)
	}

	function refresh() {
		void positionQuery.refetch()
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
								warning={lengthsWarning}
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
					<div class="field-grid min-w-0 gap-y-2">
						<Select
							bind:value={() => String(stepMm), selectStep}
							label="Step"
							items={STEP_ITEMS}
							hint={STEPPING_HINT}
						/>
						<FieldMessage
							message={speedError}
							state={speedError === undefined ? undefined : 'error'}
						>
							{#snippet children(field)}
								<NumberField
									bind:value={() => speed, setSpeed}
									label="Speed"
									suffix="mm/s"
									min={MINIMUM_SPEED_MM_PER_SEC}
									state={speedError === undefined ? undefined : 'error'}
									clearable
									{...field}
								/>
							{/snippet}
						</FieldMessage>
					</div>
				</div>
				<div class="flex min-w-0 items-center gap-2">
					<div class="min-w-0 flex-1">
						<StatusLine
							text={status.text}
							isFailure={status.isFailure}
						/>
					</div>
					<button
						class="button button-compact"
						type="button"
						onclick={refresh}
					>
						<Icon
							icon={mdiRefresh}
							size="sm"
						/>
						Refresh
					</button>
				</div>
			</div>
		</Section.Body>
	</ControlSection>
</div>
