<script lang="ts">
	import type { Snippet } from 'svelte'

	import { mdiPlayCircleOutline } from '@mdi/js'
	import { Icon } from '@viamrobotics/prime-ui'

	import type { MediaFitState } from './media-fit.svelte'

	import StatusLine from '../StatusLine.svelte'
	import { type MediaFit, OBJECT_FIT_CLASSES } from './media-fit'
	import { provideMediaFrame } from './media-frame-context'

	/** Draws the media box, the splash, and the status line. The parts go in `children`. */
	interface Props {
		/** Names the frame's group, such as the host section's heading. */
		label: string
		/** CSS `aspect-ratio` of the media box. */
		aspectRatio?: string
		/** With `onstart` set, `false` shows the splash. */
		running?: boolean
		startLabel?: string
		fps?: number
		media: Snippet
		/** Drawn over the media, inside its bounds. */
		overlay?: Snippet
		/** Picks what the media shows, such as a camera. Drawn first under the media. */
		source?: Snippet
		/** `MediaFrame.Actions` with the fit, `MediaFrame.Options`, the host's own controls, then its poll control. */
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
		source,
		children,
	}: Props = $props()

	let hadFocusBeforeSwap = false

	let status = $state('')
	let fit = $state.raw<MediaFitState>()
	let frame = $state<HTMLElement>()
	let startButton = $state<HTMLButtonElement>()

	const isShowingSplash = $derived(onstart !== undefined && !running)
	const notStartedReason = $derived(isShowingSplash ? `Press ${startLabel} first.` : undefined)
	const currentFit = $derived<MediaFit>(fit?.current ?? 'keep-ratio')
	// Every fit but Keep ratio fills the height its host gives the frame, so nothing scrolls.
	const isFillingFrame = $derived(currentFit !== 'keep-ratio')
	const mediaBoxAspectRatio = $derived(isFillingFrame ? undefined : aspectRatio)

	provideMediaFrame({
		readLabel: () => label,
		readNotStartedReason: () => notStartedReason,
		setStatus(message) {
			status = message
		},
		setFit(next) {
			fit = next
		},
	})

	// The splash swap removes the start button, and a stop can remove the host's controls.
	// Focus that was inside the frame stays inside it, so the next Tab does not restart the page.
	$effect.pre(() => {
		void isShowingSplash
		hadFocusBeforeSwap = frame?.contains(document.activeElement) ?? false
	})

	$effect(() => {
		const fallback = isShowingSplash ? startButton : frame
		if (!hadFocusBeforeSwap || frame?.contains(document.activeElement)) return
		fallback?.focus()
	})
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
	</div>

	<div class="flex flex-col gap-3 p-2">
		{@render source?.()}
		{@render children?.()}
		<StatusLine text={status} />
	</div>
</div>
