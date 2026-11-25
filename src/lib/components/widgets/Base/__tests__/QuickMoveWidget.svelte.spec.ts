import { fireEvent, render, screen } from '@testing-library/svelte'
import userEvent from '@testing-library/user-event'
import { MachineConnectionEvent } from '@viamrobotics/sdk'
import InWidgetsProvider from '#lib/__tests__/__fixtures__/InWidgetsProvider.svelte'
import { renderInPane } from '#lib/components/__tests__/__fixtures__/render-in-pane.js'
import {
	mutationCall,
	mutationCalls,
	stageConnectionStatus,
} from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import { afterEach, describe, expect, it, vi } from 'vitest'

import Subject from '../QuickMoveWidget.svelte'
import Spin from '../SpinWidget.svelte'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const SECOND_ZERO_DELAY_MS = 50

const FORWARD = { x: 0, y: 0.5, z: 0 }
const LEFT = { x: 0, y: 0, z: 0.5 }
const ZERO = { x: 0, y: 0, z: 0 }

afterEach(() => {
	vi.useRealTimers()
})

const useFakeClock = () => {
	vi.useFakeTimers()
	return userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) })
}

const setPowerCalls = () =>
	mutationCalls()
		.filter(({ method }) => method === 'setPower')
		.map(({ args }) => args)

const firstSetPower = () => {
	const call = mutationCalls().find(({ method }) => method === 'setPower')
	if (!call) throw new Error('setPower was never called')
	return call
}

const settleAndFlush = async (call: ReturnType<typeof firstSetPower>) => {
	await call.resolve()
	await vi.advanceTimersByTimeAsync(0)
}

const toggle = () => screen.getByRole('button', { name: 'Keyboard control' })
const forwardPad = () => screen.getByRole('button', { name: 'Forward (W)' })

const engageKeyboard = async (user: ReturnType<typeof userEvent.setup>) => {
	await user.click(toggle())
}

const renderSubject = () =>
	render(InWidgetsProvider, {
		props: { component: Subject, props: { partID: 'test-part', resourceName: 'test-base' } },
	})

describe('Base QuickMove widget', () => {
	it('renders the Quick move section heading', () => {
		renderSubject()

		expect(screen.getByRole('heading', { name: 'Quick move' })).toBeInTheDocument()
	})

	it('sends setPower with positive linear y when Forward is pressed', async () => {
		const user = userEvent.setup()
		renderSubject()

		await user.pointer({ target: forwardPad(), keys: '[MouseLeft>]' })

		expect(mutationCall('setPower').args).toEqual([FORWARD, ZERO])
	})

	it('sends the base Stop when capture ends with a drive key held', async () => {
		const user = userEvent.setup()
		renderSubject()
		await engageKeyboard(user)
		await user.keyboard('{w>}')

		await user.keyboard('{Escape}')

		expect(mutationCall('stop').args).toEqual([])
	})

	it('sends the base Stop when the connection drops with a drive key held', async () => {
		const user = userEvent.setup()
		renderSubject()
		await engageKeyboard(user)
		await user.keyboard('{w>}')

		stageConnectionStatus(MachineConnectionEvent.DISCONNECTED)

		await vi.waitFor(() => {
			expect(mutationCall('stop').args).toEqual([])
		})
	})

	it('holds no keyboard capture while the part is disconnected', async () => {
		const user = userEvent.setup()
		stageConnectionStatus(MachineConnectionEvent.DISCONNECTED)
		renderSubject()

		await user.click(toggle())

		expect(toggle()).toHaveAttribute('aria-pressed', 'false')
	})

	it("shows the setPower error in the section's error indicator", async () => {
		const user = userEvent.setup()
		renderSubject()
		await user.pointer({ target: forwardPad(), keys: '[MouseLeft>]' })
		await mutationCall('setPower').reject(new Error('base refused quick setPower'))

		await fireEvent.focusIn(
			screen.getByRole('button', { name: 'Quick move: 1 error, copy to clipboard' })
		)

		expect(screen.getByText(/base refused quick setPower/iu)).toBeInTheDocument()
	})
})

