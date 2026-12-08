import { vi } from 'vitest'

/** Stubs `navigator.clipboard.writeText` and returns its spy. */
export function stubClipboard() {
	return vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
}

/** The JSON the last clipboard write held. */
export function lastCopied(writeText: ReturnType<typeof stubClipboard>): unknown {
	return JSON.parse(String(writeText.mock.lastCall?.[0]))
}
