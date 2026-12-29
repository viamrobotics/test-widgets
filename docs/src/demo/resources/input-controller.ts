import type { PartialMessage } from '@bufbuild/protobuf'
import type { InputControllerService } from '@viamrobotics/sdk/dist/gen/component/inputcontroller/v1/input_controller_connect'
import type { Event } from '@viamrobotics/sdk/dist/gen/component/inputcontroller/v1/input_controller_pb'

import { Code, ConnectError } from '@connectrpc/connect'

import { buildEventTime } from '../../../../src/lib/components/widgets/InputController/input-event-time'
import { defineDemoResource } from '../demo-resource'

/** The buttons of a standard gamepad. */
const BUTTON_CONTROLS = [
	'ButtonSouth',
	'ButtonEast',
	'ButtonWest',
	'ButtonNorth',
	'ButtonLT',
	'ButtonRT',
	'ButtonLThumb',
	'ButtonRThumb',
	'ButtonSelect',
	'ButtonStart',
	'ButtonMenu',
]

/** The axes of a standard gamepad: both sticks, both triggers, and the d-pad. */
const AXIS_CONTROLS = [
	'AbsoluteX',
	'AbsoluteY',
	'AbsoluteZ',
	'AbsoluteRX',
	'AbsoluteRY',
	'AbsoluteRZ',
	'AbsoluteHat0X',
	'AbsoluteHat0Y',
]

const BUTTON_REST_EVENT = 'ButtonRelease'
const AXIS_REST_EVENT = 'PositionChangeAbs'
const REST_VALUE = 0

function restEvents(timeMs: number): Map<string, PartialMessage<Event>> {
	const time = buildEventTime(timeMs)
	const atRest = (control: string, event: string): [string, PartialMessage<Event>] => [
		control,
		{ control, event, value: REST_VALUE, time },
	]
	return new Map([
		...BUTTON_CONTROLS.map((control) => atRest(control, BUTTON_REST_EVENT)),
		...AXIS_CONTROLS.map((control) => atRest(control, AXIS_REST_EVENT)),
	])
}

/**
 * The demo input controller, a standard gamepad that starts at rest. It keeps the last event of
 * each control, so a triggered event shows in the next read. It takes the name `webgamepad`, which
 * the web gamepad widget needs.
 */
export const demoResource = defineDemoResource<typeof InputControllerService>({
	type: 'component',
	subtype: 'input_controller',
	service: 'viam.component.inputcontroller.v1.InputControllerService',
	name: 'webgamepad',
	create: () => {
		const lastEvents = restEvents(Date.now())

		return {
			handlers: {
				getControls: () => ({ controls: [...lastEvents.keys()] }),
				getEvents: () => ({ events: [...lastEvents.values()] }),
				triggerEvent: ({ event }) => {
					if (event === undefined || event.control === '') {
						throw new ConnectError('the event needs a control', Code.InvalidArgument)
					}
					lastEvents.set(event.control, event)
					return {}
				},
			},
		}
	},
})
