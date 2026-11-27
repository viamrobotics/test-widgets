import { render, screen } from '@testing-library/svelte'
import { ResourceName, RobotClient, Struct } from '@viamrobotics/sdk'
import { stubRobotClient } from '#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js'
import CustomControl from '#lib/components/widgets/CustomControl/CustomControl.svelte'
import { describe, expect, it, vi } from 'vitest'

import { createDefaultArtifact } from '../default-artifact'

vi.mock(
	'@viamrobotics/svelte-sdk',
	() => import('#lib/components/__tests__/__fixtures__/svelte-sdk-fake.svelte.js')
)

const readResourceLiteral = (artifact: string) => {
	const line = artifact.split('\n').find((candidate) => candidate.includes('const resource = '))
	return line?.trim().replace('const resource = ', '')
}

const countClosingScriptTags = (artifact: string) => artifact.match(/<\/script/giu)?.length ?? 0

describe('createDefaultArtifact', () => {
	it.each([
		{ description: 'a plain name', name: 'my-sensor' },
		{ description: 'quotes', name: `a"b'c` },
		{ description: 'a closing script tag', name: 'a</script><img src=x>' },
		{ description: 'an uppercase closing script tag', name: 'a</SCRIPT><img src=x>' },
		{ description: 'an HTML comment opener', name: 'a<!--b' },
		{ description: 'a line separator', name: 'a b' },
	])('writes a literal that parses back to the name for $description', ({ name }) => {
		const literal = readResourceLiteral(createDefaultArtifact(name))

		expect(JSON.parse(literal ?? '')).toBe(name)
	})

	it.each([
		{ description: 'a closing script tag', name: 'a</script><img src=x>' },
		{ description: 'an uppercase closing script tag', name: 'a</SCRIPT><img src=x>' },
		{ description: 'an HTML comment opener', name: 'a<!--b' },
	])('cannot let a name holding $description end the inline script', ({ name }) => {
		const artifact = createDefaultArtifact(name)

		expect(countClosingScriptTags(artifact), 'closing script tags in the artifact').toBe(1)
		expect(readResourceLiteral(artifact)).not.toContain('<')
	})
})

describe('the default artifact in a custom control', () => {
	it('connects, asks the resource for readings, and sizes the frame to its report', async () => {
		const requestedNames: string[] = []
		const robot = Object.assign(new RobotClient(), {
			createServiceClient: () => ({
				getReadings: ({ name }: { name: string }) => {
					requestedNames.push(name)
					return { readings: Struct.fromJson({ temperature: 21.5 }).fields }
				},
			}),
			resourceNames: () =>
				Promise.resolve([
					new ResourceName({
						namespace: 'rdk',
						type: 'component',
						subtype: 'sensor',
						name: 'my-sensor',
					}),
				]),
		})
		stubRobotClient(robot)
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)

		render(CustomControl, {
			partID: 'part-id',
			resourceName: 'my-sensor',
			html: createDefaultArtifact('my-sensor'),
		})

		await expect.poll(() => requestedNames).toContain('my-sensor')
		await expect
			.poll(() => screen.getByTitle(/custom control for my-sensor/iu).style.height)
			.toMatch(/^\d+(\.\d+)?px$/u)
		expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
		// The SDK warns once when a size message arrives without a width, and 0.5.0 rejects it.
		expect(warn).not.toHaveBeenCalledWith(expect.stringContaining('without a width'))
		warn.mockRestore()
	})
})
