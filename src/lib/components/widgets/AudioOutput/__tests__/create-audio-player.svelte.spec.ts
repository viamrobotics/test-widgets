import type { AudioOutClient } from '@viamrobotics/sdk'

import { flushSync } from 'svelte'
import { describe, expect, it, vi } from 'vitest'

import { createAudioPlayer } from '../create-audio-player.svelte.ts'

const clip = new Uint8Array([1, 2, 3])

type PlayClient = Parameters<typeof createAudioPlayer>[0]

function makePlayer(client: PlayClient) {
	let player: ReturnType<typeof createAudioPlayer> | undefined
	const cleanup = $effect.root(() => {
		player = createAudioPlayer(client)
	})

	if (player === undefined) throw new Error('The player was not created')
	return { player, cleanup }
}

function makePlayerFor(play: AudioOutClient['play']) {
	return makePlayer({ current: { play } })
}

describe('createAudioPlayer', () => {
	it('successful play sets status to done', async () => {
		const { player, cleanup } = makePlayerFor(
			vi.fn<AudioOutClient['play']>().mockResolvedValue(undefined)
		)

		try {
			await player.play(clip, 'wav', 48_000, 1)
			flushSync()

			expect(player.status).toBe('done')
			expect(player.error).toBeNull()
		} finally {
			cleanup()
		}
	})

	it('sends the bytes with the codec, sample rate, and channels', async () => {
		const play = vi.fn<AudioOutClient['play']>().mockResolvedValue(undefined)
		const { player, cleanup } = makePlayerFor(play)

		try {
			await player.play(clip, 'flac', 44_100, 2)

			const [call] = play.mock.calls
			expect(call?.[0]).toEqual(clip)
			expect(call?.[1]).toMatchObject({ codec: 'flac', sampleRateHz: 44_100, numChannels: 2 })
		} finally {
			cleanup()
		}
	})

	it('failed play sets status to error with the error message', async () => {
		const { player, cleanup } = makePlayerFor(
			vi.fn<AudioOutClient['play']>().mockRejectedValue(new Error('playback failed'))
		)

		try {
			await player.play(clip, 'wav', 48_000, 1)
			flushSync()

			expect(player.status).toBe('error')
			expect(player.error?.message).toBe('playback failed')
		} finally {
			cleanup()
		}
	})

	it('reports playing while the call is in flight, then done', async () => {
		const call = Promise.withResolvers<undefined>()
		const { player, cleanup } = makePlayerFor(
			vi.fn<AudioOutClient['play']>().mockReturnValue(call.promise)
		)

		try {
			const playing = player.play(clip, 'wav', 48_000, 1)
			flushSync()
			expect(player.status, 'while the call is in flight').toBe('playing')

			call.resolve(undefined)
			await playing
			flushSync()

			expect(player.status, 'once the call resolves').toBe('done')
		} finally {
			cleanup()
		}
	})

	it('plays nothing and stays idle with no client', async () => {
		const { player, cleanup } = makePlayer({ current: undefined })

		try {
			await player.play(clip, 'wav', 48_000, 1)
			flushSync()

			expect(player.status).toBe('idle')
			expect(player.error).toBeNull()
		} finally {
			cleanup()
		}
	})

	it('clears the error when a retry starts', async () => {
		const retry = Promise.withResolvers<undefined>()
		const play = vi
			.fn<AudioOutClient['play']>()
			.mockRejectedValueOnce(new Error('playback failed'))
			.mockReturnValueOnce(retry.promise)

		const { player, cleanup } = makePlayerFor(play)

		try {
			await player.play(clip, 'wav', 48_000, 1)
			flushSync()
			expect(player.error?.message, 'after the failure').toBe('playback failed')

			const retrying = player.play(clip, 'wav', 48_000, 1)
			flushSync()
			expect(player.error, 'while the retry is in flight').toBeNull()

			retry.resolve(undefined)
			await retrying
			flushSync()
			expect(player.status, 'once the retry resolves').toBe('done')
		} finally {
			cleanup()
		}
	})
})
