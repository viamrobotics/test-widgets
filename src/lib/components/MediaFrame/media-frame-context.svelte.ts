import { getContext, setContext } from 'svelte'

import type { MediaFitState } from './media-fit.svelte'

const MEDIA_FRAME_KEY = Symbol('media-frame-context')

/** What `MediaFrame.Root` tells the parts drawn inside it. */
export interface MediaFrameContext {
	/** The frame's group name, such as the host section's heading. File names start with it. */
	readonly label: string
	/** Why an action will not run, such as while the frame shows its splash. `undefined` once it runs. */
	readonly notStartedReason: string | undefined
	/** Writes the frame's status line. An empty string clears it. */
	setStatus(message: string): void
	/** The `Fit` part registers its state here, so the root sizes the media box by it. */
	setFit(fit: MediaFitState | undefined): void
}

export const provideMediaFrame = (context: MediaFrameContext): MediaFrameContext =>
	setContext(MEDIA_FRAME_KEY, context)

/**
 * Reads the frame a part sits in. Call it during component init.
 * `part` names the caller, such as `Screenshot`, for the error a part outside a root throws.
 */
export const useMediaFrame = (part: string): MediaFrameContext => {
	const context = getContext<MediaFrameContext | undefined>(MEDIA_FRAME_KEY)
	if (!context) {
		throw new Error(`MediaFrame.${part} must be used inside MediaFrame.Root.`)
	}
	return context
}
