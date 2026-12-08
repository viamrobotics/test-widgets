import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { collectEntries, readComponent } from '../widgets'

const LIB = fileURLToPath(new URL('../../../../src/lib/', import.meta.url))

describe('collectEntries over src/lib', () => {
	const loading = collectEntries(LIB, ['Motor'])

	it("lists Motor's members in export order with kebab-case ids", async () => {
		const entries = await loading

		expect(entries.map((entry) => [entry.id, entry.data.name, entry.data.order])).toEqual([
			['motor/quick-move', 'Motor.QuickMove', 0],
			['motor/move', 'Motor.Move', 1],
			['motor/set-power', 'Motor.SetPower', 2],
			['motor/set-rpm', 'Motor.SetRpm', 3],
			['motor/go-for', 'Motor.GoFor', 4],
			['motor/go-to', 'Motor.GoTo', 5],
			['motor/is-moving', 'Motor.IsMoving', 6],
			['motor/reset-zero-position', 'Motor.ResetZeroPosition', 7],
			['motor/get-position', 'Motor.GetPosition', 8],
			['motor/get-properties', 'Motor.GetProperties', 9],
			['motor/stop', 'Motor.Stop', 10],
			['motor/is-powered', 'Motor.IsPowered', 11],
		])
	})

	it('records the component file relative to lib', async () => {
		const goFor = (await loading).find((entry) => entry.id === 'motor/go-for')

		expect(goFor?.data.file).toBe('components/widgets/Motor/GoForView.svelte')
	})

	it('takes key, kind, and size from the resourceWidgets entry', async () => {
		const entries = await loading
		const catalogOf = (id: string) => {
			const data = entries.find((entry) => entry.id === id)?.data
			return { key: data?.key, kind: data?.kind, size: data?.size }
		}

		expect(catalogOf('motor/quick-move')).toEqual({
			key: 'quickMove',
			kind: 'control',
			size: { width: { min: 'xs', max: 'xs' }, height: 'sm' },
		})
		expect(catalogOf('motor/move')).toEqual({
			key: 'move',
			kind: 'control',
			size: { width: { min: '2xl', max: '2xl' }, height: 'md' },
		})
	})

	it("parses Motor.Move's maxRpm prop with its description", async () => {
		const move = (await loading).find((entry) => entry.id === 'motor/move')
		const maxRpm = move?.data.props.find((prop) => prop.name === 'maxRpm')

		expect(maxRpm?.type).toBe('number')
		expect(maxRpm?.optional).toBe(true)
		expect(maxRpm?.description.replace(/\s+/g, ' ')).toBe(
			"The most RPM a send may carry, from the gpio motor config's `max_rpm`, in revolutions per minute. The RPM field caps at it, and a value over it is flagged and not sent. Used only when finite and above 0."
		)
	})

	it('keeps the @component block as the entry doc', async () => {
		const move = (await loading).find((entry) => entry.id === 'motor/move')

		expect(move?.doc).toMatch(/^Moves the motor a set number of revolutions/)
	})

	it('loads every namespace without an include list, ids kebab-cased past acronyms', async () => {
		const ids = (await collectEntries(LIB)).map((entry) => entry.id)

		expect(ids.some((id) => id.startsWith('ml-model/'))).toBe(true)
		expect(ids).toContain('motor/go-for')
	})

	it('appends the commonWidgets widgets without an include list, named by their package export', async () => {
		const common = (await collectEntries(LIB)).filter(
			(entry) => entry.data.namespace === 'commonWidgets'
		)

		expect(
			common.map(({ id, data }) => [id, data.name, data.key, data.kind, data.file, data.order])
		).toEqual([
			[
				'common-widgets/do-command',
				'ResourceDoCommandWidget',
				'doCommand',
				'api',
				'components/widgets/DoCommand/ResourceDoCommand.svelte',
				0,
			],
			[
				'common-widgets/get-status',
				'ResourceGetStatusWidget',
				'getStatus',
				'api',
				'components/widgets/GetStatus/ResourceGetStatus.svelte',
				1,
			],
		])
	})
})

describe('readComponent given an imported props type', () => {
	it("resolves BoardPinEntry's relative BoardNameEntryProps import to its members", async () => {
		const parsed = await readComponent(LIB, 'components/widgets/Board/BoardPinEntry.svelte')

		expect(parsed.propsType).toBe('BoardNameEntryProps')
		expect(parsed.props.map((prop) => prop.name)).toEqual([
			'partID',
			'resourceName',
			'name',
			'refetchInterval',
			'polledQueries',
			'onremove',
			'onstatuschange',
		])
		expect(parsed.props.find((prop) => prop.name === 'name')?.description).toBe(
			'The pin, analog reader, or digital interrupt the row reads.'
		)
	})

	it("resolves ResourceDoCommand's #lib DoCommandWidgetProps import with its extends clause", async () => {
		const parsed = await readComponent(LIB, 'components/widgets/DoCommand/ResourceDoCommand.svelte')
		const input = parsed.props.find((prop) => prop.name === 'input')

		expect(parsed.propsType).toBe('DoCommandWidgetProps')
		expect(parsed.extends).toBe('ResourceWidgetProps')
		expect(input?.bindable).toBe(true)
		expect(input?.optional).toBe(true)
	})
})

describe('readComponent given a props type it cannot resolve', () => {
	let lib: string

	beforeEach(async () => {
		lib = await mkdtemp(join(tmpdir(), 'widget-namespace-'))
		await writeFile(join(lib, 'present-props.ts'), 'export type PresentProps = { name: string }\n')
	})

	afterEach(async () => {
		await rm(lib, { recursive: true, force: true })
	})

	const writeWidget = (script: string) =>
		writeFile(join(lib, 'Widget.svelte'), `<script lang="ts">\n${script}\n</script>\n`)

	it('throws naming the file and type when the imported module is missing', async () => {
		await writeWidget(
			"import type { MissingProps } from './missing-props'\nconst { name }: MissingProps = $props()"
		)

		await expect(readComponent(lib, 'Widget.svelte')).rejects.toThrow(
			/^Widget\.svelte: props type MissingProps .*missing-props/
		)
	})

	it('throws naming the file and type when the module declares no such interface', async () => {
		await writeWidget(
			"import type { PresentProps } from './present-props.js'\nconst { name }: PresentProps = $props()"
		)

		await expect(readComponent(lib, 'Widget.svelte')).rejects.toThrow(
			/^Widget\.svelte: props type PresentProps is not an interface in /
		)
	})

	it('throws naming the file and type when no import names the type', async () => {
		await writeWidget('const { name }: UnknownProps = $props()')

		await expect(readComponent(lib, 'Widget.svelte')).rejects.toThrow(
			'Widget.svelte: props type UnknownProps is neither declared nor imported'
		)
	})
})
