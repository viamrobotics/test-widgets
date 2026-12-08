export const JOG_STEP_OPTIONS_DEGREES = [1, 5, 10, 15] as const
export type JogStepDegrees = (typeof JOG_STEP_OPTIONS_DEGREES)[number]
export const DEFAULT_JOG_STEP_DEGREES: JogStepDegrees = 5
export const JOG_STEP_ITEMS = JOG_STEP_OPTIONS_DEGREES.map((step) => ({
	value: String(step),
	label: `${step}°`,
}))
