export interface ChunkQueue {
	chunks: AsyncIterable<Uint8Array>
	/** Chunks pushed after `close` or `abort` are dropped. */
	push: (chunk: Uint8Array) => void
	/** Ends the stream once the chunks already pushed are read. */
	close: () => void
	/** Ends the stream now and drops the chunks not yet read. */
	abort: () => void
}

/**
 * A queue of chunks read as an async iterable, for the request stream of a client call. Each
 * stream makes its own queue, so a chunk pushed to one never reaches another.
 */
export function createChunkQueue(onRead?: (chunk: Uint8Array) => void): ChunkQueue {
	const buffered: Uint8Array[] = []
	let isClosed = false
	let wake: (() => void) | undefined

	function notify() {
		wake?.()
		wake = undefined
	}

	function push(chunk: Uint8Array) {
		if (isClosed) return
		buffered.push(chunk)
		notify()
	}

	function close() {
		isClosed = true
		notify()
	}

	function abort() {
		buffered.length = 0
		close()
	}

	async function* read(): AsyncGenerator<Uint8Array> {
		while (true) {
			const next = buffered.shift()
			if (next !== undefined) {
				onRead?.(next)
				yield next
			} else if (isClosed) {
				return
			} else {
				await new Promise<void>((resolve) => {
					wake = resolve
				})
			}
		}
	}

	return { chunks: read(), push, close, abort }
}
