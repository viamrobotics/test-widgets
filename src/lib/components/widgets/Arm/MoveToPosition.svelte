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
</script>

<script lang="ts">
	import { mdiPlayCircleOutline } from '@mdi/js'
	import { Icon } from '@viamrobotics/prime-ui'
	import HeldBack from '#lib/components/HeldBack.svelte'
	import PoseEditor from '#lib/components/PoseEditor.svelte'
	import StatusLine from '#lib/components/StatusLine.svelte'
	import { useEditedTargets } from '#lib/components/useEditedTargets.js'

	import { moveHeldBackReason } from './arm-widget-reasons'
	import { describePoseTravel } from './pose-travel'

	interface Props {
		endPosition: Pose
		/** Names the frame the pose is in, such as "Pose in arm frame". */
		poseHeading: string
		isMoving?: boolean
		/** The last position read failed, so the position can be out of date and no move is sent. */
		hasReadFailed: boolean
		/** The last move failed, and no new one has started. */
		hasFailed?: boolean
		moveToPosition: (position: Pose) => void
	}

	const {
		endPosition,
		moveToPosition,
		isMoving = false,
		hasReadFailed,
		hasFailed = false,
		poseHeading,
	}: Props = $props()

	const instanceId = $props.id()
	const quickSetId = `${instanceId}-quick-set`
	const travelId = `${instanceId}-travel`

	const targets = useEditedTargets<PoseKey>(
		(key) => endPosition[key],
		(key) => DRIFT_THRESHOLDS[key]
	)

	const desiredPosition = $derived<Pose>({
		x: targets.target('x'),
		y: targets.target('y'),
		z: targets.target('z'),
		oX: targets.target('oX'),
		oY: targets.target('oY'),
		oZ: targets.target('oZ'),
		theta: targets.target('theta'),
	})

	const heldBackReason = $derived(moveHeldBackReason({ isMoving, hasReadFailed }))

	// The editor names every field the change set, so a paste pins all of them, including one equal to
	// the live value, and a typed edit pins only its own.
	function onposechange(next: Pose, changedKeys: PoseKey[]) {
		for (const key of changedKeys) {
			targets.edit(key, next[key])
		}
	}

	function move() {
		if (heldBackReason !== undefined) return
		moveToPosition(desiredPosition)
	}

	function resetToZero() {
		for (const key of POSE_KEYS) {
			targets.edit(key, 0)
		}
	}
</script>

<div class="flex min-w-0 flex-col gap-2">
	<PoseEditor
		pose={desiredPosition}
		fieldStatus={(key) => ({
			current: endPosition[key],
			isEdited: targets.isEdited(key),
			drift: targets.drift(key),
			isMoving,
		})}
		{onposechange}
		onfieldreset={(key) => {
			targets.reset(key)
		}}
	>
		{#snippet heading()}{poseHeading}{/snippet}
	</PoseEditor>

	<div class="flex flex-col gap-1">
		<span
			id={quickSetId}
			class="control-label"
		>
			Quick set
		</span>
		<div
			aria-labelledby={quickSetId}
			class="flex flex-wrap gap-2"
			role="group"
		>
			<button
				class="button button-compact"
				type="button"
				onclick={resetToZero}
			>
				Set fields to 0
			</button>
			<button
				class="button button-compact"
				type="button"
				onclick={() => {
					targets.resetAll()
				}}
			>
				Set fields to current
			</button>
		</div>
	</div>
	<div class="mt-auto flex items-center gap-2">
		<div class="shrink-0 grow">
			<StatusLine
				text={hasFailed ? 'Move failed' : ''}
				isFailure={hasFailed}
			/>
		</div>
		<span role="status">
			{#if isMoving}
				<span class="badge badge-success">Arm is moving</span>
			{/if}
		</span>
		{#if heldBackReason === undefined}
			<p
				id={travelId}
				class="text-default min-w-0 text-right text-xs"
			>
				{describePoseTravel(endPosition, desiredPosition)}
			</p>
		{/if}
		<HeldBack reason={heldBackReason}>
			{#snippet children(heldBack)}
				<button
					class="button button-dark button-compact"
					type="button"
					{...heldBack}
					aria-describedby={heldBack['aria-describedby'] ?? travelId}
					onclick={move}
				>
					<Icon
						icon={mdiPlayCircleOutline}
						size="sm"
					/>
					Move arm
				</button>
			{/snippet}
		</HeldBack>
	</div>
</div>
