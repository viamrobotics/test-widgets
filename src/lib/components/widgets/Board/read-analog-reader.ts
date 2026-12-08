export interface AnalogReading {
	value: number
	minRange: number
	maxRange: number
	stepSize: number
}

export const MISSING_NAME_REASON = 'Enter an analog reader name.'

export const READER_PLACEHOLDER = 'a1'
