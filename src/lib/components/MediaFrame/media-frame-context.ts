import { getContext, setContext } from 'svelte'

import type { MediaFitState } from './media-fit.svelte'

const MEDIA_FRAME_KEY = Symbol('media-frame-context')

/** What `MediaFrame.Root` tells the parts drawn inside it. */
export interface MediaFrameContext {
	/** The frame's group name, such as the host section's heading. File names start with it. */
	readonly label: string
	/** Why no action will run, such as while the frame shows its splash or has nothing to capture yet. `undefined` once they run. */
	readonly blockedReason: string | undefined
	/** Writes the frame's status, announced politely and shown in the options panel. An empty string clears it. */
	setStatus: (message: string) => void
	/** The `Fit` part registers its state here, so the root sizes the media box by it. */
	setFit: (fit: MediaFitState | undefined) => void
	/** Closes the options panel. A part calls it as it opens a dialog, which the panel would draw over. */
	closeOptions: () => void
	/** Moves focus to the options button. A part calls it as its dialog closes, since its own trigger is hidden. */
	focusOptions: () => void
}

export interface MediaFrameInputs {
	readLabel: () => string
	readBlockedReason: () => string | undefined
	setStatus: (message: string) => void
	setFit: (fit: MediaFitState | undefined) => void
	closeOptions: () => void
	focusOptions: () => void
}

export function provideMediaFrame(inputs: MediaFrameInputs): MediaFrameContext {
	return setContext(MEDIA_FRAME_KEY, createMediaFrameContext(inputs))
}

/**
 * Reads the frame a part sits in. Call it during component init.
 * `part` names the caller, such as `Screenshot`, for the error a part outside a root throws.
 */
export function useMediaFrame(part: string): MediaFrameContext {
	const context = getContext<MediaFrameContext | undefined>(MEDIA_FRAME_KEY)
	if (!context) {
		throw new Error(`MediaFrame.${part} must be rendered inside a MediaFrame.Root.`)
	}

	return context
}

// Each value is read from its thunk on every access.
function createMediaFrameContext(inputs: MediaFrameInputs): MediaFrameContext {
	const { readLabel, readBlockedReason, setStatus, setFit, closeOptions, focusOptions } = inputs

	return {
		get label() {
			return readLabel()
		},
		get blockedReason() {
			return readBlockedReason()
		},
		setStatus,
		setFit,
		closeOptions,
		focusOptions,
	}
}
