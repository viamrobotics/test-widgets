import { expect, test } from '@playwright/test'

test('motor page: SetPower makes the demo motor report moving', async ({ page }) => {
	const errors: string[] = []
	page.on('console', (message) => {
		if (message.type() === 'error') errors.push(message.text())
	})
	page.on('pageerror', (error) => {
		errors.push(error.message)
	})

	await page.goto('/test-widgets/resources/motor/')

	// The Test card is the first live demo on the page.
	const testCard = page.locator('astro-island').first()
	const isMoving = testCard
		.locator('section')
		.filter({ has: page.getByRole('heading', { name: /IsMoving/u }) })
		.first()
	const setPower = testCard
		.locator('section')
		.filter({ has: page.getByRole('heading', { name: /SetPower/u }) })
		.first()

	// The section's second status is an empty live region for screen readers.
	const state = isMoving.getByRole('status').filter({ hasText: /\S/u })
	await expect(state).toHaveText('Idle')

	await setPower.getByRole('spinbutton', { name: 'Power' }).fill('0.5')
	await setPower.getByRole('button', { name: 'Set power' }).click()

	await expect(state).toHaveText('Moving')

	expect(errors).toEqual([])
})
