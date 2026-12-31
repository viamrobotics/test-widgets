<script
	lang="ts"
	module
>
	import type { Pose } from '@viamrobotics/sdk'

	type PoseKey = keyof Pose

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

	const NO_FRAME_REASON = 'Choose a component to move.'
	const BUSY_REASON = 'Wait for the move in flight to finish.'
	const NO_POSE_REASON = 'Wait for the current pose to load.'
	const READ_FAILED_REASON = "Can't read the current pose."

	function parseErrorOf(parse: (json: string) => unknown, json: string): string | undefined {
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
	import { useEditedTargets } from '#lib/components/useEditedTargets.js'
	import { PersistedState } from 'runed'

	import JsonArgumentFolder from './JsonArgumentFolder.svelte'
	import { type MoveInput, parseConstraints, parseWorldState } from './parse-move-args'

	interface Props {
		/** The frame being moved. Gates execution and re-seeds the editor on change. */
		frameName: string
		/** The reference frame the destination pose is expressed in. */
		destination: string
		isPending: boolean
		/** The last pose read failed, so the pose can be out of date and no move is sent. */
		hasReadFailed: boolean
		storageKey: string
		currentPose?: Pose
		/** The last move's result, or an empty string before the first one. */
		statusText?: string
		/** Whether `statusText` reports a failure. */
		isFailure?: boolean
		onexecute: (input: MoveInput) => void
	}

	const {
		frameName,
		destination,
		currentPose,
		isPending,
		hasReadFailed,
		statusText = '',
		isFailure = false,
		storageKey,
		onexecute,
	}: Props = $props()

	const livePose = $derived(currentPose ?? ZERO_POSE)

	// A string of its own, so a props update that leaves both values the same does not drop the edits.
	const editSessionKey = $derived(JSON.stringify([frameName, destination]))

	// One set of edits per frame and destination, so choosing either starts from the live pose again.
	const editSession = $derived({
		key: editSessionKey,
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

	// A paste names every field, so it pins the ones equal to the live value too, and none of them follows the frame.
	function onposechange(next: Pose, changedKeys: PoseKey[]) {
		for (const key of changedKeys) {
			targets.edit(key, next[key])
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

	// The first pose read seeds the editor, so Execute never sends the zero pose the fields start on.
	const heldBackReason = $derived.by(() => {
		if (frameName === '') return NO_FRAME_REASON
		if (isPending) return BUSY_REASON
		if (hasReadFailed) return READ_FAILED_REASON
		if (currentPose === undefined) return NO_POSE_REASON
		return undefined
	})

	function execute() {
		if (heldBackReason !== undefined) return
		onexecute({
			referenceFrame: destination,
			pose,
			worldStateJson: worldState.current,
			constraintsJson: constraints.current,
		})
	}
</script>

<div class="flex min-w-0 flex-col gap-2">
	<PoseEditor
		{pose}
		{fieldStatus}
		{onposechange}
		onfieldreset={(key) => {
			targets.reset(key)
		}}
	>
		{#snippet heading()}Destination pose{/snippet}
	</PoseEditor>

	<JsonArgumentFolder
		title="World state"
		bind:value={
			() => worldState.current,
			(next) => {
				worldState.current = next
			}
		}
		parseError={worldStateError}
	/>

	<JsonArgumentFolder
		title="Constraints"
		bind:value={
			() => constraints.current,
			(next) => {
				constraints.current = next
			}
		}
		parseError={constraintsError}
	/>

	<div class="flex items-center gap-2">
		<div class="min-w-0 flex-1">
			<StatusLine
				text={statusText}
				{isFailure}
			/>
		</div>
		<span role="status">
			{#if isPending}
				<Progress
					label="Executing motion"
					class="w-24"
				/>
			{/if}
		</span>
		<HeldBack reason={heldBackReason}>
			{#snippet children(heldBack)}
				<button
					class="button button-dark button-compact"
					type="button"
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
	</div>

	<p class="text-subtle-2 text-xs">
		Move blocks until the motion completes. Stop the component itself to interrupt.
	</p>
</div>
