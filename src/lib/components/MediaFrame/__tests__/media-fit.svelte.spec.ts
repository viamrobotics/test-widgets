import { render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { openFrameOptions } from '#lib/components/__tests__/fixtures/frame-options.js'
import { flushSync } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CANVAS_FITS, MEDIA_FITS, type MediaFit } from '../media-fit'
import { createMediaFit, type MediaFitOptions, type MediaFitState } from '../media-fit.svelte'
import { fixedFit } from './fixtures/fixed-fit'
import Host from './fixtures/MediaFrameHost.svelte'

const disposers: (() => void)[] = []

const fillCases: FillCase[] = [
	{ current: 'fit', objectFit: 'contain' },
	{ current: 'stretch', objectFit: 'fill' },
	{ current: 'crop', objectFit: 'cover' },
]

interface FillCase {
	current: MediaFit
	objectFit: string
}

function createFit(key: string | (() => string), options: MediaFitOptions): MediaFitState {
	let state: MediaFitState | undefined
	disposers.push(
		$effect.root(() => {
			state = createMediaFit(typeof key === 'function' ? key : () => key, options)
		})
	)

	if (!state) throw new Error('createMediaFit returned nothing')
	return state
}

function storedFit(key: string) {
	return localStorage.getItem(key)
}

async function optionNames() {
	const options = await screen.findAllByRole('option')
	return options.map((option) => option.textContent?.trim())
}

beforeEach(() => {
	localStorage.clear()
})

afterEach(() => {
	for (const dispose of disposers.splice(0)) dispose()
})

describe('createMediaFit', () => {
	it('keeps a separate saved fit for each key', () => {
		const cameraOne = createFit('media-fit/camera-1', { fits: MEDIA_FITS })
		const cameraTwo = createFit('media-fit/camera-2', { fits: MEDIA_FITS })

		cameraOne.current = 'stretch'
		cameraTwo.current = 'crop'

		expect(cameraOne.current).toBe('stretch')
		expect(cameraTwo.current).toBe('crop')
		expect(createFit('media-fit/camera-1', { fits: MEDIA_FITS }).current).toBe('stretch')
		expect(createFit('media-fit/camera-2', { fits: MEDIA_FITS }).current).toBe('crop')
	})

	it('reads Keep ratio with nothing stored and no default', () => {
		expect(createFit('media-fit/camera-1', { fits: MEDIA_FITS }).current).toBe('keep-ratio')
	})

	it('reads defaultFit while nothing is stored', () => {
		const state = createFit('media-fit/camera-1', { fits: MEDIA_FITS, defaultFit: 'fit' })

		expect(state.current).toBe('fit')
	})

	it('leaves an empty key out of storage when it is read, with or without a default', () => {
		void createFit('media-fit/camera-1', { fits: MEDIA_FITS }).current

		const state = createFit('media-fit/camera-1', { fits: MEDIA_FITS, defaultFit: 'fit' })

		expect(state.current).toBe('fit')
		expect(storedFit('media-fit/camera-1')).toBeNull()
	})

	it('never overwrites a stored fit with defaultFit, whichever host gives it', () => {
		localStorage.setItem('media-fit/camera-1', JSON.stringify('crop'))

		const first = createFit('media-fit/camera-1', { fits: MEDIA_FITS, defaultFit: 'fit' })
		const later = createFit('media-fit/camera-1', { fits: MEDIA_FITS, defaultFit: 'stretch' })

		expect(first.current).toBe('crop')
		expect(later.current).toBe('crop')
		expect(storedFit('media-fit/camera-1')).toBe(JSON.stringify('crop'))
	})

	it('reads a stored fit outside fits as Keep ratio and leaves the store alone', () => {
		localStorage.setItem('media-fit/map', JSON.stringify('stretch'))

		const state = createFit('media-fit/map', { fits: CANVAS_FITS })

		expect(state.current).toBe('keep-ratio')
		expect(storedFit('media-fit/map')).toBe(JSON.stringify('stretch'))
	})

	it('reads a default outside fits as Keep ratio', () => {
		const state = createFit('media-fit/map', { fits: CANVAS_FITS, defaultFit: 'crop' })

		expect(state.current).toBe('keep-ratio')
	})

	it('reads an unknown stored value as Keep ratio', () => {
		localStorage.setItem('media-fit/camera-1', JSON.stringify('zoom'))

		expect(createFit('media-fit/camera-1', { fits: MEDIA_FITS }).current).toBe('keep-ratio')
	})

	it('reads stored text that is not JSON as Keep ratio', () => {
		localStorage.setItem('media-fit/camera-1', '{not json')

		expect(createFit('media-fit/camera-1', { fits: MEDIA_FITS }).current).toBe('keep-ratio')
	})

	it('reads Keep ratio when storage refuses the read', () => {
		vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
			throw new Error('storage denied')
		})

		expect(createFit('media-fit/camera-1', { fits: MEDIA_FITS }).current).toBe('keep-ratio')
	})

	it('keeps the pick for the session when storage refuses the write', () => {
		vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
			throw new Error('storage full')
		})

		const state = createFit('media-fit/camera-1', { fits: MEDIA_FITS })

		expect(() => {
			state.current = 'crop'
		}).not.toThrow()

		expect(state.current).toBe('crop')
	})

	it('reads the fit saved under the new key when the key changes', () => {
		localStorage.setItem('media-fit/camera-1', JSON.stringify('stretch'))
		localStorage.setItem('media-fit/camera-2', JSON.stringify('crop'))
		let key = $state('media-fit/camera-1')
		const state = createFit(() => key, { fits: MEDIA_FITS })
		expect(state.current).toBe('stretch')

		key = 'media-fit/camera-2'
		flushSync()

		expect(state.current).toBe('crop')
	})

	it('drops a pick set under the old key when the key changes to one with nothing stored', () => {
		let key = $state('media-fit/camera-1')
		const state = createFit(() => key, { fits: MEDIA_FITS })
		state.current = 'stretch'
		expect(state.current).toBe('stretch')

		key = 'media-fit/camera-2'
		flushSync()

		expect(state.current).toBe('keep-ratio')
	})
})

