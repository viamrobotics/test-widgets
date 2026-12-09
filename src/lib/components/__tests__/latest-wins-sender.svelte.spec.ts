import { describe, expect, it } from 'vitest'

import { createLatestWinsSender } from '../latest-wins-sender.svelte'

interface HeldSend {
	value: number
	resolve: () => void
	reject: (reason: Error) => void
}

function heldSender() {
	const sends: HeldSend[] = []
	const sender = createLatestWinsSender<number>((value) => {
		const { promise, resolve, reject } = Promise.withResolvers<void>()
		sends.push({ value, resolve: () => resolve(), reject })
		return promise
	})

	function settle(index: number, how: 'resolve' | 'reject' = 'resolve') {
		const send = sends[index]
		if (send === undefined) throw new Error(`No send at ${index}`)
		if (how === 'resolve') send.resolve()
		else send.reject(new Error('send failed'))
	}

	// The run starts the next send once it has read the settled one.
	async function nextSend(count: number) {
		await expect.poll(() => sends.length).toBe(count)
	}

	return { sender, sends, settle, nextSend }
}

describe('createLatestWinsSender', () => {
	it('sends a value submitted while idle at once', () => {
		const { sender, sends } = heldSender()

		void sender.submit(10)

		expect(sends.map((send) => send.value)).toEqual([10])
		expect(sender.isSending).toBe(true)
		expect(sender.sending).toBe(10)
	})

	it('keeps the newest value submitted while a send is in flight and sends nothing more yet', () => {
		const { sender, sends } = heldSender()

		void sender.submit(10)
		void sender.submit(20)
		void sender.submit(30)

		expect(sends.map((send) => send.value)).toEqual([10])
		expect(sender.pending).toBe(30)
	})

	it('sends only the first and the last value, the last once the first returns', async () => {
		const { sender, sends, settle, nextSend } = heldSender()
		void sender.submit(10)
		void sender.submit(20)
		void sender.submit(30)

		settle(0)
		await nextSend(2)

		expect(sends.map((send) => send.value)).toEqual([10, 30])
		expect(sender.sending).toBe(30)
		expect(sender.pending).toBeUndefined()
	})

	it('ends the run, idle, once the last send returns', async () => {
		const { sender, settle } = heldSender()
		const run = sender.submit(10)

		settle(0)

		await expect(run).resolves.toBe('succeeded')
		expect(sender.isSending).toBe(false)
		expect(sender.sending).toBeUndefined()
	})

	it('returns the same run for a value queued behind it', () => {
		const { sender } = heldSender()

		const first = sender.submit(10)
		const queued = sender.submit(20)

		expect(queued).toBe(first)
	})

	it('still sends the queued value after a send fails, and ends with the last outcome', async () => {
		const { sender, sends, settle, nextSend } = heldSender()
		const run = sender.submit(10)
		void sender.submit(20)

		settle(0, 'reject')
		await nextSend(2)
		settle(1)

		await expect(run).resolves.toBe('succeeded')
		expect(sends.map((send) => send.value)).toEqual([10, 20])
	})

	it('resolves the run as failed when its last send fails', async () => {
		const { sender, settle } = heldSender()
		const run = sender.submit(10)

		settle(0, 'reject')

		await expect(run).resolves.toBe('failed')
	})

	it('treats a send that throws before returning as failed and goes idle', async () => {
		const sender = createLatestWinsSender<number>(() => {
			throw new Error('bad value')
		})

		await expect(sender.submit(10)).resolves.toBe('failed')
		expect(sender.isSending).toBe(false)
	})

	it('sends nothing more after dropPending, once the send in flight returns', async () => {
		const { sender, sends, settle } = heldSender()
		const run = sender.submit(10)
		void sender.submit(20)

		sender.dropPending()
		settle(0)
		await run

		expect(sends.map((send) => send.value)).toEqual([10])
		expect(sender.isSending).toBe(false)
	})

	it('starts a new run for a value submitted after the last one ended', async () => {
		const { sender, sends, settle } = heldSender()
		const run = sender.submit(10)
		settle(0)
		await run

		void sender.submit(20)

		expect(sends.map((send) => send.value)).toEqual([10, 20])
	})
})
