import type { Detection as DetectionPb } from '@viamrobotics/sdk'

import { getContext, setContext } from 'svelte'
import { SvelteSet } from 'svelte/reactivity'
import { MathUtils } from 'three'

import { labelToColor } from './color.ts'

export const DETECTIONS_CONTEXT_KEY = Symbol('detections-context')

export interface Detection extends DetectionPb {
	id: string
	color: string
}

export interface DetectionsContext {
	readonly current: Detection[]
	readonly byLabel: Record<string, DetectionGroup>
	readonly hovered: SvelteSet<string>
	selected: string | null
}

interface DetectionGroup {
	color: string
	detections: Detection[]
}

export function addIdsToDetections(detections: DetectionPb[]): Detection[] {
	return detections.map((detection) => ({
		...detection,
		id: MathUtils.generateUUID(),
		confidence: Math.round(detection.confidence * 100),
		color: labelToColor(detection.className),
	}))
}

export function createDetectionContext(getDetections: () => DetectionPb[]): DetectionsContext {
	const detections = $derived<Detection[]>(addIdsToDetections(getDetections()))
	const detectionsByLabel = $derived(categorize(detections))
	const hovered = new SvelteSet<string>()
	let selected = $state<string | null>(null)

	const context: DetectionsContext = {
		get current() {
			return detections
		},
		get byLabel() {
			return detectionsByLabel
		},
		hovered,
		get selected() {
			return selected
		},
		set selected(value: string | null) {
			selected = value
		},
	}

	return context
}

export function provideDetections(next: () => DetectionPb[]): DetectionsContext {
	const context = createDetectionContext(next)
	setContext<DetectionsContext>(DETECTIONS_CONTEXT_KEY, context)
	return context
}

/**
 * Reads the detections the Vision image provides. Call it during component init.
 * `part` names the caller, for the error a part outside an image throws.
 */
export function useDetections(part: string): DetectionsContext {
	const context = getContext<DetectionsContext | undefined>(DETECTIONS_CONTEXT_KEY)
	if (!context) {
		throw new Error(`${part} must be rendered inside a Vision Image.`)
	}

	return context
}

function categorize(list: Detection[]) {
	const labels: Record<string, DetectionGroup> = {}

	for (const detection of list) {
		labels[detection.className] ??= {
			color: labelToColor(detection.className),
			detections: [],
		}

		labels[detection.className]?.detections.push(detection)
	}

	return labels
}
