import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { expect, test } from '@playwright/test'

const RESOURCES_DIRECTORY = join(import.meta.dirname, '../src/content/docs/resources')
const PAGE_FILE = 'index.mdx'
const DEMO_MARKER = '<DemoMachine'
const PAGE_BASE_PATH = '/test-widgets/resources'
const ERROR_INDICATOR_NAME = /, copy to clipboard$/u

interface LivePage {
	slug: string
	islandCount: number
}

function countOccurrences(text: string, needle: string): number {
	return text.split(needle).length - 1
}

function findLivePages(): LivePage[] {
	return readdirSync(RESOURCES_DIRECTORY, { withFileTypes: true })
		.filter((entry) => entry.isDirectory())
		.map((entry) => ({
			slug: entry.name,
			islandCount: countOccurrences(
				readFileSync(join(RESOURCES_DIRECTORY, entry.name, PAGE_FILE), 'utf8'),
				DEMO_MARKER
			),
		}))
		.filter((page) => page.islandCount > 0)
}

const livePages = findLivePages()

test('the docs content has live pages to smoke', () => {
	expect(livePages.length).toBeGreaterThan(0)
})

for (const { slug, islandCount } of livePages) {
	test(`${slug} page: every demo island renders its widgets without errors`, async ({ page }) => {
		const errors: string[] = []
		page.on('console', (message) => {
			if (message.type() === 'error') errors.push(message.text())
		})
		page.on('pageerror', (error) => {
			errors.push(error.message)
		})

		await page.goto(`${PAGE_BASE_PATH}/${slug}/`)

		const islands = page.locator('astro-island')
		await expect(islands).toHaveCount(islandCount)

		// A recipe draws a widget section, or only a map canvas when it has no section.
		for (const island of await islands.all()) {
			await expect(island.locator('section, canvas').first()).toBeVisible()
		}

		// Each section's first load marks its body aria-busy, so none left means every query has answered.
		await expect(page.locator('astro-island [aria-busy="true"]')).toHaveCount(0)

		await expect(page.getByRole('button', { name: ERROR_INDICATOR_NAME })).toHaveCount(0)
		expect(errors).toEqual([])
	})
}
