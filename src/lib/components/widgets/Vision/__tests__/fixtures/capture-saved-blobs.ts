import { vi } from 'vitest'

/** Records each blob a download click saves, in order. */
export function captureSavedBlobs() {
	const blobsByUrl = new Map<string, Blob>()
	const saved: Blob[] = []
	const createObjectURL = URL.createObjectURL.bind(URL)
	vi.spyOn(URL, 'createObjectURL').mockImplementation((object) => {
		const url = createObjectURL(object)
		if (object instanceof Blob) blobsByUrl.set(url, object)
		return url
	})

	vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
		this: HTMLAnchorElement
	) {
		const blob = blobsByUrl.get(this.href)
		if (blob) saved.push(blob)
	})

	return saved
}
