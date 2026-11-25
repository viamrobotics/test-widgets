<script
	lang="ts"
	module
>
	import type { PointAxis } from '@viamrobotics/prime-controls'
	import type { Pose } from '@viamrobotics/sdk'

	type PoseKey = keyof Pose

	const POSE_KEYS: PoseKey[] = ['x', 'y', 'z', 'oX', 'oY', 'oZ', 'theta']

	const FIELD_LABELS: Record<PoseKey, string> = {
		x: 'X',
		y: 'Y',
		z: 'Z',
		oX: 'OX',
		oY: 'OY',
		oZ: 'OZ',
		theta: 'θ',
	}

	const POSITION_KEYS: Partial<Record<PointAxis, PoseKey>> = { x: 'x', y: 'y', z: 'z' }
	const ORIENTATION_KEYS: Partial<Record<PointAxis, PoseKey>> = {
		x: 'oX',
		y: 'oY',
		z: 'oZ',
		w: 'theta',
	}
	const ORIENTATION_LABELS = {
		x: FIELD_LABELS.oX,
		y: FIELD_LABELS.oY,
		z: FIELD_LABELS.oZ,
		w: FIELD_LABELS.theta,
	}

	const POSITION_STEP = 0.1
	const ORIENTATION_STEP = 0.01
	// An orientation vector is a unit vector, so each component lies within ±1.
	const UNIT_VECTOR_BOUNDS = { min: -1, max: 1 }
	// θ is an angle, so half a turn either way reaches every rotation.
	const THETA_DEGREES = { step: 0.1, suffix: '°', min: -180, max: 180 }
	const THETA_RADIANS = { step: 0.01, suffix: 'rad', min: -Math.PI, max: Math.PI }

	export interface PoseFieldStatus {
		current: number
		isEdited: boolean
		drift: number | undefined
		isMoving: boolean
	}
</script>

<script lang="ts">
	import type { FieldState } from '@viamrobotics/prime-ui'
	import type { Snippet } from 'svelte'

	import { mdiBackupRestore, mdiInformationOutline } from '@mdi/js'
	import { type NumberFieldAction, Point, type PointValue } from '@viamrobotics/prime-controls'
	import { Hint, Icon, Tooltip } from '@viamrobotics/prime-ui'
	import AngleUnitToggle from '#lib/components/AngleUnitToggle.svelte'
	import CopyButton from '#lib/components/CopyButton.svelte'
	import PasteButton from '#lib/components/PasteButton.svelte'
	import { degreesToRadians, formatNumeric, radiansToDegrees } from '#lib/format.js'
	import { parsePastedPose } from '#lib/parse-pasted-pose.js'

	interface Props {
		pose: Pose
		heading: Snippet
		/** `changedKeys` lists every field the change set: one for a typed edit, all seven for a paste. */
		onPoseChange: (pose: Pose, changedKeys: PoseKey[]) => void
		description?: Snippet
		fieldStatus?: (key: keyof Pose) => PoseFieldStatus
		onFieldReset?: (key: keyof Pose) => void
	}

	const { pose, heading, description, fieldStatus, onFieldReset, onPoseChange }: Props = $props()

	const uid = $props.id()
	const headingId = `${uid}-heading`
	const aboutId = `${uid}-about`
	const statusId = (key: PoseKey) => `${uid}-${key}-status`

	let useRadians = $state(false)

	interface TypedValue {
		shown: number
		stored: number
	}

	// The number under the cursor, kept unrounded while the pose still holds it, so a field
	// bound per keystroke never rewrites a third decimal the user is typing.
	let typed = $state<Partial<Record<PoseKey, TypedValue>>>({})

	const toDisplay = (key: PoseKey, value: number) =>
		key === 'theta' && useRadians ? degreesToRadians(value) : value

	const shownValue = (key: PoseKey): number => {
		const entry = typed[key]
		if (entry?.stored === pose[key]) {
			return entry.shown
		}
		return Number.parseFloat(formatNumeric(toDisplay(key, pose[key])))
	}

	const positionValue: PointValue = $derived({
		x: shownValue('x'),
		y: shownValue('y'),
		z: shownValue('z'),
	})
	const orientationValue: PointValue = $derived({
		x: shownValue('oX'),
		y: shownValue('oY'),
		z: shownValue('oZ'),
		w: shownValue('theta'),
	})

	// Copy the stored pose (theta in degrees) so it round-trips through paste
	// regardless of the display unit currently selected.
	const copyData = $derived(JSON.stringify(pose))

	const handlePaste = (data: string): boolean => {
		const parsed = parsePastedPose(data)
		if (!parsed) {
			return false
		}
		onPoseChange(parsed, [...POSE_KEYS])
		return true
	}

	const handleValueChange = (key: PoseKey, inputValue: number) => {
		const stored = key === 'theta' && useRadians ? radiansToDegrees(inputValue) : inputValue
		typed = { ...typed, [key]: { shown: inputValue, stored } }
		onPoseChange({ ...pose, [key]: stored }, [key])
	}

	const handlePointChange = (
		keys: Partial<Record<PointAxis, PoseKey>>,
		previous: PointValue,
		next: PointValue
	) => {
		for (const axis of ['x', 'y', 'z', 'w'] satisfies PointAxis[]) {
			const key = keys[axis]
			const value = next[axis]
			if (key !== undefined && value !== undefined && value !== previous[axis]) {
				handleValueChange(key, value)
			}
		}
	}

	const units = $derived<Record<PoseKey, string>>({
		x: ' mm',
		y: ' mm',
		z: ' mm',
		oX: '',
		oY: '',
		oZ: '',
		theta: useRadians ? ' rad' : '°',
	})

	interface StatusIndicator {
		state: FieldState
		message: string
	}

	const statusIndicator = (key: PoseKey): StatusIndicator | undefined => {
		const status = fieldStatus?.(key)
		if (status?.drift !== undefined) {
			const amount = formatNumeric(toDisplay(key, status.drift))
			return { state: 'warn', message: `Arm moved ${amount}${units[key]}.` }
		}
		if (status?.isEdited && status.isMoving) {
			return { state: 'info', message: 'The arm is moving. Your edit is kept.' }
		}
		return undefined
	}

	const indicators = $derived.by(() => {
		const byKey: Partial<Record<PoseKey, StatusIndicator>> = {}
		for (const key of POSE_KEYS) {
			byKey[key] = statusIndicator(key)
		}
		return byKey
	})

	const resetAction = (key: PoseKey): NumberFieldAction | undefined => {
		const status = fieldStatus?.(key)
		if (!status || !onFieldReset) return undefined
		const current = `${formatNumeric(toDisplay(key, status.current))}${units[key]}`
		return {
			icon: mdiBackupRestore,
			label: `Reset ${FIELD_LABELS[key]} to ${current}`,
			disabled: !status.isEdited,
			onclick: () => {
				onFieldReset(key)
			},
		}
	}

	const positionResetAction = (axis: PointAxis) => {
		const key = POSITION_KEYS[axis]
		return key ? resetAction(key) : undefined
	}
