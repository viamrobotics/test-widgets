import { Code, ConnectError } from '@connectrpc/connect'
import type { SwitchService } from '@viamrobotics/sdk/dist/gen/component/switch/v1/switch_connect'

import { defineDemoResource } from '../demo-resource'

/** The positions the demo switch offers, in index order. */
const POSITION_LABELS = ['Off', 'Low', 'High']

const INITIAL_POSITION = 0

/** The demo switch. It remembers the last position set and needs no timer. */
export const demoResource = defineDemoResource<typeof SwitchService>({
	type: 'component',
	subtype: 'switch',
	service: 'viam.component.switch.v1.SwitchService',
	create: () => {
		let position = INITIAL_POSITION

		return {
			handlers: {
				setPosition: (request) => {
					if (request.position >= POSITION_LABELS.length) {
						throw new ConnectError(
							`position ${request.position} is out of range`,
							Code.InvalidArgument
						)
					}
					position = request.position
					return {}
				},
				getPosition: () => ({ position }),
				getNumberOfPositions: () => ({
					numberOfPositions: POSITION_LABELS.length,
					labels: POSITION_LABELS,
				}),
			},
		}
	},
})
