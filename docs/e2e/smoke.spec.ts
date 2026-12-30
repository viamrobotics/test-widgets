import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { expect, type Page, test } from '@playwright/test'

const RESOURCES_DIRECTORY = join(import.meta.dirname, '../src/content/docs/resources')
const PAGE_FILE = 'index.mdx'
const DEMO_MARKER = '<DemoMachine'
const PAGE_BASE_PATH = '/test-widgets/resources'
const ERROR_INDICATOR_NAME = /, copy to clipboard$/u

/** The width of the demo camera's video and of the demo vision service's image, in pixels. */
const DEMO_FRAME_WIDTH = 640

declare global {
	interface Window {
		/** Reports a started sound to the spec, once `recordSounds` has run. */
		recordSound: (source: string) => void
	}
}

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

/** Records each sound the page starts, by what started it. Call it before the page loads. */
async function recordSounds(page: Page): Promise<string[]> {
	const sounds: string[] = []
	await page.exposeFunction('recordSound', (source: string) => sounds.push(source))
	await page.addInitScript(() => {
		const play = HTMLMediaElement.prototype.play
		HTMLMediaElement.prototype.play = function () {
			window.recordSound('media element')
			return play.call(this)
		}
		window.AudioContext = class extends AudioContext {
			constructor(options?: AudioContextOptions) {
				super(options)
				window.recordSound('audio context')
			}
		}
	})
	return sounds
}

/** Waits for each video to present two frames, so a video stuck on its first never passes. */
async function expectVideosToPlay(page: Page, videoCount: number): Promise<void> {
	const videos = page.locator('astro-island video')
	await expect(videos).toHaveCount(videoCount)

	for (const video of await videos.all()) {
		await video.scrollIntoViewIfNeeded()
		const frameWidth = await video.evaluate(
			(element: HTMLVideoElement) =>
				new Promise<number>((resolve) => {
					element.requestVideoFrameCallback(() => {
						element.requestVideoFrameCallback((_now, { width }) => resolve(width))
					})
				})
		)
		expect(frameWidth).toBe(DEMO_FRAME_WIDTH)
	}
}

/** Waits until every demo island has drawn its widgets and every query on the page has answered. */
async function expectIslandsToSettle(page: Page, islandCount: number): Promise<void> {
	const islands = page.locator('astro-island')
	await expect(islands).toHaveCount(islandCount)

	// A recipe draws a widget section, or only a map canvas or a video when it has no section.
	for (const island of await islands.all()) {
		await expect(island.locator('section, canvas, video').first()).toBeVisible()
	}

	// Each section's first load marks its body aria-busy, so none left means every query has answered.
	await expect(page.locator('astro-island [aria-busy="true"]')).toHaveCount(0)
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

		await expectIslandsToSettle(page, islandCount)

		await expect(page.getByRole('button', { name: ERROR_INDICATOR_NAME })).toHaveCount(0)
		expect(errors).toEqual([])
	})
}

test('camera page: the live feed and the stream receive frames without a click', async ({
	page,
}) => {
	await page.goto(`${PAGE_BASE_PATH}/camera/`)

	await expectVideosToPlay(page, 2)
})

test('vision page: the overlay feed draws the captured image without a click', async ({ page }) => {
	await page.goto(`${PAGE_BASE_PATH}/vision/`)

	const image = page.locator('astro-island img').first()
	await expect
		.poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth))
		.toBe(DEMO_FRAME_WIDTH)
})

const audioPages = livePages.filter(({ slug }) => slug.startsWith('audio-'))

for (const { slug, islandCount } of audioPages) {
	test(`${slug} page: nothing sounds until a click`, async ({ page }) => {
		const sounds = await recordSounds(page)

		await page.goto(`${PAGE_BASE_PATH}/${slug}/`)
		await expectIslandsToSettle(page, islandCount)

		expect(sounds).toEqual([])
	})
}
