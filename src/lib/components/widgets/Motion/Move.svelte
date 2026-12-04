<script
	lang="ts"
	module
>
	import type { Pose } from '@viamrobotics/sdk'

	type PoseKey = keyof Pose

	const POSE_KEYS: PoseKey[] = ['x', 'y', 'z', 'oX', 'oY', 'oZ', 'theta']

	// Tight enough to catch a real move, loose enough to ignore encoder noise. Theta is in degrees.
	const DRIFT_THRESHOLDS: Record<PoseKey, number> = {
		x: 1,
		y: 1,
		z: 1,
		oX: 0.01,
		oY: 0.01,
		oZ: 0.01,
		theta: 0.5,
	}

	const ZERO_POSE: Pose = { x: 0, y: 0, z: 0, oX: 0, oY: 0, oZ: 1, theta: 0 }

	const parseErrorOf = (parse: (json: string) => unknown, json: string): string | undefined => {
		try {
			parse(json)
			return undefined
		} catch (error) {
			return error instanceof Error ? error.message : String(error)
		}
	}
</script>

<script lang="ts">
	import type { PoseFieldStatus } from '#lib/components/PoseEditor.svelte'

	import { mdiPlayCircleOutline } from '@mdi/js'
	import { Icon, Progress } from '@viamrobotics/prime-ui'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import PoseEditor from '#lib/components/PoseEditor.svelte'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { useEditedTargets } from '#lib/components/use-edited-targets.svelte.js'
	import { PersistedState } from 'runed'

	import JsonArgumentFolder from './JsonArgumentFolder.svelte'
	import { type MoveInput, parseConstraints, parseWorldState } from './parse-move-args'

	interface Props {
		/** The frame being moved. Gates execution and re-seeds the editor on change. */
		frameName: string
		/** The reference frame the destination pose is expressed in. */
		destination: string
		currentPose?: Pose
		isPending: boolean
		/** The last move's result, or an empty string before the first one. */
		statusText?: string
		storageKey: string
		onExecute: (input: MoveInput) => void
	}

	const {
		frameName,
		destination,
		currentPose,
		isPending,
		statusText = '',
		storageKey,
		onExecute,
	}: Props = $props()

	const livePose = $derived(currentPose ?? ZERO_POSE)

	// One set of edits per frame and destination, so choosing either starts from the live pose again.
	const editSession = $derived({
		key: JSON.stringify([frameName, destination]),
		targets: useEditedTargets<PoseKey>(
			(key) => livePose[key],
			(key) => DRIFT_THRESHOLDS[key]
		),
	})
	const targets = $derived(editSession.targets)

	const pose = $derived<Pose>({
		x: targets.target('x'),
		y: targets.target('y'),
		z: targets.target('z'),
		oX: targets.target('oX'),
		oY: targets.target('oY'),
		oZ: targets.target('oZ'),
		theta: targets.target('theta'),
	})

	const handlePoseChange = (next: Pose) => {
		for (const key of POSE_KEYS) {
			if (next[key] !== pose[key]) {
				targets.edit(key, next[key])
			}
		}
	}

	// Restore buttons and drift need a live pose to compare against, so they wait for the first read.
	const fieldStatus = $derived(
		currentPose === undefined
			? undefined
			: (key: PoseKey): PoseFieldStatus => ({
					current: currentPose[key],
					isEdited: targets.isEdited(key),
					drift: targets.drift(key),
					isMoving: false,
				})
	)

	const worldState = $derived(new PersistedState(`${storageKey}/world-state`, ''))
	const constraints = $derived(new PersistedState(`${storageKey}/constraints`, ''))

	const worldStateError = $derived(parseErrorOf(parseWorldState, worldState.current))
	const constraintsError = $derived(parseErrorOf(parseConstraints, constraints.current))

	const NO_FRAME_REASON = 'Choose a component to move.'
	const BUSY_REASON = 'Wait for the move in flight to finish.'
	const NO_POSE_REASON = 'Wait for the current pose to load.'

	// The first pose read seeds the editor, so Execute never sends the zero pose the fields start on.
	const heldBackReason = $derived.by(() => {
		if (frameName === '') return NO_FRAME_REASON
		if (isPending) return BUSY_REASON
		if (currentPose === undefined) return NO_POSE_REASON
		return undefined
	})

	const execute = () => {
		if (heldBackReason !== undefined) return
		onExecute({
			referenceFrame: destination,
			pose,
			worldStateJson: worldState.current,
			constraintsJson: constraints.current,
		})
	}
</script>

<div class="flex min-w-0 flex-col gap-3">
	<PoseEditor
		{pose}
		onPoseChange={handlePoseChange}
		{fieldStatus}
		onFieldReset={(key) => {
			targets.reset(key)
		}}
	>
		{#snippet heading()}Destination pose{/snippet}
	</PoseEditor>

	<JsonArgumentFolder
		title="World state"
		value={worldState.current}
		onValueChange={(next) => {
			worldState.current = next
		}}
		parseError={worldStateError}
	/>

	<JsonArgumentFolder
		title="Constraints"
		value={constraints.current}
		onValueChange={(next) => {
			constraints.current = next
		}}
		parseError={constraintsError}
	/>

	<div class="flex items-center gap-2">
		<HeldBack reason={heldBackReason}>
			{#snippet children(heldBack)}
				<button
					type="button"
					class="button button-dark button-compact"
					{...heldBack}
					onclick={execute}
				>
					{#if isPending}
						<span
							class="progress-dots"
							aria-hidden="true"
						></span>
					{:else}
						<Icon
							icon={mdiPlayCircleOutline}
							size="sm"
						/>
					{/if}
					Execute
				</button>
			{/snippet}
		</HeldBack>
		<span role="status">
			{#if isPending}
				<Progress
					label="Executing motion"
					class="w-24"
				/>
			{/if}
		</span>
	</div>
	<StatusLine text={statusText} />

	<p class="text-subtle-2 text-xs">
		Move blocks until the motion completes. Stop the component itself to interrupt.
	</p>
</div>
