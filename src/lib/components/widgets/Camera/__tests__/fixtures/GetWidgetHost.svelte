<script lang="ts">
	import '../../../../../../app.css'

	import type { MediaFrameCapture } from '#lib/components/MediaFrame/media-frame-capture.js'
	import type { ResourceWidgetProps } from '#lib/resource-widget-types.js'
	import type { Component } from 'svelte'

	import { createAddImageToDatasetContext, type ImageData } from '#lib/add-image-to-dataset.js'
	import { untrack } from 'svelte'

	import InPane from '../../../../__tests__/fixtures/InPane.svelte'

	interface Props {
		widget: Component<ResourceWidgetProps>
		/** Pane width in px, 320 by default. */
		width?: number
		/** Provides the app's legacy dataset context, which takes images only. */
		onaddimage?: (imageData: ImageData) => void
		/** Provides the app's dataset form, which takes any capture. */
		onconfirmcapture?: (capture: MediaFrameCapture) => Promise<void>
	}

	const { widget, width, onaddimage, onconfirmcapture }: Props = $props()

	const addImageHandler = untrack(() => onaddimage)
	const confirmHandler = untrack(() => onconfirmcapture)
	if (addImageHandler) createAddImageToDatasetContext(addImageHandler)
	if (confirmHandler) createAddImageToDatasetContext({ form, onconfirm: confirmHandler })
</script>

{#snippet form()}
	<p>Host form</p>
{/snippet}

<InPane
	{widget}
	{width}
	resourceName="test-camera"
/>
