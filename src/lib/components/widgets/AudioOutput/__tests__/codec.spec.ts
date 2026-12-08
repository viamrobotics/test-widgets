import { describe, expect, it } from 'vitest'

import { acceptForCodecs, codecFromFile } from '../codec.ts'

const bytes = new Uint8Array([1, 2, 3, 4])

describe('codecFromFile', () => {
	it.each([
		{ name: 'clip.bin', type: 'audio/mpeg', codec: 'mp3' },
		{ name: 'clip.bin', type: 'audio/x-wav', codec: 'wav' },
		{ name: 'clip.bin', type: 'audio/ogg', codec: 'opus' },
		{ name: 'clip.bin', type: 'audio/x-flac', codec: 'flac' },
	])('reads $type as $codec', ({ name, type, codec }) => {
		expect(codecFromFile(new File([bytes], name, { type }))).toBe(codec)
	})

	it.each([
		{ name: 'clip.aac', codec: 'aac' },
		{ name: 'clip.ogg', codec: 'opus' },
		{ name: 'CLIP.WAV', codec: 'wav' },
	])('reads the audio type of the extension of $name as $codec', ({ name, codec }) => {
		expect(codecFromFile(new File([bytes], name))).toBe(codec)
	})

	it.each([
		{ name: 'clip.pcm16', codec: 'pcm16' },
		{ name: 'clip.pcm32', codec: 'pcm32' },
		{ name: 'clip.pcm32_float', codec: 'pcm32_float' },
	])('reads the raw pcm extension of $name as $codec', ({ name, codec }) => {
		expect(codecFromFile(new File([bytes], name))).toBe(codec)
	})

	it('prefers the MIME type over the extension', () => {
		const file = new File([bytes], 'clip.wav', { type: 'audio/mpeg' })

		expect(codecFromFile(file)).toBe('mp3')
	})

	it.each(['clip.constructor', 'clip.toString', 'clip.__proto__', 'notes.txt'])(
		'finds no codec in %s',
		(name) => {
			expect(codecFromFile(new File([bytes], name))).toBeUndefined()
		}
	)

	it('finds no codec in a MIME type that is an object key', () => {
		const file = new File([bytes], 'clip.bin', { type: 'constructor' })

		expect(codecFromFile(file)).toBeUndefined()
	})
})

describe('acceptForCodecs', () => {
	it.each([
		{ codecs: ['wav'], accept: '.wav,audio/wav,audio/x-wav' },
		{ codecs: ['opus'], accept: '.ogg,audio/ogg' },
		{ codecs: ['pcm16'], accept: '.pcm16' },
		{ codecs: ['pcm16', 'wav'], accept: '.pcm16,.wav,audio/wav,audio/x-wav' },
		{ codecs: ['speex', 'aac'], accept: '.aac,audio/aac' },
	])('accepts $accept for $codecs', ({ codecs, accept }) => {
		expect(acceptForCodecs(codecs)).toBe(accept)
	})

	it.each([[[]], [['speex']]])('accepts any file for the codecs %j', (codecs) => {
		expect(acceptForCodecs(codecs)).toBeUndefined()
	})
})
