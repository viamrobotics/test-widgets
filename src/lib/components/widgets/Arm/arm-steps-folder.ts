type StepSizeKey = 'positionMillimeters' | 'orientationDegrees' | 'jointDegrees'

interface StepSizeField {
	label: string
	suffix: string
	min: number
	max: number
	key: StepSizeKey
}

const MIN_STEP = 1
const MAX_POSITION_STEP_MILLIMETERS = 100
const MAX_ANGLE_STEP_DEGREES = 45

export const STEP_SIZE_FIELDS: Record<'position' | 'orientation' | 'joint', StepSizeField> = {
	position: {
		label: 'Position step',
		suffix: 'mm',
		min: MIN_STEP,
		max: MAX_POSITION_STEP_MILLIMETERS,
		key: 'positionMillimeters',
	},
	orientation: {
		label: 'Orientation step',
		suffix: '°',
		min: MIN_STEP,
		max: MAX_ANGLE_STEP_DEGREES,
		key: 'orientationDegrees',
	},
	joint: {
		label: 'Joint step',
		suffix: '°',
		min: MIN_STEP,
		max: MAX_ANGLE_STEP_DEGREES,
		key: 'jointDegrees',
	},
}
