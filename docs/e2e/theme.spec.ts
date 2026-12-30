import { expect, test } from '@playwright/test'

const THEMES = [
	{ siteTheme: 'dark', systemTheme: 'light' },
	{ siteTheme: 'light', systemTheme: 'dark' },
] as const

for (const { siteTheme, systemTheme } of THEMES) {
	test(`live previews follow the site's ${siteTheme} theme on a ${systemTheme} system`, async ({
		page,
	}) => {
		await page.emulateMedia({ colorScheme: systemTheme })
		await page.goto('/test-widgets/resources/motor/')
		// The site starts on the system's theme, so one press picks the other. The theme button has no
		// accessible name, and it comes last in the header.
		await page.locator('header').getByRole('button').last().click()
		await expect(page.locator('html')).toHaveAttribute('data-theme', siteTheme)

		const heading = page.locator('astro-island').first().getByRole('heading').first()
		await expect(heading).toBeVisible()

		// Read as pixels, since a token's color can come back in any CSS color format.
		const readLightness = async () =>
			heading.evaluate((element) => {
				const context = new OffscreenCanvas(1, 1).getContext('2d')
				if (context === null) throw new Error('This browser has no 2D canvas.')
				context.fillStyle = getComputedStyle(element).color
				context.fillRect(0, 0, 1, 1)
				const [red = 0, green = 0, blue = 0] = context.getImageData(0, 0, 1, 1).data
				return (red + green + blue) / (3 * 255)
			})
		if (siteTheme === 'dark') await expect.poll(readLightness).toBeGreaterThan(0.6)
		else await expect.poll(readLightness).toBeLessThan(0.4)
	})
}
