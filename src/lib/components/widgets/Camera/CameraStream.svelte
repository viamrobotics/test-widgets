<!--
@component
One camera's live WebRTC stream in a muted `<video>`, and nothing else: no section, heading, frame, or controls. It always plays live, whatever refresh rate the camera's card holds, and it shares the stream with every other view of the same camera, releasing its hold on unmount. A building block for a host's own layout, so it is not a registered widget. It needs the Viam provider that every widget needs, and no `WidgetsProvider`.

```svelte
<CameraStream
	class="size-full object-contain"
	{partID}
	resourceName="camera-1"
/>
```
-->
<script lang="ts">
	import type { ClassValue } from 'svelte/elements'

	import { Section } from '#lib/components/Section/index.js'

	import CameraLiveStream from './CameraLiveStream.svelte'

	interface Props {
		partID: string
		resourceName: string
		/** Classes on the video's box, so the host sizes it and picks its `object-fit`. */
		class?: ClassValue
		/**
		 * Called with each error opening the stream. With it set, the host shows the error and the
		 * video stays. Without it, the error's message is drawn in place of the video.
		 */
		onerror?: (error: Error) => void
	}

	const { partID, resourceName, class: className, onerror }: Props = $props()

	let mediaStream = $state.raw<MediaStream>()
	let streamError = $state.raw<Error>()

	const shownError = $derived(onerror ? undefined : streamError)

	function showStream(next: MediaStream) {
		mediaStream = next
		streamError = undefined
	}

	function reportError(error: Error) {
		streamError = error
		onerror?.(error)
	}
</script>

<CameraLiveStream
	{partID}
	{resourceName}
	onstream={showStream}
	onerror={reportError}
/>

{#if shownError}
	<div class={className}>
		<Section.Error error={shownError} />
	</div>
{:else}
	<video
		{@attach (video) => {
			video.srcObject = mediaStream ?? null
		}}
		aria-label="{resourceName} stream"
		class={['block', className]}
		autoplay
		muted
		playsinline
	></video>
{/if}
