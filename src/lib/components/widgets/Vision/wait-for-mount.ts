/** About two seconds at 60 frames a second. */
export const MAX_MOUNT_WAIT_FRAMES = 120

/**
 * Runs `onSettled` on the first animation frame where `isMounted()` holds, or after
 * `MAX_MOUNT_WAIT_FRAMES` frames of waiting when it never does. A mount that never comes would
 * otherwise queue a frame for the life of the widget. Returns the cancel.
 */
export const waitForMount = (isMounted: () => boolean, onSettled: () => void): (() => void) => {
	let frame = 0
	let framesWaited = 0

	const check = () => {
		if (!isMounted() && framesWaited < MAX_MOUNT_WAIT_FRAMES) {
			framesWaited += 1
			frame = requestAnimationFrame(check)
			return
		}
		onSettled()
	}

	frame = requestAnimationFrame(check)
	return () => cancelAnimationFrame(frame)
}
