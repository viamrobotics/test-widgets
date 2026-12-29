const BROWN_CONRADY_NAMES = [
	'Radial K1',
	'Radial K2',
	'Radial K3',
	'Tangential P1',
	'Tangential P2',
]

// The RDK sends a model's parameters as a bare list, in the order its `Parameters` method gives.
const NAMES_BY_MODEL = new Map([
	['brown_conrady', BROWN_CONRADY_NAMES],
	['inverse_brown_conrady', BROWN_CONRADY_NAMES],
	[
		'brown_conrady_k6',
		[
			'Radial K1',
			'Radial K2',
			'Radial K3',
			'Radial K4',
			'Radial K5',
			'Radial K6',
			'Tangential P1',
			'Tangential P2',
		],
	],
])

/** Names one distortion parameter by its place in the list. An unknown model's are numbered from 1. */
export function distortionCoefficientName(model: string | undefined, index: number): string {
	const names = model === undefined ? undefined : NAMES_BY_MODEL.get(model)
	return names?.[index] ?? `Parameter ${index + 1}`
}
