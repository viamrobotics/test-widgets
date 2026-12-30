import { DiscoveryClient } from '@viamrobotics/sdk'
import { afterEach, describe, expect, it } from 'vitest'

import { groupDiscoveries } from '../../../../src/lib/components/widgets/Discovery/group-discoveries'
import { demoResourceName } from '../demo-identity'
import { createDemoMachine, type DemoMachine } from '../demo-machine'

const VARIANT_COUNT = 2

describe('demo discovery', () => {
	let machine: DemoMachine | undefined

	afterEach(() => {
		machine?.dispose()
		machine = undefined
	})

	it('finds exactly one resource in two variants', async () => {
		machine = createDemoMachine()
		const discovery = new DiscoveryClient(machine.client, demoResourceName('discovery'))

		const resources = groupDiscoveries(await discovery.discoverResources())

		const variantCounts = resources
			.map((resource) => resource.variants.length)
			.filter((count) => count > 1)
		expect(variantCounts).toEqual([VARIANT_COUNT])
	})
})
