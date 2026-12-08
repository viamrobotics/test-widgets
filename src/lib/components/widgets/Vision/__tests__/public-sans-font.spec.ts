import { describe, expect, it } from 'vitest'

import { loadPublicSansFont } from '../public-sans-font'

describe('loadPublicSansFont', () => {
	it('gives uikit one absolute page URL, since uikit resolves it with no base', () => {
		const { pages } = loadPublicSansFont()

		expect(pages).toEqual([expect.stringMatching(/^https?:\/\/.*public-sans\.png$/u)])
		expect(pages[0]?.startsWith(`${location.origin}/`)).toBe(true)
	})

	it('returns the same object on every call', () => {
		expect(loadPublicSansFont()).toBe(loadPublicSansFont())
	})
})