describe('MediaFrame Fit select', () => {
	it('has no Fit select without fit', () => {
		render(Host, { props: { withChildren: true } })

		expect(screen.queryByRole('combobox', { name: 'Fit' })).not.toBeInTheDocument()
	})

	it.each([
		{ source: 'media', fits: MEDIA_FITS, labels: ['Keep ratio', 'Fit', 'Stretch', 'Crop to fill'] },
		{ source: 'a canvas', fits: CANVAS_FITS, labels: ['Keep ratio', 'Fit'] },
	])('lists $labels for $source', async ({ fits, labels }) => {
		const user = userEvent.setup()
		render(Host, { props: { fit: fixedFit('keep-ratio', fits) } })
		await openFrameOptions('GetImages')

		await user.click(screen.getByRole('combobox', { name: 'Fit' }))

		expect(await optionNames()).toEqual(labels)
	})

	it('saves the picked fit under the host key', async () => {
		const user = userEvent.setup()
		const state = createFit('media-fit/camera-1', { fits: MEDIA_FITS })
		render(Host, { props: { fit: state } })
		await openFrameOptions('GetImages')

		await user.click(screen.getByRole('combobox', { name: 'Fit' }))
		await user.click(await screen.findByRole('option', { name: 'Crop to fill' }))

		expect(state.current).toBe('crop')
		expect(storedFit('media-fit/camera-1')).toBe(JSON.stringify('crop'))
	})

	it('keeps the media at its aspect ratio at Keep ratio', async () => {
		render(Host, { props: { aspectRatio: '4 / 3', fit: fixedFit('keep-ratio') } })
		await document.fonts.ready

		const { width, height } = screen.getByTestId('media').getBoundingClientRect()

		expect(height).toBeCloseTo((width * 3) / 4, 0)
	})

	it.each(fillCases)(
		'fills the pane height at $current with object-fit $objectFit on the media',
		async ({ current, objectFit }) => {
			render(Host, {
				props: { aspectRatio: '4 / 3', paneClass: 'h-[300px] w-[820px]', fit: fixedFit(current) },
			})

			await document.fonts.ready

			expect(screen.getByRole('group', { name: 'GetImages' }).getBoundingClientRect().height).toBe(
				300
			)

			expect(getComputedStyle(screen.getByTestId('media')).objectFit).toBe(objectFit)
		}
	)
})
