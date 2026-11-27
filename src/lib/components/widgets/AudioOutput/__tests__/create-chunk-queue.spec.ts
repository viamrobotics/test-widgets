import { describe, expect, it, vi } from 'vitest'

import { createChunkQueue } from '../create-chunk-queue.ts'

const FIRST = new Uint8Array([1])
const SECOND = new Uint8Array([2])

const collect = async (chunks: AsyncIterable<Uint8Array>) => {
	const read: Uint8Array[] = []
	for await (const chunk of chunks) read.push(chunk)
	return read
}

describe('createChunkQueue', () => {
	it('reads the pushed chunks in order, then ends once closed', async () => {
		const queue = createChunkQueue()
		for (const chunk of [FIRST, SECOND]) queue.push(chunk)
		queue.close()

		expect(await collect(queue.chunks)).toEqual([FIRST, SECOND])
	})

	it('hands a read that is waiting the chunk pushed next', async () => {
		const queue = createChunkQueue()
		const next = queue.chunks[Symbol.asyncIterator]().next()

		queue.push(FIRST)

		expect(await next).toEqual({ done: false, value: FIRST })
	})

	it('ends a read that is waiting when the queue closes', async () => {
		const queue = createChunkQueue()
		const next = queue.chunks[Symbol.asyncIterator]().next()

		queue.close()

		const result = await next
		expect(result.done).toBe(true)
	})

	it('reads the chunks pushed before close, though close came first', async () => {
		const queue = createChunkQueue()
		queue.push(FIRST)
		queue.close()
		queue.push(SECOND)

		expect(await collect(queue.chunks)).toEqual([FIRST])
	})

	it('drops a chunk pushed after abort', async () => {
		const queue = createChunkQueue()
		queue.abort()
		queue.push(FIRST)

		expect(await collect(queue.chunks)).toEqual([])
	})

	it('drops the chunks not yet read on abort', async () => {
		const queue = createChunkQueue()
		for (const chunk of [FIRST, SECOND]) queue.push(chunk)

		queue.abort()

		expect(await collect(queue.chunks)).toEqual([])
	})

	it('ends a read that is waiting on abort', async () => {
		const queue = createChunkQueue()
		const next = queue.chunks[Symbol.asyncIterator]().next()

		queue.abort()

		const result = await next
		expect(result.done).toBe(true)
	})

	it('reports each chunk to onRead as it is read, not as it is pushed', async () => {
		const onRead = vi.fn<(chunk: Uint8Array) => void>()
		const queue = createChunkQueue(onRead)
		for (const chunk of [FIRST, SECOND]) queue.push(chunk)
		queue.close()
		expect(onRead, 'nothing is read yet').not.toHaveBeenCalled()

		await collect(queue.chunks)

		expect(onRead.mock.calls).toEqual([[FIRST], [SECOND]])
	})

	it('gives each queue only its own chunks', async () => {
		const first = createChunkQueue()
		const second = createChunkQueue()
		first.push(FIRST)
		first.close()
		second.push(SECOND)
		second.close()

		expect(await collect(second.chunks)).toEqual([SECOND])
	})
})
