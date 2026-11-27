import adapter from '@sveltejs/adapter-static'
import { sveltekit } from '@sveltejs/kit/vite'
import tailwindcss from '@tailwindcss/vite'
import { svelteTesting } from '@testing-library/svelte/vite'
import { playwright } from '@vitest/browser-playwright'
import devtoolsJson from 'vite-plugin-devtools-json'
import { defineConfig } from 'vitest/config'

const isCI = Boolean(process.env.CI)

const isRootRelative = (value: string): value is `/${string}` => value.startsWith('/')

/** Reads `BASE_PATH`, which SvelteKit requires to be empty or to start with `/`. */
const readBasePath = (): '' | `/${string}` => {
	const basePath = process.env.BASE_PATH ?? ''
	if (basePath === '' || isRootRelative(basePath)) return basePath
	throw new Error(`BASE_PATH must be empty or start with "/", got "${basePath}"`)
}

/**
 * Specs that create a WebGL context (threlte, three.js, maplibre), found by a probe run that
 * logged each `getContext('webgl*')` call. They run one file at a time in their own project,
 * because parallel files contend for the GPU and time out.
 */
const WEBGL_SPECS = [
	'src/lib/__tests__/resource-widgets-class-floor.svelte.spec.ts',
	'src/lib/components/Slam/map2d/__tests__/MotionPath.svelte.spec.ts',
	'src/lib/components/Slam/map2d/hooks/use-raycast-click/__tests__/use-raycast-click.svelte.spec.ts',
	'src/lib/components/widgets/Camera/__tests__/CameraControls.svelte.spec.ts',
	'src/lib/components/widgets/Camera/__tests__/GetPointCloudWidget.svelte.spec.ts',
	'src/lib/components/widgets/Camera/__tests__/LiveThreeSixtyCameraView.svelte.spec.ts',
	'src/lib/components/widgets/Camera/__tests__/PanoSphereScene.svelte.spec.ts',
	'src/lib/components/widgets/Camera/__tests__/ThreeSixtyCameraView.svelte.spec.ts',
	'src/lib/components/widgets/InputController/__tests__/Webgamepad.svelte.spec.ts',
	'src/lib/components/widgets/MovementSensor/__tests__/PositionMapRealMap.svelte.spec.ts',
	'src/lib/components/widgets/PCD/__tests__/PCDWidget.svelte.spec.ts',
	'src/lib/components/widgets/PCD/__tests__/pcd-pane-resize.svelte.spec.ts',
	'src/lib/components/widgets/Slam/__tests__/slam-map-legend.svelte.spec.ts',
	'src/lib/components/widgets/Vision/__tests__/Detection.svelte.spec.ts',
	'src/lib/components/widgets/Vision/__tests__/GetObjectPointCloudsWidget.svelte.spec.ts',
	'src/lib/components/widgets/Vision/__tests__/ObjectPointClouds.svelte.spec.ts',
	'src/lib/components/widgets/Vision/__tests__/Scene.spec.ts',
	'src/lib/components/widgets/Vision/__tests__/VisionServiceControls.svelte.spec.ts',
]

export default defineConfig({
	server: {
		port: 6173,
	},
	resolve: {
		// three is a peer of this package and of the visualizer. Two copies break `instanceof`.
		dedupe: ['three'],
	},
	plugins: [
		{
			name: 'fix-prime-core-theme',
			enforce: 'pre',
			transform(code, id) {
				if (!id.includes('prime-core')) return
				if (!code.includes('theme(')) return
				return code
					.replaceAll('theme(borderColor.light)', '#e4e4e6')
					.replaceAll(
						'theme(fontFamily.public-sans)',
						"'Public Sans Variable', 'Public Sans', sans-serif"
					)
					.replaceAll('theme(backgroundColor.light)', '#f7f7f8')
					.replaceAll('theme(backgroundColor.ghost-light)', 'rgba(0, 0, 0, 0.04)')
			},
		},
		tailwindcss(),
		sveltekit({
			dynamicCompileOptions: ({ filename }) =>
				filename.includes('node_modules') ? undefined : { runes: true },
			adapter: adapter({ fallback: 'index.html' }),
			paths: {
				// SvelteKit requires no trailing slash here. The pr-preview workflow sets
				// /test-widgets/pr-preview/pr-<N> so the static build resolves under that subpath.
				base: readBasePath(),
			},
		}),
		svelteTesting({
			// disable browser resolution condition
			resolveBrowser: false,
		}),
		devtoolsJson(),
	],
	test: {
		mockReset: true,
		restoreMocks: true,
		unstubGlobals: true,
		reporters: isCI ? ['dot', 'github-actions'] : ['default'],
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'client',
					browser: {
						enabled: true,
						provider: playwright(),
						instances: [{ browser: 'chromium', headless: true }],
					},
					include: ['src/**/*.svelte.spec.ts', 'src/**/*.spec.ts'],
					exclude: WEBGL_SPECS,
				},
			},
			{
				extends: './vite.config.ts',
				test: {
					name: 'webgl',
					browser: {
						enabled: true,
						provider: playwright(),
						instances: [{ browser: 'chromium', headless: true }],
					},
					include: WEBGL_SPECS,
					fileParallelism: false,
				},
			},
		],
	},
})
