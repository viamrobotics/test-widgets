<script lang="ts">
	import '../../../../../../app.css'

	import { createAddImageToDatasetContext, type ImageData } from '#lib/add-image-to-dataset.js'
	import { providePip } from '#lib/pip/context.svelte.js'
	import { untrack } from 'svelte'

	import VisionServiceControls from '../../VisionServiceControls.svelte'

	interface Props {
		/** Classes on the pane around the widget, such as `w-80` for a 320 px pane. */
		paneClass?: string
		/** Provides the legacy dataset context with this handler. */
		onaddimage?: (imageData: ImageData) => void
	}

	const { onaddimage, paneClass }: Props = $props()

	providePip()
	// The context is set once at init, so the prop's first value decides it.
	untrack(() => {
		if (onaddimage) createAddImageToDatasetContext(onaddimage)
	})
</script>

<div
	class={paneClass}
	data-testid="pane"
>
	<VisionServiceControls
		partID="test-part"
		resourceName="test-vision"
	/>
</div>
