// Captured at import, before a spec stubs `AudioContext`, so the microphone's own context is never
// one the spec records or one a case makes throw.
const RealAudioContext = globalThis.AudioContext

/** The frames an `AudioContext` renders in one block. */
const RENDER_QUANTUM_FRAMES = 128

/**
 * Resolves once `context` has rendered a block into `destination`, through a silent probe that
 * ends one quantum after it starts. A source's `ended` event fires only after the render thread
 * has played past its stop time.
 */
const renderedOneQuantum = (context: AudioContext, destination: AudioNode) =>
	new Promise<void>((resolve) => {
		const probe = context.createConstantSource()
		probe.offset.value = 0
		probe.connect(destination)
		probe.addEventListener(
			'ended',
			() => {
				probe.disconnect()
				resolve()
			},
			{ once: true }
		)
		probe.start()
		probe.stop(context.currentTime + RENDER_QUANTUM_FRAMES / context.sampleRate)
	})

/**
 * Fake microphones for a `getUserMedia` spy: an oscillator into a `MediaStreamDestination` on a
 * second real `AudioContext`. `open` hands the stream back only once that context is running and
 * has rendered a block, so the track carries the tone from the moment the capture connects to it.
 */
export const createOscillatorMicrophones = () => {
	const contexts: AudioContext[] = []
	const streams: MediaStream[] = []
	const handedBack: Promise<MediaStream>[] = []

	const openReady = async () => {
		const context = new RealAudioContext()
		contexts.push(context)
		const oscillator = context.createOscillator()
		const destination = context.createMediaStreamDestination()
		oscillator.connect(destination)
		oscillator.start()
		streams.push(destination.stream)

		await context.resume()
		await renderedOneQuantum(context, destination)
		return destination.stream
	}

	const open = () => {
		const opening = openReady()
		handedBack.push(opening)
		return opening
	}

	/**
	 * Resolves once every microphone asked for so far has been handed back. The capture awaited
	 * each one before this was asked, so its own handling of the stream has run by then.
	 */
	const opened = async () => {
		await Promise.allSettled(handedBack)
	}

	/** Stops counting the microphones opened so far, for a case about a later press only. */
	const forget = () => {
		streams.length = 0
	}

	/** The `readyState` of every track in `streams`. */
	const trackStates = () =>
		streams.flatMap((stream) => stream.getTracks().map((track) => track.readyState))

	/** Closes every microphone's context and forgets them, for the next case. */
	const close = async () => {
		const live = contexts.splice(0).filter((context) => context.state !== 'closed')
		streams.length = 0
		handedBack.length = 0
		await Promise.all(live.map((context) => context.close()))
	}

	/** The stream of every microphone opened since the last `forget` or `close`. */
	const openedStreams: ReadonlyArray<MediaStream> = streams

	return { streams: openedStreams, open, opened, trackStates, forget, close }
}
