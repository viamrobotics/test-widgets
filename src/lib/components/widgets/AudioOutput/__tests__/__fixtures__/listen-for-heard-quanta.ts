import { vi } from 'vitest'

const RealAudioWorkletNode = globalThis.AudioWorkletNode

interface HeardCapture {
	peak: number
	heard: PromiseWithResolvers<void>
}

/**
 * Stubs `AudioWorkletNode` with the real node plus one more listener on its port, so a case can
 * wait on what the capture worklet actually posted. `heardIn(context)` resolves once the worklet
 * in `context` has posted a quantum whose peak passes `minimumPeak`. The extra listener is added
 * before the capture's own, so it resolves on the message after that heard one: by then the
 * capture's listener has already kept the heard quantum. `peakIn(context)` is the loudest sample
 * that worklet has posted so far.
 */
export const listenForHeardQuanta = (minimumPeak = 0) => {
	const captures = new Map<BaseAudioContext, HeardCapture>()

	const captureIn = (context: BaseAudioContext) => {
		const known = captures.get(context)
		if (known !== undefined) return known
		const capture: HeardCapture = { peak: 0, heard: Promise.withResolvers<void>() }
		captures.set(context, capture)
		return capture
	}

	class ListenedAudioWorkletNode extends RealAudioWorkletNode {
		constructor(context: BaseAudioContext, name: string, options?: AudioWorkletNodeOptions) {
			super(context, name, options)
			const capture = captureIn(context)
			this.port.addEventListener('message', (event: MessageEvent<unknown>) => {
				if (capture.peak > minimumPeak) capture.heard.resolve()
				if (!(event.data instanceof Float32Array)) return
				for (const sample of event.data) capture.peak = Math.max(capture.peak, Math.abs(sample))
			})
		}
	}

	vi.stubGlobal('AudioWorkletNode', ListenedAudioWorkletNode)

	return {
		heardIn: (context: BaseAudioContext) => captureIn(context).heard.promise,
		peakIn: (context: BaseAudioContext) => captureIn(context).peak,
	}
}
