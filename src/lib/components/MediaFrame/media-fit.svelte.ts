import { isMediaFit, type MediaFit } from './media-fit'

export interface MediaFitOptions {
	/** The fits the select offers, such as `MEDIA_FITS` or `CANVAS_FITS`. */
	fits: readonly MediaFit[]
	/** Read while the person has picked nothing. Never written to the store. */
	defaultFit?: MediaFit
}

export interface MediaFitState {
	readonly fits: readonly MediaFit[]
	/** The person's pick, else `defaultFit`, else `'keep-ratio'`. A value outside `fits` is skipped. */
	current: MediaFit
}

/**
 * The frame's persisted fit, one store per key, such as one per resource. Pass it to
 * `MediaFrame`'s `fit`. Call it during component init.
 */
export function createMediaFit(readKey: () => string, options: MediaFitOptions): MediaFitState {
	const key = $derived(readKey())
	// Rebuilt only when the key changes, so an override made under an old key no longer matches by identity.
	const keyed = $derived({ key })
	let override = $state.raw<{ for: typeof keyed; pick: unknown }>()
	// Not runed's PersistedState: it writes its initial value to an empty key, and the store must hold only a person's pick.
	const storedPick = $derived(override?.for === keyed ? override.pick : readStoredPick(key))

	function isOffered(fit: unknown): fit is MediaFit {
		return isMediaFit(fit) && options.fits.includes(fit)
	}

	return {
		get fits() {
			return options.fits
		},
		get current() {
			if (isOffered(storedPick)) return storedPick
			if (isOffered(options.defaultFit)) return options.defaultFit
			return 'keep-ratio'
		},
		set current(next) {
			try {
				localStorage.setItem(key, JSON.stringify(next))
			} catch {
				// Storage refused the write. The pick still holds for this session.
			}

			override = { for: keyed, pick: next }
		},
	}
}

function readStoredPick(key: string): unknown {
	try {
		const stored = localStorage.getItem(key)
		if (stored === null) return null
		return JSON.parse(stored)
	} catch {
		return null
	}
}
