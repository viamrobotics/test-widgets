/**
 * What a jog's `send` rejects with when another move held the conflict group, so nothing was sent.
 * The row then says the jog was not sent, since the device never refused it.
 */
export class JogDroppedError extends Error {
	constructor() {
		super('Another move was in flight, so the jog was not sent.')
		this.name = 'JogDroppedError'
	}
}

/** The status line of a dropped jog. `device` names what was moving, such as "gripper". */
export function describeDroppedJog(device: string) {
	return `Not sent, the ${device} was already moving`
}
