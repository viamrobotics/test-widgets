<script
	module
	lang="ts"
>
	// prime-ui's `Popover.Content` hands its other props to the bits-ui content, which takes `forceMount`.
	// The parts keep their state while the panel is closed: the fit, a reported error, an open dialog.
	const KEEP_PARTS_MOUNTED = { forceMount: true }

	const OPTIONS_CORNER_CLASSES = {
		'bottom-right': 'right-2 bottom-2',
		'bottom-left': 'bottom-2 left-2',
	}

	type FocusHolder = 'frame' | 'options' | undefined
</script>

<script lang="ts">
	import type { Snippet } from 'svelte'

	import { mdiDotsVertical, mdiPlayCircleOutline } from '@mdi/js'
	import { Icon, Popover } from '@viamrobotics/prime-ui'

	import type { MediaFitState } from './media-fit.svelte'

	import { type MediaFit, OBJECT_FIT_CLASSES } from './media-fit'
	import { provideMediaFrame } from './media-frame-context'

	/**
	 * Draws the media box, the splash, and an options button over a bottom corner of the media.
	 * The button opens a panel that holds `source` and `children`, and the parts go in `children`.
	 */
	interface Props {
		/** Names the frame's group, such as the host section's heading. The options button reads `{label} options`. */
		label: string
		/** CSS `aspect-ratio` of the media box. */
		aspectRatio?: string
		/** With `onstart` set, `false` shows the splash. */
		running?: boolean
		startLabel?: string
		fps?: number
		media: Snippet
		/** Drawn over the media, inside its bounds. The `optionsCorner` holds the options button. */
		overlay?: Snippet
		/**
		 * The corner of the media the options button sits in. `bottom-left` is for media that draws its
		 * own controls in the bottom right, such as the visualizer's view gizmo, and it takes the fps
		 * badge's corner, so such a host passes no `fps`.
		 */
		optionsCorner?: keyof typeof OPTIONS_CORNER_CLASSES
		/**
		 * Why a started frame has nothing to capture yet, as a sentence. It holds back Screenshot,
		 * picture-in-picture, and Add to dataset. The splash's own reason comes first.
		 */
		emptyReason?: string
		/** Picks what the media shows, such as a camera. Drawn first in the options panel. */
		source?: Snippet
		/**
		 * The options panel's rows: `MediaFrame.Actions` with the fit, `MediaFrame.Options`, the host's
		 * own controls, then its poll control. They stay mounted while the panel is closed.
		 */
		children?: Snippet
		onstart?: () => void
	}

	const {
		label,
		media,
		aspectRatio = '16 / 9',
		overlay,
		running = true,
		onstart,
		startLabel = 'Start feed',
		fps,
		emptyReason,
		source,
		children,
		optionsCorner = 'bottom-right',
	}: Props = $props()

	let focusHolderBeforeSwap: FocusHolder

	let status = $state('')
	let fit = $state.raw<MediaFitState>()
	let frame = $state<HTMLElement>()
	let startButton = $state<HTMLButtonElement>()
	let optionsButton = $state<HTMLElement>()
	let optionsPanel = $state<HTMLElement>()
	let isOptionsOpen = $state(false)

	const isShowingSplash = $derived(onstart !== undefined && !running)
	const blockedReason = $derived(isShowingSplash ? `Press ${startLabel} first.` : emptyReason)
	const currentFit = $derived<MediaFit>(fit?.current ?? 'keep-ratio')
	// Every fit but Keep ratio fills the height its host gives the frame, so nothing scrolls.
	const isFillingFrame = $derived(currentFit !== 'keep-ratio')
	const mediaBoxAspectRatio = $derived(isFillingFrame ? undefined : aspectRatio)
	const hasOptions = $derived(source !== undefined || children !== undefined)
	const optionsLabel = $derived(`${label} options`)

	provideMediaFrame({
		readLabel: () => label,
		readBlockedReason: () => blockedReason,
		setStatus(message) {
			status = message
		},
		setFit(next) {
			fit = next
		},
		closeOptions() {
			isOptionsOpen = false
		},
		focusOptions() {
			optionsButton?.focus()
		},
	})

	// The splash swap removes the start button, and a stop can remove the host's controls.
	// Focus that was inside the frame or its panel stays there, so the next Tab does not restart the page.
	$effect.pre(() => {
		void isShowingSplash
		focusHolderBeforeSwap = readFocusHolder()
	})

	$effect(() => {
		const frameFallback = isShowingSplash ? startButton : frame
		if (focusHolderBeforeSwap === undefined || readFocusHolder() !== undefined) return
		const fallback = focusHolderBeforeSwap === 'options' ? optionsPanel : frameFallback
		fallback?.focus()
	})

	// The panel is portaled out of the frame, so it is asked on its own.
	function readFocusHolder(): FocusHolder {
		const focused = document.activeElement
		if (optionsPanel?.contains(focused)) return 'options'
		return frame?.contains(focused) ? 'frame' : undefined
	}
</script>

<div
	bind:this={frame}
	aria-label={label}
	class={['flex w-full min-w-0 flex-col', isFillingFrame && 'h-full']}
	tabindex="-1"
	role="group"
>
	<div
		class={[
			'relative w-full overflow-hidden',
			isFillingFrame && 'min-h-0 flex-1',
			OBJECT_FIT_CLASSES[currentFit],
		]}
		style:aspect-ratio={mediaBoxAspectRatio}
	>
		{@render media()}

		{#if isShowingSplash}
			<div class="bg-medium absolute inset-0 flex items-center justify-center">
				<button
					bind:this={startButton}
					class="button button-dark"
					type="button"
					onclick={onstart}
				>
					<Icon
						icon={mdiPlayCircleOutline}
						size="sm"
					/>
					{startLabel}
				</button>
			</div>
		{:else}
			{@render overlay?.()}
			{#if fps !== undefined}
				<span
					class="badge badge-neutral font-roboto-mono pointer-events-none absolute bottom-2 left-2 z-10"
				>
					{fps.toFixed(1)}fps
				</span>
			{/if}
		{/if}

		{#if hasOptions}
			<Popover bind:open={isOptionsOpen}>
				<Popover.Trigger
					aria-label={optionsLabel}
					class={[
						'icon-button border-light absolute z-10 bg-white',
						OPTIONS_CORNER_CLASSES[optionsCorner],
					]}
					{@attach (node) => {
						optionsButton = node
						return () => {
							optionsButton = undefined
						}
					}}
				>
					<Icon
						icon={mdiDotsVertical}
						size="sm"
					/>
				</Popover.Trigger>
				<Popover.Content
					class="flex max-h-(--bits-popover-content-available-height) w-80 max-w-(--bits-popover-content-available-width) flex-col gap-3 overflow-y-auto data-[state=closed]:hidden"
					label={optionsLabel}
					side="top"
					align={optionsCorner === 'bottom-left' ? 'start' : 'end'}
					{...KEEP_PARTS_MOUNTED}
					{@attach (node) => {
						optionsPanel = node
						return () => {
							optionsPanel = undefined
						}
					}}
				>
					{@render source?.()}
					{@render children?.()}
					{#if status}
						<p class="text-subtle-2 text-xs">{status}</p>
					{/if}
				</Popover.Content>
			</Popover>
		{/if}
	</div>

	<!-- Outside the panel, which is hidden while closed, so a status is announced either way. -->
	<p
		class="sr-only"
		aria-live="polite"
		data-testid="status-line"
	>
		{status}
	</p>
</div>
