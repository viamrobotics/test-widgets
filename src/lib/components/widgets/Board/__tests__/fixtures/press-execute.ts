import userEvent from '@testing-library/user-event'
import { executeButton } from '#lib/components/__tests__/fixtures/locators.js'

/** Clicks the Execute button. */
export function pressExecute() {
	return userEvent.click(executeButton())
}
