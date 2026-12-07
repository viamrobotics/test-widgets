import userEvent from '@testing-library/user-event'
import { onTestFinished, vi } from 'vitest'

/** Fakes setTimeout and clearTimeout until the test finishes, and returns a user event driven by the fake clock. */
export function useFakeClock() {
	vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
	onTestFinished(() => {
		vi.useRealTimers()
	})

	return userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
}
