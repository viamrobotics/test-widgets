import type { RobotClient } from '@viamrobotics/sdk'

import { createHost, type GuestLayout, type Host } from '@viamrobotics/post-message-sdk/host'

import { boundGuestLayout } from './bound-guest-layout'

interface Options {
	getRobot: () => RobotClient | undefined
	getIframe: () => HTMLIFrameElement | undefined
	resourceName: () => string
	onHeight: (px: number) => void
	// Called once per connect with the guest's layout, already bounded by boundGuestLayout.
	onLayout: (layout: GuestLayout) => void
}

// A guest built on SDK 0.3.0 or older reports no width, and SDK 0.4.1 passes that on.
interface ReportedSize {
	height: number
	width?: number
}

interface ControlHost {
	// Does nothing until the iframe and the robot both exist. Throws if the iframe has no contentWindow.
	start: () => void
	// Safe to call when no host is running.
	stop: () => void
}

/**
 * Builds the host's `onSize` handler, which passes the reported height to `onHeight`. The width
 * never gates the height, a negative height is clamped to 0, and a non-finite height is dropped.
 */
export function createSizeHandler(onHeight: (px: number) => void) {
	return ({ height }: ReportedSize) => {
		// A non-finite value would reach the iframe's style as invalid CSS, which the browser
		// drops, snapping the frame back to its class height.
		if (!Number.isFinite(height)) return
		onHeight(Math.max(0, height))
	}
}

export function createControlHost({
	getRobot,
	getIframe,
	resourceName,
	onHeight,
	onLayout,
}: Options): ControlHost {
	let host: Host | undefined

	function stop() {
		host?.destroy()
		host = undefined
	}

	function start() {
		stop()

		const robot = getRobot()
		const iframe = getIframe()
		if (!robot || !iframe) return

		host = createHost(robot, iframe, {
			// Names the resource in the handshake so the guest's default client targets it.
			resourceName: resourceName(),
			onSize: createSizeHandler(onHeight),
			allow: ({ resource }) => resource === resourceName(),
			onLayout: (layout) => onLayout(boundGuestLayout(layout)),
		})
	}

	return { start, stop }
}
