/**
 * What a jog's `send` rejects with when another move held the conflict group, so nothing was sent. Its
 * message is what the jogged row says, since the device never refused the jog.
 */
export class JogDroppedError extends Error {
	/** `device` names what was moving, such as "gripper". */
	constructor(device: string) {
		super(`Not sent. The ${device} was already moving.`)
		this.name = 'JogDroppedError'
	}
}