</script>

{#snippet fieldDetails(key: PoseKey)}
	{@const indicator = indicators[key]}
	{#if indicator}
		<Hint
			id={statusId(key)}
			state={indicator.state}
		>
			{indicator.message}
		</Hint>
	{/if}
{/snippet}

{#snippet pointDetails(keys: Partial<Record<PointAxis, PoseKey>>, axis: PointAxis)}
	{@const key = keys[axis]}
	{#if key}
		{@render fieldDetails(key)}
	{/if}
{/snippet}

<div class="@container flex min-w-0 flex-col gap-2">
	<!-- The controls wrap under the heading rather than cut it short, since it can name the pose's frame. -->
	<div class="flex flex-wrap items-center gap-1">
		<div class="flex min-w-0 grow items-center gap-1">
			<span
				id={headingId}
				class="text-subtle-1 min-w-0 truncate text-xs"
			>
				{@render heading()}
			</span>
			{#if description}
				<Tooltip>
					<Tooltip.Trigger class="flex shrink-0">
						<button
							id={aboutId}
							type="button"
							aria-label="About"
							aria-labelledby="{aboutId} {headingId}"
							class="text-subtle-2 focus-ring hover:text-default flex min-h-6 min-w-6 items-center justify-center rounded-sm"
						>
							<Icon
								icon={mdiInformationOutline}
								size="sm"
							/>
						</button>
					</Tooltip.Trigger>
					<Tooltip.Content class="text-xs">{@render description()}</Tooltip.Content>
				</Tooltip>
			{/if}
		</div>
		<div class="ml-auto flex items-center gap-1">
			<AngleUnitToggle
				{useRadians}
				onToggle={() => {
					useRadians = !useRadians
					typed = { ...typed, theta: undefined }
				}}
			/>
			<CopyButton data={copyData} />
			<PasteButton onPaste={handlePaste} />
		</div>
	</div>

	<!-- Two columns from the width where each holds Position's three axes and their reset buttons in one row, 22.75rem a column. -->
	<div
		role="group"
		aria-labelledby={headingId}
		class="grid grid-cols-1 items-start gap-2 @min-[46rem]:grid-cols-2 @min-[46rem]:gap-2"
	>
		<Point
			label="Position, mm"
			step={POSITION_STEP}
			axes={{
				x: { state: indicators.x?.state, describedBy: indicators.x && statusId('x') },
				y: { state: indicators.y?.state, describedBy: indicators.y && statusId('y') },
				z: { state: indicators.z?.state, describedBy: indicators.z && statusId('z') },
			}}
			action={fieldStatus && onFieldReset ? positionResetAction : undefined}
			bind:value={
				() => positionValue,
				(next) => {
					handlePointChange(POSITION_KEYS, positionValue, next)
				}
			}
		>
			{#snippet details(axis)}
				{@render pointDetails(POSITION_KEYS, axis)}
			{/snippet}
		</Point>

		<Point
			label="Orientation"
			labels={ORIENTATION_LABELS}
			step={ORIENTATION_STEP}
			axes={{
				x: {
					...UNIT_VECTOR_BOUNDS,
					state: indicators.oX?.state,
					describedBy: indicators.oX && statusId('oX'),
				},
				y: {
					...UNIT_VECTOR_BOUNDS,
					state: indicators.oY?.state,
					describedBy: indicators.oY && statusId('oY'),
				},
				z: {
					...UNIT_VECTOR_BOUNDS,
					state: indicators.oZ?.state,
					describedBy: indicators.oZ && statusId('oZ'),
				},
				w: {
					...(useRadians ? THETA_RADIANS : THETA_DEGREES),
					state: indicators.theta?.state,
					describedBy: indicators.theta && statusId('theta'),
				},
			}}
			bind:value={
				() => orientationValue,
				(next) => {
					handlePointChange(ORIENTATION_KEYS, orientationValue, next)
				}
			}
		>
			{#snippet details(axis)}
				{@render pointDetails(ORIENTATION_KEYS, axis)}
			{/snippet}
		</Point>
	</div>
</div>
