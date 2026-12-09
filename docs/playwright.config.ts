import { defineConfig, devices } from '@playwright/test'

const PORT = 4321

export default defineConfig({
	testDir: 'e2e',
	workers: 1,
	reporter: 'list',
	outputDir: 'test-results',
	use: {
		baseURL: `http://localhost:${PORT}`,
	},
	projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
	// `astro preview` daemonizes and exits, so Playwright serves `dist-e2e/`, built apart from `dist/` so a concurrent `pnpm build` cannot clobber it, with a process it can stop.
	webServer: {
		command: 'pnpm exec astro build --outDir dist-e2e && node e2e/serve-dist.mjs',
		url: `http://localhost:${PORT}/test-widgets/resources/motor/`,
		env: { PORT: String(PORT) },
		reuseExistingServer: false,
		timeout: 300_000,
	},
})
