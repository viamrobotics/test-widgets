import type { MediaFit } from '../../media-fit'
import type { MediaFitState } from '../../media-fit.svelte'

import { MEDIA_FITS } from '../../media-fit'

/** A fit that is not stored anywhere, for a spec that only reads what the frame draws. */
export function fixedFit(current: MediaFit, fits: readonly MediaFit[] = MEDIA_FITS): MediaFitState {
	return {
		current,
		fits,
	}
}
