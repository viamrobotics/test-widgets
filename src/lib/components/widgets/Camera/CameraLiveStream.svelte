<!--
@component

Holds a camera's live stream while it is mounted, shared with every other view of the same
camera, and releases it on unmount. Renders nothing.
-->
<script lang="ts">
	import { createStreamClient } from '@viamrobotics/svelte-sdk'
	import { untrack } from 'svelte'

	interface Props {
		partID: string
		resourceName: string
		/** Called with each stream the camera delivers. */
		onstream: (mediaStream: MediaStream) => void
		/** Called with each error opening the stream. */
		onerror: (error: Error) => void
	}

	const { partID, resourceName, onstream, onerror }: Props = $props()

	const stream = createStreamClient(
		() => partID,
		() => resourceName
	)

	// Untracked, so only a new stream or error re-runs these, never state the parent reads in its handler.
	$effect(() => {
		const { mediaStream } = stream
		if (mediaStream) untrack(() => onstream(mediaStream))
	})

	$effect(() => {
		const { error } = stream
		if (error) untrack(() => onerror(error))
	})
</script>
