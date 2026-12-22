/** The root frame of every machine's frame system. */
export const WORLD_FRAME = 'world'

/** The subset of a `FrameSystemConfig` entry these helpers read. */
export interface FrameConfigEntry {
	frame?: {
		referenceFrame?: string
	}
}

/**
 * The components the motion service can `Move` are exactly the frames in the
 * machine's frame system config. `Move` builds a kinematic chain to a frame, so
 * anything with a configured frame is a valid target.
 *
 * @param config - The machine's frame system config, or `undefined` while loading.
 * @returns The non-empty reference frame names, sorted alphabetically.
 */
export function movableFrameNames(config: FrameConfigEntry[] | undefined): string[] {
	if (!config) {
		return []
	}

	return config
		.map((entry) => entry.frame?.referenceFrame ?? '')
		.filter((name) => name !== '')
		.toSorted((a, b) => a.localeCompare(b))
}

/**
 * The reference frames a destination pose can be expressed in: the root
 * `'world'` frame first, then every frame in the machine's frame system
 * (already sorted alphabetically by `movableFrameNames`).
 *
 * @param config - The machine's frame system config, or `undefined` while loading.
 * @returns The selectable reference frame names, always led by `'world'`.
 */
export function referenceFrameNames(config: FrameConfigEntry[] | undefined): string[] {
	const frames = movableFrameNames(config).filter((name) => name !== WORLD_FRAME)
	return [WORLD_FRAME, ...frames]
}
