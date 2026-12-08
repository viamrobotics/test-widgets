import { CameraClient } from '@viamrobotics/sdk'
import {
	createResourceClient,
	createResourceQuery,
	createStreamClient,
} from '@viamrobotics/svelte-sdk'
import { toError } from '#lib/to-error.js'
import { getContext, setContext } from 'svelte'

const PIP_KEY = Symbol('pip-context')

/** A camera that picture-in-picture can open its own feed for. */
export interface PipCamera {
	partID: string
	resourceName: string
}

interface PipContext {
	error: Error | undefined

	readyState: 'inactive' | 'loading' | 'active'

	key: string | undefined

	// Starts or stops PiP for `key`. It plays the stream registered under `key`. With none, it opens
	// `camera`'s own feed.
	toggle: (key: string, camera?: PipCamera) => Promise<void>

	setRate: (rate: 'live' | number | false) => void

	// Registers a stream PiP plays for `key`. `null` removes it.
	setStream: (key: string, stream: MediaStream | null) => void
}

interface PipMedia {
	video: HTMLVideoElement
	canvas: HTMLCanvasElement
	canvasStream: MediaStream
	img: HTMLImageElement
}

/** The pip key of a camera's feed, unique across parts. */
export function cameraPipKey({ partID, resourceName }: PipCamera): string {
	return JSON.stringify(['camera', partID, resourceName])
}

/**
 * Mounts the page's one picture-in-picture player. `WidgetsProvider` calls it during setup. Its
 * media elements are made on mount, so the call is safe where there is no `document`.
 */
export function providePip(): PipContext {
	const externalStreams = new Map<string, MediaStream>()
	let externalStreamVersion = $state(0)

	let media = $state.raw<PipMedia>()
	let error = $state<Error>()
	let readyState = $state<'inactive' | 'loading' | 'active'>('inactive')
	let rate = $state<'live' | number | false>('live')
	let activeKey = $state<string>()
	let activeCamera = $state.raw<PipCamera>()

	const externalStream = $derived.by(() => {
		void externalStreamVersion
		return activeKey ? externalStreams.get(activeKey) : undefined
	})

	const needsOwnedStream = $derived(activeCamera !== undefined && !externalStream)

	const cameraClient = $derived(
		needsOwnedStream
			? createResourceClient(
					CameraClient,
					() => activeCamera?.partID ?? '',
					() => activeCamera?.resourceName ?? ''
				)
			: undefined
	)

	const streamClient = $derived(
		needsOwnedStream
			? createStreamClient(
					() => activeCamera?.partID ?? '',
					() => activeCamera?.resourceName ?? ''
				)
			: undefined
	)

	const imageQuery = $derived(
		cameraClient?.current
			? createResourceQuery(cameraClient, 'getImages', () => ({
					enabled: rate !== 'live',
					refetchInterval: typeof rate === 'number' ? rate : false,
					refetchIntervalInBackground: activeCamera?.resourceName === cameraClient?.current?.name,
				}))
			: undefined
	)

	const ownedMediaStream = $derived<MediaStream | null>(
		needsOwnedStream
			? ((rate === 'live' ? streamClient?.mediaStream : media?.canvasStream) ?? null)
			: null
	)

	const playbackStream = $derived(externalStream ?? ownedMediaStream)

	function clearActive() {
		readyState = 'inactive'
		activeKey = undefined
		activeCamera = undefined
	}

	function setStream(key: string, stream: MediaStream | null) {
		if (stream) {
			externalStreams.set(key, stream)
		} else {
			externalStreams.delete(key)
		}

		externalStreamVersion++
	}

	$effect(() => {
		const next = createPipMedia()
		document.body.append(next.video)
		media = next

		function onleavepictureinpicture() {
			clearActive()
			error = undefined
		}

		next.video.addEventListener('leavepictureinpicture', onleavepictureinpicture)

		return () => {
			next.video.removeEventListener('leavepictureinpicture', onleavepictureinpicture)
			next.video.remove()
			media = undefined
		}
	})

	$effect(() => {
		if (!media) return
		const { video } = media
		video.srcObject = playbackStream

		return () => {
			video.srcObject = null
		}
	})

	$effect(() => {
		const currentRate = rate

		if (!media || !needsOwnedStream || currentRate === 'live') return

		const image = imageQuery?.data?.images[0]

		if (!image) return

		const { canvas, img } = media

		if (img.src) URL.revokeObjectURL(img.src)

		img.src = URL.createObjectURL(
			new Blob([new Uint8Array(image.image)], {
				type: image.mimeType || 'image/jpeg',
			})
		)

		function drawImage() {
			canvas.width = img.naturalWidth
			canvas.height = img.naturalHeight
			canvas.getContext('2d')?.drawImage(img, 0, 0)
		}

		img.addEventListener('load', drawImage)

		return () => {
			if (img.src) URL.revokeObjectURL(img.src)
			img.removeEventListener('load', drawImage)
		}
	})

	async function toggle(key: string, camera?: PipCamera) {
		if (!media) return
		const { video } = media

		if (activeKey === key && document.pictureInPictureElement === video) {
			try {
				await document.exitPictureInPicture()
				clearActive()
				error = undefined
			} catch (nextError) {
				error = toError(nextError)
			}

			return
		}

		activeKey = key
		activeCamera = camera
		readyState = 'loading'

		try {
			video.srcObject = playbackStream

			// Wait for the stream's metadata to load before requesting PiP,
			// otherwise the browser throws InvalidStateError.
			if (video.readyState < 1 /* HAVE_METADATA */) {
				await new Promise<void>((resolve) => {
					video.addEventListener('loadedmetadata', () => resolve(), { once: true })
				})
			}

			await video.requestPictureInPicture()
			readyState = 'active'
			error = undefined
		} catch (nextError) {
			clearActive()
			error = toError(nextError)
		}
	}

	const context: PipContext = {
		get error() {
			return error
		},
		get readyState() {
			return readyState
		},

		get key() {
			return activeKey
		},

		toggle,

		setStream,

		setRate(newRate) {
			rate = newRate
		},
	}

	setContext(PIP_KEY, context)

	return context
}

/**
 * The page's picture-in-picture player. Call it during component setup.
 *
 * @throws When no `WidgetsProvider` sits above the caller.
 */
export function usePip(): PipContext {
	const context = getContext<PipContext | undefined>(PIP_KEY)
	if (!context) {
		throw new Error(
			'Picture-in-picture needs a <WidgetsProvider> above it. Wrap the page once in <WidgetsProvider>, imported from @viamrobotics/test-widgets.'
		)
	}

	return context
}

function createPipMedia(): PipMedia {
	const video = document.createElement('video')
	video.muted = true
	video.autoplay = true
	video.controls = false
	video.playsInline = true
	video.ariaHidden = 'true'
	video.style = 'position:fixed; right: 0; bottom: 0; height: 1px; width: 1px; opacity: 0.01;'

	const canvas = document.createElement('canvas')

	return { video, canvas, canvasStream: canvas.captureStream(), img: document.createElement('img') }
}
