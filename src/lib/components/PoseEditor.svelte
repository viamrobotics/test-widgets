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

	// A reset button holds its longest value's width, so a live value never moves the row. Few machines reach ten meters, and the other kinds end at their own bounds.
	const LONGEST_POSITION = '-9999.99'
	const LONGEST_UNIT_VECTOR = '-1.00'
	const LONGEST_THETA_DEGREES = '-180.00'
	const LONGEST_THETA_RADIANS = '-3.14'

	export interface PoseFieldStatus {
		current: number
		isEdited: boolean
		drift: number | undefined
		isMoving: boolean
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte'

	import { mdiBackupRestore } from '@mdi/js'
	import { type NumberFieldAction, Point, type PointValue } from '@viamrobotics/prime-controls'
	import AngleUnitToggle from '#lib/components/AngleUnitToggle.svelte'
	import CopyButton from '#lib/components/CopyButton.svelte'
	import FieldMessage from '#lib/components/FieldMessage.svelte'
	import PasteButton from '#lib/components/PasteButton.svelte'
	import { degreesToRadians, formatNumeric, radiansToDegrees } from '#lib/format.js'
	import { parsePastedPose } from '#lib/parse-pasted-pose.js'

	import type { TypedValue } from './pose-editor.ts'
	import type { StatusIndicator } from './status-indicator.ts'

	interface Props {
		pose: Pose
		heading: Snippet
		fieldStatus?: (key: keyof Pose) => PoseFieldStatus
		onfieldreset?: (key: keyof Pose) => void
		/** `changedKeys` lists every field the change set: one for a typed edit, all seven for a paste. */
		onposechange: (pose: Pose, changedKeys: PoseKey[]) => void
	}

	const { pose, heading, fieldStatus, onfieldreset, onposechange }: Props = $props()

	const headingId = $props.id()

	let useRadians = $state(false)

	// The number under the cursor, kept unrounded while the pose still holds it, so a field
	// bound per keystroke never rewrites a third decimal the user is typing.
	let typed = $state<Partial<Record<PoseKey, TypedValue>>>({})

	function toDisplay(key: PoseKey, value: number) {
		return key === 'theta' && useRadians ? degreesToRadians(value) : value
	}

	function shownValue(key: PoseKey): number {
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

	function onpaste(data: string): boolean {
		const parsed = parsePastedPose(data)
		if (!parsed) {
			return false
		}

		onposechange(parsed, [...POSE_KEYS])
		return true
	}

	function applyValue(key: PoseKey, inputValue: number) {
		const stored = key === 'theta' && useRadians ? radiansToDegrees(inputValue) : inputValue
		typed = { ...typed, [key]: { shown: inputValue, stored } }
		onposechange({ ...pose, [key]: stored }, [key])
	}

	function applyPoint(
		keys: Partial<Record<PointAxis, PoseKey>>,
		previous: PointValue,
		next: PointValue
	) {
		for (const axis of ['x', 'y', 'z', 'w'] satisfies PointAxis[]) {
			const key = keys[axis]
			const value = next[axis]
			if (key !== undefined && value !== undefined && value !== previous[axis]) {
				applyValue(key, value)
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

	const longestValues = $derived<Record<PoseKey, string>>({
		x: LONGEST_POSITION,
		y: LONGEST_POSITION,
		z: LONGEST_POSITION,
		oX: LONGEST_UNIT_VECTOR,
		oY: LONGEST_UNIT_VECTOR,
		oZ: LONGEST_UNIT_VECTOR,
		theta: useRadians ? LONGEST_THETA_RADIANS : LONGEST_THETA_DEGREES,
	})

	function statusIndicator(key: PoseKey): StatusIndicator | undefined {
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

	function resetAction(key: PoseKey): NumberFieldAction | undefined {
		const status = fieldStatus?.(key)
		if (!status || !onfieldreset) return undefined
		const current = `${formatNumeric(toDisplay(key, status.current))}${units[key]}`
		return {
			icon: mdiBackupRestore,
			label: `Reset ${FIELD_LABELS[key]} to ${current}`,
			text: current,
			longestText: `${longestValues[key]}${units[key]}`,
			disabled: !status.isEdited,
			onclick: () => {
				onfieldreset(key)
			},
		}
	}

	function resolveResetAction(keys: Partial<Record<PointAxis, PoseKey>>, axis: PointAxis) {
		const key = keys[axis]
		return key ? resetAction(key) : undefined
	}
</script>

{#snippet fieldWithMessage(
	keys: Partial<Record<PointAxis, PoseKey>>,
	axis: PointAxis,
	field: Snippet<[describedBy?: string]>
)}
	{@const key = keys[axis]}
	{@const indicator = key ? indicators[key] : undefined}
	<FieldMessage
		message={indicator?.message}
		state={indicator?.state}
	>
		{#snippet children(message)}
			{@render field(message['aria-describedby'])}
		{/snippet}
	</FieldMessage>
{/snippet}

<div class="@container flex min-w-0 flex-col gap-2">
	<!-- The controls wrap under the heading rather than cut it short, since it can name the pose's frame. -->
	<div class="flex flex-wrap items-center gap-1">
		<span
			id={headingId}
			class="text-subtle-1 min-w-0 grow truncate text-xs"
		>
			{@render heading()}
		</span>
		<div class="ml-auto flex items-center gap-1">
			<AngleUnitToggle
				bind:useRadians={
					() => useRadians,
					(value) => {
						useRadians = value
						typed = { ...typed, theta: undefined }
					}
				}
			/>
			<CopyButton data={copyData} />
			<PasteButton {onpaste} />
		</div>
	</div>

	<!-- The widths are POSE_AXES_ROW_PX and POSE_TWO_COLUMN_PX in pose-editor-breakpoints.ts: an axes row on one line from 45rem, and two columns of that width from 90.5rem. -->
	<div
		aria-labelledby={headingId}
		class="grid grid-cols-1 items-start gap-2 @min-[90.5rem]:grid-cols-2"
		role="group"
	>
		<Point
			bind:value={
				() => positionValue,
				(next) => {
					applyPoint(POSITION_KEYS, positionValue, next)
				}
			}
			label="Position, mm"
			stacking="manual"
			axesClass="flex-col @min-[45rem]:flex-row"
			step={POSITION_STEP}
			axes={{
				x: { state: indicators.x?.state },
				y: { state: indicators.y?.state },
				z: { state: indicators.z?.state },
			}}
			resolveAction={(axis) => resolveResetAction(POSITION_KEYS, axis)}
		>
			{#snippet wrapField(axis, field)}
				{@render fieldWithMessage(POSITION_KEYS, axis, field)}
			{/snippet}
		</Point>

		<Point
			bind:value={
				() => orientationValue,
				(next) => {
					applyPoint(ORIENTATION_KEYS, orientationValue, next)
				}
			}
			label="Orientation"
			stacking="manual"
			axesClass="flex-col @min-[45rem]:flex-row"
			labels={ORIENTATION_LABELS}
			step={ORIENTATION_STEP}
			axes={{
				x: { ...UNIT_VECTOR_BOUNDS, state: indicators.oX?.state },
				y: { ...UNIT_VECTOR_BOUNDS, state: indicators.oY?.state },
				z: { ...UNIT_VECTOR_BOUNDS, state: indicators.oZ?.state },
				w: {
					...(useRadians ? THETA_RADIANS : THETA_DEGREES),
					state: indicators.theta?.state,
				},
			}}
			resolveAction={(axis) => resolveResetAction(ORIENTATION_KEYS, axis)}
		>
			{#snippet wrapField(axis, field)}
				{@render fieldWithMessage(ORIENTATION_KEYS, axis, field)}
			{/snippet}
		</Point>
	</div>
</div>
