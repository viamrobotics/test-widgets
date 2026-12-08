import type { StandardGamepadEvent } from '../../standard-gamepad-event'

/** The callbacks the mocked scene was given, so a spec can play the gamepad. */
export const sceneHandlers: {
	onchange: (event: StandardGamepadEvent) => void
	onconnectionchange: (connected: boolean) => void
} = {
	onchange: () => undefined,
	onconnectionchange: () => undefined,
}