describe('Base QuickMove widget while its own drive is in flight', () => {
	it('holds a changed drive back until the call settles', async () => {
		const user = userEvent.setup()
		renderSubject()
		await engageKeyboard(user)
		await user.keyboard('{w>}')

		await user.keyboard('{a>}')

		expect(setPowerCalls()).toEqual([[FORWARD, ZERO]])
	})

	it('sends the power held now once the call settles', async () => {
		const user = userEvent.setup()
		renderSubject()
		await engageKeyboard(user)
		await user.keyboard('{w>}')
		await user.keyboard('{a>}')

		await mutationCall('setPower').resolve()

		await vi.waitFor(() => {
			expect(setPowerCalls()).toEqual([
				[FORWARD, ZERO],
				[FORWARD, LEFT],
			])
		})
	})

	it('sends the remaining key alone when the other came up during the call', async () => {
		const user = userEvent.setup()
		renderSubject()
		await engageKeyboard(user)
		await user.keyboard('{w>}{a>}')
		await mutationCall('setPower').resolve()
		await vi.waitFor(() => {
			expect(setPowerCalls()).toEqual([
				[FORWARD, ZERO],
				[FORWARD, LEFT],
			])
		})
		await user.keyboard('{s>}')
		await user.keyboard('{/s}{/a}')

		await mutationCall('setPower').resolve()

		await vi.waitFor(() => {
			expect(setPowerCalls().at(-1)).toEqual([FORWARD, ZERO])
		})
	})

	it('sends the release zero and its repeat after everything came up during the call', async () => {
		const user = useFakeClock()
		renderSubject()
		await engageKeyboard(user)
		await user.keyboard('{w>}')
		await user.keyboard('{a>}')
		await user.keyboard('{/a}{/w}')

		await settleAndFlush(firstSetPower())
		await vi.advanceTimersByTimeAsync(SECOND_ZERO_DELAY_MS)

		expect(setPowerCalls().slice(1)).toEqual([
			[ZERO, ZERO],
			[ZERO, ZERO],
		])
	})

	it('sends no drive after Stop once the call settles', async () => {
		const user = useFakeClock()
		renderSubject()
		await engageKeyboard(user)
		await user.keyboard('{w>}')
		await user.keyboard('{a>}')
		await user.keyboard('{Escape}')

		await settleAndFlush(firstSetPower())

		expect(setPowerCalls()).toEqual([[FORWARD, ZERO]])
	})

	it('sends nothing more when the held power did not change', async () => {
		const user = useFakeClock()
		renderSubject()
		await engageKeyboard(user)
		await user.keyboard('{w>}')

		await settleAndFlush(firstSetPower())

		expect(setPowerCalls()).toHaveLength(1)
	})

	it('releases the group when the drive fails', async () => {
		const user = userEvent.setup()
		render(InWidgetsProvider, {
			props: {
				component: [Spin, Subject],
				props: { partID: 'test-part', resourceName: 'test-base' },
			},
		})
		await user.pointer({ target: forwardPad(), keys: '[MouseLeft>]' })
		expect(screen.getByRole('button', { name: /execute/iu }), 'Spin Execute').toBeDisabled()

		await mutationCall('setPower').reject(new Error('base offline'))

		await vi.waitFor(() => {
			expect(screen.getByRole('button', { name: /execute/iu }), 'Spin Execute').not.toBeDisabled()
		})
	})
})

describe('Base QuickMove widget while another base widget moves the base', () => {
	const renderWithSpin = () =>
		render(InWidgetsProvider, {
			props: {
				component: [Spin, Subject],
				props: { partID: 'test-part', resourceName: 'test-base' },
			},
		})

	it('reads its pads as disabled and sends no drive', async () => {
		const user = userEvent.setup()
		renderWithSpin()
		await user.click(screen.getByRole('button', { name: /execute/iu }))

		await user.pointer({ target: forwardPad(), keys: '[MouseLeft>]' })

		expect(forwardPad()).toBeDisabled()
		expect(setPowerCalls()).toEqual([])
	})

	it('enables its pads again once that call settles', async () => {
		const user = userEvent.setup()
		renderWithSpin()
		await user.click(screen.getByRole('button', { name: /execute/iu }))

		await mutationCall('spin').resolve()

		await vi.waitFor(() => {
			expect(forwardPad()).not.toHaveAttribute('aria-disabled')
		})
	})

	it('keeps its pads enabled while its own drive is in flight', async () => {
		const user = userEvent.setup()
		renderSubject()

		await user.pointer({ target: forwardPad(), keys: '[MouseLeft>]' })

		expect(forwardPad()).not.toHaveAttribute('aria-disabled')
	})

	it('sends the release zero while the other call is in flight', async () => {
		const user = userEvent.setup()
		renderWithSpin()
		await engageKeyboard(user)
		await user.keyboard('{w>}')
		await mutationCall('setPower').resolve()
		await fireEvent.click(screen.getByRole('button', { name: /execute/iu }))

		await user.keyboard('{/w}')

		expect(setPowerCalls().at(-1)).toEqual([ZERO, ZERO])
	})
})

describe('Base QuickMove widget in a 320 px pane', () => {
	it('does not scroll horizontally with the keyboard captured', async () => {
		const user = userEvent.setup()
		const { pane, root } = await renderInPane(Subject, { resourceName: 'test-base' })
		await engageKeyboard(user)

		await expect
			.poll(() => root.scrollWidth - root.clientWidth, { message: 'widget root overflow' })
			.toBeLessThanOrEqual(0)
		expect(pane.scrollWidth, 'pane').toBeLessThanOrEqual(pane.clientWidth)
	})
})
