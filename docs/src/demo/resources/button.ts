import type { ButtonService } from '@viamrobotics/sdk/dist/gen/component/button/v1/button_connect'

import { defineDemoResource } from '../demo-resource'

/** The demo button. A push has no effect to remember, so it answers empty and needs no timer. */
export const demoResource = defineDemoResource<typeof ButtonService>({
	type: 'component',
	subtype: 'button',
	service: 'viam.component.button.v1.ButtonService',
	create: () => ({
		handlers: {
			push: () => ({}),
		},
	}),
})
