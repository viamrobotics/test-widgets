import type { PixelSize } from '#lib/components/pixel-size.js'

import { onlineManager } from '@tanstack/svelte-query'
import { screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { RobotClient } from '@viamrobotics/sdk'
import { executeButton } from '#lib/components/__tests__/fixtures/locators.js'
import { stubRobotClient } from '#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { renderInPane } from '../../../__tests__/fixtures/render-in-pane'
import Subject from '../StreamResolutionRow.svelte'

const stream = vi.hoisted(() => {
	const options: PixelSize[] = []
	const state: {
		options: PixelSize[]
		setOptions: (name: string, width: number, height: number) => Promise<void>
		resetOptions: (name: string) => Promise<void>
	} = {
		options,
		setOptions: vi.fn<(name: string, width: number, height: number) => Promise<void>>(),
		resetOptions: vi.fn<(name: string) => Promise<void>>(),
	}

	return state
})

const partID = 'test-part'

const resourceName = 'test-camera'

function select() {
	return screen.getByRole('combobox', { name: 'Resolution (width x height)' })
}

function resetButton() {
	return screen.getByRole('button', { name: 'Reset' })
}

function renderRow() {
	return renderInPane(Subject, { partID, resourceName })
}

vi.mock('@viamrobotics/sdk', async (importOriginal) => ({
	...(await importOriginal<typeof import('@viamrobotics/sdk')>()),
	StreamClient: class {
		async getOptions() {
			return stream.options
		}

		async setOptions(name: string, width: number, height: number) {
			await stream.setOptions(name, width, height)
		}

		async resetOptions(name: string) {
			await stream.resetOptions(name)
		}
	},
}))

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/fixtures/svelte-sdk-fake.svelte.js')
)

describe('StreamResolutionRow', () => {
	beforeEach(() => {
		stubRobotClient(new RobotClient())
		stream.options.length = 0
		stream.setOptions = vi.fn<(name: string, width: number, height: number) => Promise<void>>(() =>
			Promise.resolve()
		)

		stream.resetOptions = vi.fn<(name: string) => Promise<void>>(() => Promise.resolve())
	})

	afterEach(() => {
		onlineManager.setOnline(true)
	})

	it('sends Reset at once while the browser reports offline', async () => {
		stream.options.push({ width: 640, height: 480 })
		await renderRow()
		await vi.waitFor(() => expect(resetButton()).not.toBeDisabled())
		onlineManager.setOnline(false)

		await userEvent.click(resetButton())

		await vi.waitFor(() => expect(stream.resetOptions).toHaveBeenCalledTimes(1))
	})

	it('lists the options when it opens while the browser reports offline', async () => {
		stream.options.push({ width: 640, height: 480 })
		onlineManager.setOnline(false)

		await renderRow()

		await vi.waitFor(() => expect(select()).toHaveTextContent('640 x 480'))
	})

	it('holds the select back and says why when the camera returns no options', async () => {
		await renderRow()

		expect(select()).toHaveAttribute('aria-disabled', 'true')
		expect(select()).not.toHaveAttribute('disabled')
		expect(select()).toHaveAccessibleDescription(
			expect.stringContaining('The camera returned no resolution options.')
		)

		await userEvent.click(select())
		expect(screen.queryByRole('listbox')).toBeNull()
		expect(select()).toHaveAttribute('aria-expanded', 'false')
	})

	it('holds Execute back with the same reason when the camera returns no options', async () => {
		await renderRow()

		expect(executeButton()).toBeDisabled()
		expect(executeButton()).not.toHaveAttribute('disabled')
		expect(executeButton()).not.toHaveAttribute('aria-busy')
		expect(executeButton()).toHaveAccessibleDescription(
			'The camera returned no resolution options.'
		)
	})

	it('leaves Reset available when the camera returns no options', async () => {
		await renderRow()

		expect(resetButton()).toBeEnabled()
	})

	it('opens on the first option the stream returns', async () => {
		stream.options.push({ width: 1280, height: 720 }, { width: 640, height: 480 })
		await renderRow()

		await vi.waitFor(() => {
			expect(select()).toHaveTextContent('1280 x 720')
		})
	})

	it('lists every option the stream returns', async () => {
		stream.options.push({ width: 1280, height: 720 }, { width: 640, height: 480 })
		await renderRow()
		await vi.waitFor(() => {
			expect(select()).toBeEnabled()
		})

		await userEvent.click(select())

		const options = await screen.findAllByRole('option')
		expect(options.map((option) => option.textContent?.trim())).toEqual(['1280 x 720', '640 x 480'])
	})

	it('sends the first option on Execute until another is picked', async () => {
		stream.options.push({ width: 1280, height: 720 }, { width: 640, height: 480 })
		await renderRow()
		await vi.waitFor(() => {
			expect(select()).toBeEnabled()
		})

		await userEvent.click(executeButton())

		await vi.waitFor(() => {
			expect(stream.setOptions).toHaveBeenCalledWith(resourceName, 1280, 720)
		})
	})

	it('sends the picked option on Execute', async () => {
		stream.options.push({ width: 1280, height: 720 }, { width: 640, height: 480 })
		await renderRow()
		await vi.waitFor(() => {
			expect(select()).toBeEnabled()
		})

		await userEvent.click(select())
		await userEvent.click(await screen.findByRole('option', { name: '640 x 480' }))

		await userEvent.click(executeButton())

		await vi.waitFor(() => {
			expect(stream.setOptions).toHaveBeenCalledWith(resourceName, 640, 480)
		})
	})

	it('returns the stream to its default resolution on Reset', async () => {
		await renderRow()

		await userEvent.click(resetButton())

		await vi.waitFor(() => {
			expect(stream.resetOptions).toHaveBeenCalledWith(resourceName)
		})
	})

	it('holds Reset and Execute back with the reason while a change is in flight', async () => {
		stream.options.push({ width: 1280, height: 720 })
		const pending = Promise.withResolvers<void>()
		stream.setOptions = vi.fn<(name: string, width: number, height: number) => Promise<void>>(
			() => pending.promise
		)

		await renderRow()
		await vi.waitFor(() => {
			expect(select()).toBeEnabled()
		})

		await userEvent.click(executeButton())

		await vi.waitFor(() => {
			expect(executeButton()).toBeDisabled()
		})

		expect(resetButton()).toBeDisabled()
		expect(executeButton()).toHaveAccessibleDescription(
			'Wait for the resolution change in flight to finish.'
		)

		pending.resolve()
	})

	it('drops a second Execute press while the first change is in flight', async () => {
		stream.options.push({ width: 1280, height: 720 })
		const pending = Promise.withResolvers<void>()
		stream.setOptions = vi.fn<(name: string, width: number, height: number) => Promise<void>>(
			() => pending.promise
		)

		await renderRow()
		await vi.waitFor(() => {
			expect(select()).toBeEnabled()
		})

		await userEvent.click(executeButton())
		await vi.waitFor(() => {
			expect(executeButton(), 'the first press is in flight').toBeDisabled()
		})

		await userEvent.click(executeButton())

		expect(stream.setOptions).toHaveBeenCalledTimes(1)
		pending.resolve()
	})
})
