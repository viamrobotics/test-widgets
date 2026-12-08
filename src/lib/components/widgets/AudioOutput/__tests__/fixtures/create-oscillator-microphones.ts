// Captured at import, before a spec stubs `AudioContext`, so the microphone's own context is never
// one the spec records or one a case makes throw.
const RealAudioContext = globalThis.AudioContext

// Frames an AudioContext renders per block.
const RENDER_QUANTUM_FRAMES = 128

/**
 * Fake microphones for a `getUserMedia` spy: an oscillator into a `MediaStreamDestination` on a
 * second real `AudioContext`. `open` hands the stream back only once that context is running and
 * has rendered a block, so the track carries the tone from the moment the capture connects to it.
 */
export function createOscillatorMicrophones() {
	const contexts: AudioContext[] = []
	const streams: MediaStream[] = []
	const handedBack: Promise<MediaStream>[] = []

	async function openReady() {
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

	function open() {
		const opening = openReady()
		handedBack.push(opening)
		return opening
	}

	// Resolves once every microphone asked for so far has been handed back.
	async function opened() {
		await Promise.allSettled(handedBack)
	}

	function forget() {
		streams.length = 0
	}

	function trackStates() {
		const states: MediaStreamTrack['readyState'][] = []
		for (const stream of streams) {
			for (const track of stream.getTracks()) {
				states.push(track.readyState)
			}
		}

		return states
	}

	async function close() {
		const live = contexts.splice(0).filter((context) => context.state !== 'closed')
		streams.length = 0
		handedBack.length = 0
		await Promise.all(live.map((context) => context.close()))
	}

	const openedStreams: ReadonlyArray<MediaStream> = streams

	return { streams: openedStreams, open, opened, trackStates, forget, close }
}

// Plays a silent probe that stops one quantum after it starts. A source's ended event fires only after the render thread has played past its stop time.
function renderedOneQuantum(context: AudioContext, destination: AudioNode) {
	return new Promise<void>((resolve) => {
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
}
