import { expect } from 'vitest'

/** Asserts `button` is held back by `HeldBack`: aria-disabled, not busy, and described by `reason`. */
export function expectHeldBack(button: HTMLElement, reason: string) {
	expect(button).toBeDisabled()
	expect(button).not.toHaveAttribute('disabled')
	expect(button).not.toHaveAttribute('aria-busy')
	expect(button).toHaveAccessibleDescription(reason)
}
